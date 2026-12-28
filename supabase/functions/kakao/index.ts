// 카카오 로그인에서 비밀키가 있어야 하는 두 가지 일만 한다 (Supabase Edge Function 'kakao', JWT 확인 끔).
//   { code }         카카오가 준 인가 코드를 ID 토큰으로 바꿔 준다. 로그인 처리는 account.js가 그 토큰으로 이어서 한다
//   { unlink: true } 계정을 삭제하기 전에 카카오와의 연결을 끊는다 (카카오 운영 정책). 로그인한 본인 것만
// 비밀값은 Supabase → Edge Functions → Secrets 에 넣는다: KAKAO_REST_KEY, KAKAO_CLIENT_SECRET, KAKAO_ADMIN_KEY
const SITE = "https://5bunman.kr";
const env = (k: string) => Deno.env.get(k) ?? "";
const headers = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

async function exchange(code: string) {
  const r = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code", client_id: env("KAKAO_REST_KEY"), client_secret: env("KAKAO_CLIENT_SECRET"),
      redirect_uri: SITE + "/login/", code,
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id_token) {
    console.error("kakao token", r.status, j.error_code, j.error_description);   // 설정이 틀렸을 때 로그에서 이유를 본다
    return reply({ ok: false, err: j.error_code || "token" }, 400);
  }
  return reply({ ok: true, id_token: j.id_token });
}

async function unlink(auth: string) {
  const me = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: { Authorization: auth, apikey: env("SUPABASE_ANON_KEY") } });
  if (!me.ok) return reply({ ok: false, err: "login" }, 401);
  const kakao = ((await me.json()).identities ?? []).find((i: { provider: string }) => i.provider === "kakao");
  if (!kakao) return reply({ ok: true });
  const r = await fetch("https://kapi.kakao.com/v1/user/unlink", {
    method: "POST",
    headers: { Authorization: "KakaoAK " + env("KAKAO_ADMIN_KEY") },
    body: new URLSearchParams({ target_id_type: "user_id", target_id: String(kakao.identity_data?.sub) }),
  });
  const j = await r.json().catch(() => ({}));
  if (r.ok || j.code === -101) return reply({ ok: true });   // -101: 카카오 쪽에서 이미 끊은 사람
  console.error("kakao unlink", r.status, j.code, j.msg);
  return reply({ ok: false, err: "unlink" }, 502);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ ok: false }, 405);
  const body = await req.json().catch(() => ({}));
  try {
    if (body.unlink) return await unlink(req.headers.get("Authorization") ?? "");
    if (typeof body.code === "string" && body.code.length < 500) return await exchange(body.code);
  } catch (e) {
    console.error("kakao", e);
    return reply({ ok: false, err: "network" }, 502);
  }
  return reply({ ok: false, err: "bad" }, 400);
});
