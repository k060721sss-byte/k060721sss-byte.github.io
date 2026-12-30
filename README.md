# 5분만

"5분만 — 쓸데없어서 좋은 곳" 메인 사이트. 빌드 없는 순수 HTML/CSS/JS.

## 게임 추가
`games.js`의 `GAMES` 배열에 객체 하나 추가 (title, desc, url, tag, isNew, thumb).
- `thumb`: 대표이미지 배너 1500x650 jpg (`assets/`). 게임 제목 로고 + 주인공 오브젝트를 크게, 한 줄 카피(12자 안팎 단언형, 질문형 금지)까지 그림에 넣는다. 실제 화면 캡처는 작게 보면 뭉개지므로 쓰지 않는다.
`?v=`는 자동이다: main에 push되면 GitHub Action(`.github/workflows/stamp-versions.yml`)이 파일 내용 해시로 갱신한다. 로컬에서 바로 보려면 `python3 tools/stamp_versions.py`.

## 언어 (한국어 / English)
- 상단 오른쪽 버튼으로 바꾼다. 선택은 `localStorage["5bunman.lang"]`("ko"|"en")에 저장되고, 5bunman.kr 아래 게임들도 같은 값을 읽는다. 저장값이 없으면 브라우저 언어를 따르고, `?lang=en`으로도 정할 수 있다.
- `lang.js`: 공통 코드(`LANG`, `tr()`, `setLang()`) — 게임에 복사해 갈 부분. `lang-en.js`: 허브 영어 사전 (키 = 한국어 원문 그대로).
- 고정 문구는 `data-t` 속성을 달면 자동으로 바뀐다. 게임 카드 영어는 `games.js`의 `en: { title, desc, tag }`.
- 한국어 원문을 고치면 `lang-en.js` 키도 같이 고칠 것 (안 고치면 한국어로 보인다). 대표이미지(`thumb`)의 글자는 그림이라 영어판은 따로 만들어야 한다.

## 로그인·기록 연동
- `account.js`: 구글·카카오 로그인과 기록 맞추기. 홈과 게임들이 이 파일 하나를 같이 쓴다. 고치면 로그인한 모든 게임에 바로 영향이 간다. 새 게임 붙이는 법은 파일 맨 위에.
- `account-ui.js`: 홈 오른쪽 위 버튼과 창(최근 플레이, 가장 좋아하는 게임. 플레이 시간은 `account.js`가 센다). `login/`: 구글·카카오에서 돌아오는 페이지(토큰이 주소에 붙어 오므로 집계·광고 스크립트를 넣지 말 것).
- 서버는 `supabase/account.sql`. `account.js`의 `CLIENT_ID`가 비어 있으면 버튼이 숨고 전부 꺼진다.
- 로그인 없이 저장하는 랭킹·마을의 횟수·용량 제한은 `supabase/limits.sql` (게임 4개 공용, 2026-12-30 서버에 적용됨). 저장 표를 새로 만들면 여기에도 추가할 것.
- 구글 콘솔: OAuth 클라이언트(웹), 승인된 리디렉션 URI `https://5bunman.kr/login/`. Supabase: Authentication → Providers → Google 켜고 Client IDs에 같은 ID. 비밀키는 이 방식에서 쓰지 않는다.
- 카카오: 리다이렉트 URI `https://5bunman.kr/login/`, OpenID Connect 켜기, 동의항목은 없음. REST API 키는 `account.js`의 `KAKAO_KEY`(비어 있으면 버튼이 숨음). Supabase의 기본 카카오 로그인 주소는 비즈 앱만 되는 이메일 동의를 꼭 요구해서 쓰지 않고, `supabase/functions/kakao`가 코드를 ID 토큰으로 바꾼다. 비밀값 3개는 Supabase Edge Functions Secrets에만 둔다(이름은 그 파일 맨 위). Providers → Kakao는 켜고 "Allow users without an email"도 켠다.
- 받는 정보나 저장 내용이 바뀌면 `privacy/`도 고칠 것.

## 개발노트
- `devlog/index.html` 한 파일. 새 글은 맨 위에 `<article class="log" id="v버전">`를 붙인다. 글마다 버전, 날짜, 몇 번째 빌드업인지 적는다: 2026-12-28 첫 번째 = v1.0, 두 번째 = v1.1, 세 번째 = v1.2 … 2026-12-28 이전 업데이트는 적지 않는다. `sitemap.xml`의 `/devlog/` 날짜도 같이 고친다.
- 새 글을 올리면 홈 `index.html`의 개발노트 칸(버전·날짜·제목·한 줄)도 최신 글로 바꾸고, `lang-en.js`에 영어 문구를 넣는다.
- 이용자가 알아챌 변화만 쉬운 말로 적는다. 실제로 배포된 것만, 날짜는 한국 시간. 숨긴 게임, 집계·검색 설정 같은 뒷일은 적지 않는다.
- 이용자 의견으로 고친 것은 "이런 피드백을 받고 이렇게 고쳤다"로 시작한다.

## 연말 장식
- `season.js`·`season.css`: 12월 24일~1월 1일(보는 사람 시계)에만 켜지고 저절로 꺼진다. 기간은 `index.html` 머리의 작은 스크립트에서 정한다.
- 평소에 미리 보기: 주소 뒤에 `?season=on` (끄기 `?season=off`). 콘솔에서 `SEASON.jump(300)`을 치면 5분 뒤 모습.
- 로고 글자 = 불 켜진 집, 흰 바탕 = 눈밭. 머문 시간만큼 눈이 쌓이고 1·3·5분에 눈사람이 자란다. 로고를 누르면 눈이 떨어진다.

## 숨은 요소 (스포일러)
- 로고 글자들은 평소 놀고 있음. 마우스가 다가오면(모바일은 탭) 들켜서 일어남. 오래 보면 식은땀 → 포기
- 미룬 시간 타이머(1·3·5·10분 반응), 탭을 떠나면 제목 변경
- ↑↑↓↓←→←→BA = 비상사태, `work` 입력 = 화면 뒤집힘, `fun` 입력 = 이모지 비
- 빈 곳 더블클릭 = 거품, 생산성 버튼, "다음 실험 준비 중" 재촉, 새벽 방문·재방문 인사, 콘솔 메시지
- 배너 원본: `art/banners.html` (브라우저로 열어 1200x520 영역을 2배로 캡처)
