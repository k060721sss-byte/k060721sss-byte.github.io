// 게임 목록. 새 게임은 이 배열에 한 줄(객체)만 추가하면 메인 화면에 카드가 생긴다.
// url: 게임 주소 / emoji: 카드 그림 / color: 카드 배경색 / tag: 짧은 분류 / isNew: 새 게임 표시
const GAMES = [
  {
    title: "누르지 마시오",
    desc: "누르지 말라는 버튼. 누를 때마다 뭔가 터진다.",
    url: "https://k060721sss-byte.github.io/dont-push/",
    emoji: "🔴",
    color: "#FFE3E0",
    tag: "버튼",
    isNew: false,
  },
  {
    title: "풍선 한 번 더",
    desc: "한 번만 더 불면 괜찮겠지. 아마도.",
    url: "https://k060721sss-byte.github.io/balloon-push/",
    emoji: "🎈",
    color: "#E0F0FF",
    tag: "운빨",
    isNew: true,
  },
];
