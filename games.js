// 게임 목록. 새 게임은 이 배열에 객체 하나만 추가하면 메인 화면에 카드가 생긴다.
// title·desc: 카드 글 / url: 게임 주소 / tag: 짧은 분류 / isNew: NEW 딱지
// hook: 썸네일 위 큰 한 줄 (12자 안팎, 단언형. "~할까?" 같은 질문형 금지), hookPos: "top"이면 위쪽에 (기본은 아래)
// thumb: 가장 웃긴·극적인 순간 한 장 (4:3, assets/) / preview: 마우스 올리면 재생할 짧은 영상 (4:3, 무음 mp4)
// emoji·color: thumb가 없을 때 쓰는 대체 그림
const GAMES = [
  {
    title: "누르지 마시오",
    desc: "누르지 말라는 버튼. 누를 때마다 뭔가 터진다.",
    url: "https://k060721sss-byte.github.io/dont-push/",
    hook: "절대 누르지 마세요",
    thumb: "assets/dont-push.jpg",
    preview: "assets/dont-push.mp4",
    emoji: "🔴",
    color: "#FFE3E0",
    tag: "버튼",
    isNew: false,
  },
  {
    title: "풍선 한 번 더",
    desc: "한 번만 더 불면 괜찮겠지. 아마도.",
    url: "https://k060721sss-byte.github.io/balloon-push/",
    hook: "한 번 더 불다 다 날림",
    hookPos: "top",
    thumb: "assets/balloon-push.jpg",
    preview: "assets/balloon-push.mp4",
    emoji: "🎈",
    color: "#E0F0FF",
    tag: "운빨",
    isNew: true,
  },
];
