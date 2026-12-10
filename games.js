// 🎮 게임 메뉴: 문창가이드 제작자가 만든 게임을 소개하고 앱 설치(Google Play)·웹 플레이로 연결한다.
// app.js를 고치지 않고 show()·answer()를 감싸서 동작한다(PR #6 점포·상품 변경과 충돌을 줄이기 위함).
(function () {
  const GAMES = [
    {
      id: 'yacht', icon: 'icons/games/yacht.webp',
      name: { ko: 'TJCAR야찌', en: 'TJCAR Yacht' },
      desc: { ko: '주사위 5개를 굴려 13칸 점수판을 채우는 야찌 주사위 게임이에요.', en: 'A yacht dice game: roll 5 dice and fill a 13-box score sheet.' },
      play: 'https://play.google.com/store/apps/details?id=com.jsquare.yacht',
      web: 'https://tjcaryacht.com/play/'
    },
    {
      id: 'oildrop', icon: 'icons/games/oildrop.webp',
      name: { ko: '길동이의 기름받이', en: 'Gildong Oil Drop' },
      desc: { ko: '80년대 손바닥 게임기 감성으로, 길동이가 양동이를 들고 떨어지는 기름방울을 받는 레트로 게임이에요.', en: 'A retro LCD-style game where Gildong catches dripping oil drops with a bucket.' },
      play: 'https://play.google.com/store/apps/details?id=com.jsquare.oildropgildong',
      web: 'https://oil-drop-game-jsq.web.app/'
    },
    {
      id: 'flowerfarm', icon: 'icons/games/flowerfarm.webp',
      name: { ko: '꽃길농장', en: 'Kkotgil Farm' },
      desc: { ko: '꽃을 키워 봉오리일 때 잘라 경매로 파는 3D 화훼 농장 게임이에요.', en: 'A 3D flower farm game: grow flowers, cut them in bud and sell them at auction.' },
      play: null, // Google Play 미게시(2026-12-10 확인, 404) → 「곧 출시」
      web: 'https://sketchkim-hub.github.io/flower-farm-game/'
    }
  ];
  const GL = () => lang == 'en' ? {
    head: '🎮 Games', note: 'Games made by the maker of this guide.', install: '📲 Install app', soon: '📲 Coming soon',
    try: '▶️ Play now', ext: 'Opens in a new window.', home: 'Main menu'
  } : {
    head: '🎮 게임', note: '문창가이드 제작자가 만든 게임이에요.', install: '📲 앱 설치', soon: '📲 곧 출시',
    try: '▶️ 바로 해보기', ext: '새 창으로 열려요.', home: '처음으로'
  };
  const g = o => o[lang] ?? o.ko;
  const GAME_RE = /게임|야찌|기름받이|길동이|꽃길\s*농장|\bgames?\b|yacht|yahtzee|oil\s*drop|flower\s*farm/i;

  function extLink(href, label, cls) {
    return '<a class="' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '<span class="sr-only"> (새 창)</span></a>';
  }
  function card(x) {
    const t = GL();
    const install = x.play ? extLink(x.play, t.install, 'gbtn ginstall') : '<span class="gbtn gsoon" aria-disabled="true">' + esc(t.soon) + '</span>';
    const web = x.web ? extLink(x.web, t.try, 'gbtn gweb') : '';
    return '<div class="gamecard"><img class="gicon" src="' + esc(x.icon) + '" alt="" width="72" height="72" loading="lazy">'
      + '<div class="ginfo"><p class="gname"><b>' + esc(g(x.name)) + '</b></p><p class="gdesc">' + esc(g(x.desc)) + '</p>'
      + '<div class="gbtns">' + install + web + '</div></div></div>';
  }
  function showGames() {
    const t = GL();
    add('<p><b>' + esc(t.head) + '</b></p><p class="s gnote">' + esc(t.note) + '</p>' + GAMES.map(card).join('')
      + '<p class="s gnote">' + esc(t.ext) + '</p><div class="btns">' + btn('home', t.home) + '</div>');
  }
  const origShow = show;
  show = function (id) { if (id === 'games') return showGames(); return origShow(id); };
  const origAnswer = answer;
  answer = function (q) {
    if (GAME_RE.test(String(q))) { add(esc(q), 'me'); return showGames(); }
    return origAnswer(q);
  };
})();
