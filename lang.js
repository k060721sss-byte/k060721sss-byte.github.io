// 언어 선택 (한국어 / English). 5bunman.kr 아래 모든 게임이 같은 저장값을 읽는다.
//   저장 키: localStorage["5bunman.lang"] = "ko" | "en"
//   저장값이 없으면 브라우저 언어를 따른다 (한국어면 ko, 그 외 en). 주소 뒤에 ?lang=en 을 붙이면 그 언어로 열고 저장한다.
// 게임 쪽에 복사해 갈 때는 이 파일의 "공통" 부분(아래 IIFE)만 가져가면 된다.
//   LANG        현재 언어 ("ko" | "en")
//   EN          영어 사전 { "한국어 원문": "English" }  (원문이 키라서 번역이 없으면 한국어가 그대로 나온다)
//   tr(ko)      사전에서 찾아 돌려줌
//   setLang(l)  언어 바꾸기 (저장 + "langchange" 이벤트)
(function () {
  var KEY = "5bunman.lang";
  var ok = function (v) { return v === "ko" || v === "en"; };
  function pick() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (ok(q)) { localStorage.setItem(KEY, q); return q; }
      var v = localStorage.getItem(KEY);
      if (ok(v)) return v;
    } catch (e) {}
    // 구글·네이버 같은 검색 로봇은 영어 브라우저로 들어온다. 검색 결과에 한국어 제목이 나오게 한국어로 보여준다
    if (/Googlebot|Google-InspectionTool|bingbot|Yeti|Daumoa/i.test(navigator.userAgent)) return "ko";
    return String(navigator.language || "ko").toLowerCase().indexOf("ko") === 0 ? "ko" : "en";
  }
  window.LANG = pick();
  window.EN = window.EN || {};
  document.documentElement.lang = window.LANG;
  window.tr = function (ko) {
    return window.LANG === "en" && Object.prototype.hasOwnProperty.call(window.EN, ko) ? window.EN[ko] : ko;
  };
  window.setLang = function (l) {
    if (!ok(l) || l === window.LANG) return;
    window.LANG = l;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    document.documentElement.lang = l;
    document.dispatchEvent(new CustomEvent("langchange", { detail: l }));
  };
  // 다른 탭에서 바꿨을 때도 따라간다
  addEventListener("storage", function (e) {
    if (e.key === KEY && ok(e.newValue)) window.setLang(e.newValue);
  });
})();
