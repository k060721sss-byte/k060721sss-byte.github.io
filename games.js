// 게임 목록. 새 게임은 이 배열에 객체 하나만 추가하면 메인 화면에 카드가 생긴다.
// title·desc: 카드 글 / url: 게임 주소 / tag: 짧은 분류 / isNew: NEW 딱지
// thumb: 대표이미지 배너 (1500x650, 가로로 넓게). 게임 제목 로고 + 주인공 오브젝트를 크게, 한 줄 카피(12자 안팎 단언형)까지 그림에 넣는다
// preview: (선택) 마우스 올리면 재생할 짧은 무음 mp4. 배너 비율로 잘리므로 화질 좋은 영상일 때만
// hook: (선택) 그림에 카피가 없을 때만 위에 얹는 한 줄
// hidden: true면 메인 화면에서 숨김 (다시 공개하려면 이 줄을 지우고 sitemap.xml에 주소 추가)
// bigScreen: true면 제목 옆에 "큰 화면이 제맛" 꼬리표 (폰으로도 되지만 PC·패드가 확실히 나은 게임에만)
// emoji·color: thumb가 없을 때 쓰는 대체 그림
// en: 영어 화면용 { title, desc, tag, thumb(영어 글자가 든 배너) } (없으면 한국어가 그대로 나온다)
const GAMES = [
  {
    title: "그린 대로 굴러감",
    desc: "대충 그렸는데 진짜로 굴러간다.",
    url: "/draw-roll/",
    en: { title: "Rolls As Drawn", desc: "A sloppy doodle that actually drives.", tag: "Drawing", thumb: "assets/draw-roll.en.jpg?v=1" },
    thumb: "assets/draw-roll.jpg?v=1",
    emoji: "✏️",
    color: "#DDF3FF",
    tag: "그리기",
    isNew: true,
  },
  {
    title: "누르지 마시오",
    desc: "이 버튼을 안 누르는 사람은 없었다.",
    url: "/dont-push/",
    en: { title: "Do Not Push", desc: "Nobody has ever managed not to press this button.", tag: "Don't push", thumb: "assets/dont-push.en.jpg?v=1" },
    thumb: "assets/dont-push.jpg?v=3",
    emoji: "🔴",
    color: "#FFE3E0",
    tag: "Don't push",
    isNew: false,
  },
  {
    title: "풍선 한 번 더",
    desc: "딱 한 번만 더 불었을 뿐인데.",
    url: "/balloon-push/",
    en: { title: "One More Puff", desc: "I only blew it up one more time.", tag: "Timing", thumb: "assets/balloon-push.en.jpg?v=1" },
    thumb: "assets/balloon-push.jpg?v=3",
    emoji: "🎈",
    color: "#E0F0FF",
    tag: "타이밍",
    isNew: true,
  },
  {
    title: "하겠습니다",
    desc: "퇴근 5분 전에 일이 들어왔다.",
    url: "/office-survival/",
    en: { title: "I'll Do It", desc: "Five minutes before clocking out, more work came in.", tag: "Office", thumb: "assets/office-survival.en.jpg?v=2" },
    thumb: "assets/office-survival.jpg?v=3",
    emoji: "🙅",
    color: "#E8E6F5",
    tag: "직장",
    isNew: true,
  },
  {
    title: "What If Wars",
    desc: "만약에 싸운다면 누가 이길까?",
    url: "https://what-ifwars.5bunman.kr/",
    bigScreen: true,
    en: { title: "What If Wars", desc: "What if they fought? Who would win?", tag: "What if wars" },
    thumb: "assets/what-if-wars.jpg?v=2",
    emoji: "⚔️",
    color: "#FFE9D6",
    tag: "What if wars",
    isNew: true,
  },
  {
    title: "탁자위의 마을",
    desc: "탁자 위 작은 마을의 영주가 됐다.",
    url: "/table-village/",
    bigScreen: true,
    en: { title: "A Village on the Table", desc: "You are now the lord of a tiny village.", tag: "Village", thumb: "assets/table-village.en.jpg?v=1" },
    thumb: "assets/table-village.jpg?v=1",
    emoji: "🏰",
    color: "#D9EFC8",
    tag: "영주 놀이",
    isNew: true,
  },
  {
    title: "한국인이면 그려봐",
    desc: "당신은 과연 한국인이 맞는가?",
    url: "/draw-korea/",
    en: { title: "Draw It If You're Korean", desc: "Are you sure you're Korean?", tag: "Korea map", thumb: "assets/draw-korea.en.jpg?v=1" },
    thumb: "assets/draw-korea.jpg?v=1",
    emoji: "🗺️",
    color: "#8ED3E8",
    tag: "한반도",
    isNew: true,
  },
];
