// 게임 목록. 새 게임은 이 배열에 객체 하나만 추가하면 메인 화면에 카드가 생긴다.
// title·desc: 카드 글 / url: 게임 주소 / tag: 짧은 분류 / isNew: NEW 딱지
// thumb: 대표이미지 배너 (1500x650, 가로로 넓게). 게임 제목 로고 + 주인공 오브젝트를 크게, 한 줄 카피(12자 안팎 단언형)까지 그림에 넣는다
// preview: (선택) 마우스 올리면 재생할 짧은 무음 mp4. 배너 비율로 잘리므로 화질 좋은 영상일 때만
// hook: (선택) 그림에 카피가 없을 때만 위에 얹는 한 줄
// emoji·color: thumb가 없을 때 쓰는 대체 그림
const GAMES = [
  {
    title: "누르지 마시오",
    desc: "누르지 말라는 버튼. 누를 때마다 뭔가 터진다.",
    url: "https://k060721sss-byte.github.io/dont-push/",
    thumb: "assets/dont-push.jpg?v=3",
    emoji: "🔴",
    color: "#FFE3E0",
    tag: "버튼",
    isNew: false,
  },
  {
    title: "풍선 한 번 더",
    desc: "타이밍 맞춰 불어라. 한 번만 더 불면 괜찮겠지. 아마도.",
    url: "https://k060721sss-byte.github.io/balloon-push/",
    thumb: "assets/balloon-push.jpg?v=3",
    emoji: "🎈",
    color: "#E0F0FF",
    tag: "타이밍",
    isNew: true,
  },
  {
    title: "하겠습니다",
    desc: "거절하면 눈치, 수락하면 번아웃. 18시까지 5분만 버티세요.",
    url: "https://k060721sss-byte.github.io/office-survival/",
    thumb: "assets/office-survival.jpg?v=3",
    emoji: "🙅",
    color: "#E8E6F5",
    tag: "직장",
    isNew: true,
  },
  {
    title: "What If Wars",
    desc: "창병·고릴라·코뿔소·바이킹을 올려놓고 구경하는 자동 전투.",
    url: "https://k060721sss-byte.github.io/battledraw-2/",
    thumb: "assets/what-if-wars.jpg?v=1",
    emoji: "⚔️",
    color: "#FFE9D6",
    tag: "전투",
    isNew: true,
  },
];
