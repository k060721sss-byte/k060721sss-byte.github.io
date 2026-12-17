// 5분만 장부(/jangbu/)용 방문자 통계 중계 서버 — Supabase Edge Function (Supabase에서의 이름: "smart-worker")
// 구글 비밀키는 사이트에 두지 않고 여기(Supabase 시크릿)에서만 쓴다.
//
// 필요한 시크릿 (Supabase → Edge Functions → Secrets)
//   GA_PROPERTY_ID : GA4 속성 ID (숫자만, 예: 512345678)
//   GA_SA_KEY      : 구글 서비스 계정 JSON 키 파일 내용 전체
//   DASH_PASS      : 장부 비밀번호
// 함수 설정에서 "Verify JWT"는 끈다 (비밀번호로 직접 막는다).

const ORIGINS = [
  "https://5bunman.kr",
  "https://www.5bunman.kr",
  "https://k060721sss-byte.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// 비밀번호 비교 (길이·내용 차이로 시간이 달라지지 않게)
async function samePass(a: string, b: string) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

// ── 구글 액세스 토큰 (서비스 계정 JWT → OAuth 토큰, 50분 재사용) ──
let token: { value: string; until: number } | null = null;

function b64url(data: Uint8Array | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function googleToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const sa = JSON.parse(Deno.env.get("GA_SA_KEY") ?? "{}");
  if (!sa.client_email || !sa.private_key) throw new Error("GA_SA_KEY 시크릿이 비었거나 형식이 틀림");

  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const sig = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`)),
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claim}.${b64url(sig)}`,
    }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error("구글 로그인 실패: " + (out.error_description ?? out.error ?? res.status));
  token = { value: out.access_token, until: Date.now() + 50 * 60 * 1000 };
  return token.value;
}

async function ga(path: string, body: unknown) {
  const id = Deno.env.get("GA_PROPERTY_ID");
  if (!id) throw new Error("GA_PROPERTY_ID 시크릿이 비었음");
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${id}:${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await googleToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const out = await res.json();
  if (!res.ok) throw new Error("GA 요청 실패: " + (out.error?.message ?? res.status));
  return out;
}

// GA 응답 행 → [{ dims:[...], vals:[...] }]
type Row = { d: string[]; v: number[] };
function rows(rep: any): Row[] {
  return (rep?.rows ?? []).map((r: any) => ({
    d: (r.dimensionValues ?? []).map((x: any) => x.value),
    v: (r.metricValues ?? []).map((x: any) => Number(x.value)),
  }));
}

const RANGES: Record<string, { start: string; prev: string; prevEnd: string }> = {
  "1": { start: "today", prev: "yesterday", prevEnd: "yesterday" },
  "7": { start: "6daysAgo", prev: "13daysAgo", prevEnd: "7daysAgo" },
  "28": { start: "27daysAgo", prev: "55daysAgo", prevEnd: "28daysAgo" },
  "90": { start: "89daysAgo", prev: "179daysAgo", prevEnd: "90daysAgo" },
};

async function stats(days: string) {
  const r = RANGES[days] ?? RANGES["7"];
  const cur = { startDate: r.start, endDate: "today" };
  const prev = { startDate: r.prev, endDate: r.prevEnd };
  const [batch, live] = await Promise.all([
    ga("batchRunReports", {
      requests: [
        { // 합계 (이번 기간, 지난 기간)
          dateRanges: [cur, prev],
          metrics: [
            { name: "activeUsers" }, { name: "newUsers" }, { name: "sessions" },
            { name: "screenPageViews" }, { name: "userEngagementDuration" },
          ],
        },
        { // 날짜별 (오늘만 볼 땐 시간별)
          dateRanges: [cur],
          dimensions: [{ name: days === "1" ? "hour" : "date" }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
          orderBys: [{ dimension: { dimensionName: days === "1" ? "hour" : "date" } }],
          limit: 200,
        },
        { // 페이지별 → 게임별로 묶음
          dateRanges: [cur],
          dimensions: [{ name: "pagePath" }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }, { name: "userEngagementDuration" }],
          limit: 500,
        },
        { // 어디서 왔나 (다른 칸과 똑같이 '사람 수')
          dateRanges: [cur],
          dimensions: [{ name: "sessionSource" }],
          metrics: [{ name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
          limit: 8,
        },
        { // 기기
          dateRanges: [cur],
          dimensions: [{ name: "deviceCategory" }],
          metrics: [{ name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        },
      ],
    }),
    ga("runRealtimeReport", { metrics: [{ name: "activeUsers" }] }),
  ]);

  const [tot, byDate, byPage, bySource, byDevice] = batch.reports;
  // 합계: dateRange 두 개면 행마다 dimension "dateRange"가 붙는다 (date_range_0 / date_range_1)
  const totRows = rows(tot);
  const pick = (name: string) => totRows.find((x) => x.d[0] === name)?.v ?? [0, 0, 0, 0, 0];
  const series = rows(byDate);
  let before = pick("date_range_1");

  // 오늘: 구글 집계가 몇 시간 늦으므로, 반영된 마지막 시각까지만 어제와 비교 (어제 같은 시각까지)
  let upto: number | null = null;
  if (days === "1") {
    const filled = series.filter((x) => x.v[0] > 0).map((x) => Number(x.d[0]));
    upto = filled.length ? Math.max(...filled) : null;
    if (upto === null) before = [0, 0, 0, 0, 0];
    else {
      const hours = Array.from({ length: upto + 1 }, (_, i) => String(i).padStart(2, "0"));
      const y = await ga("runReport", {
        dateRanges: [{ startDate: "yesterday", endDate: "yesterday" }],
        dimensionFilter: { filter: { fieldName: "hour", inListFilter: { values: hours } } },
        metrics: [
          { name: "activeUsers" }, { name: "newUsers" }, { name: "sessions" },
          { name: "screenPageViews" }, { name: "userEngagementDuration" },
        ],
      });
      before = rows(y)[0]?.v ?? [0, 0, 0, 0, 0];
    }
  }

  return {
    days,
    at: new Date().toISOString(),
    live: rows(live)[0]?.v[0] ?? 0,
    now: pick("date_range_0"),
    before,
    upto,
    v: 2,
    series: series.map((x) => [x.d[0], x.v[0], x.v[1]]),
    pages: rows(byPage).map((x) => [x.d[0], x.v[0], x.v[1], x.v[2]]),
    sources: rows(bySource).map((x) => [x.d[0], x.v[0]]),
    devices: rows(byDevice).map((x) => [x.d[0], x.v[0]]),
  };
}

// 실시간 (최근 30분): 화면(페이지 제목)별 인원, 1분 단위 인원
async function live() {
  const [total, byScreen, byMinute] = await Promise.all([
    ga("runRealtimeReport", { metrics: [{ name: "activeUsers" }] }),
    ga("runRealtimeReport", {
      dimensions: [{ name: "unifiedScreenName" }],
      metrics: [{ name: "activeUsers" }],
      limit: 50,
    }),
    ga("runRealtimeReport", {
      dimensions: [{ name: "minutesAgo" }],
      metrics: [{ name: "activeUsers" }],
      limit: 60,
    }),
  ]);
  return {
    at: new Date().toISOString(),
    live: rows(total)[0]?.v[0] ?? 0,
    screens: rows(byScreen).map((x) => [x.d[0], x.v[0]]),
    minutes: rows(byMinute).map((x) => [Number(x.d[0]), x.v[0]]),
  };
}

// 같은 기간은 3분 동안 다시 묻지 않음 (GA 할당량 아끼기)
const cache = new Map<string, { at: number; data: unknown }>();

// 비밀번호 틀림 횟수 제한: 같은 IP가 10분 안에 5번 틀리면 10분 잠금 (인스턴스 메모리 기준)
const fails = new Map<string, { n: number; until: number; first: number }>();
const WINDOW = 10 * 60 * 1000, MAX_FAILS = 5;
function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "POST만 받아요" }, 405);
  // 허용 목록 밖 사이트에서 온 브라우저 요청은 비밀번호 확인 전에 바로 거절
  const origin = req.headers.get("origin");
  if (origin && !ORIGINS.includes(origin)) return json(req, { error: "허용되지 않은 주소예요" }, 403);

  let body: any = {};
  try { body = await req.json(); } catch { /* 빈 몸 */ }
  const pass = Deno.env.get("DASH_PASS") ?? "";
  const ip = clientIp(req);
  const f = fails.get(ip);
  if (f && f.until > Date.now()) {
    return json(req, { error: "시도가 너무 많아요. 잠시 후 다시 해주세요" }, 429);
  }
  if (!pass || !(await samePass(String(body.pass ?? ""), pass))) {
    await new Promise((r) => setTimeout(r, 800)); // 마구 찍어보기 늦추기
    const now = Date.now();
    const cur = f && now - f.first < WINDOW ? f : { n: 0, until: 0, first: now };
    cur.n++;
    if (cur.n >= MAX_FAILS) cur.until = now + WINDOW;
    fails.set(ip, cur);
    if (fails.size > 1000) fails.clear();
    return json(req, { error: "비밀번호가 틀렸어요" }, 401);
  }

  fails.delete(ip);
  if (body.mode === "live") {
    const hit = cache.get("live");
    if (hit && Date.now() - hit.at < 20 * 1000) return json(req, hit.data);
    try {
      const data = await live();
      cache.set("live", { at: Date.now(), data });
      return json(req, data);
    } catch (e) {
      return json(req, { error: String((e as Error).message ?? e) }, 502);
    }
  }

  const days = String(body.days ?? "7");
  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < 3 * 60 * 1000 && !body.fresh) return json(req, hit.data);
  try {
    const data = await stats(days);
    cache.set(days, { at: Date.now(), data });
    return json(req, data);
  } catch (e) {
    return json(req, { error: String((e as Error).message ?? e) }, 502);
  }
});
