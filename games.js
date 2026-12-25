// 🎮 게임 메뉴: 문창가이드 제작자가 만든 게임을 소개하고 앱 설치(Google Play)·웹 플레이로 연결한다.
// app.js를 고치지 않고 show()·answer()를 감싸서 동작한다(PR #6 점포·상품 변경과 충돌을 줄이기 위함).
(function () {
  const GAMES = [
    {
      id: 'tuho', icon: 'icons/games/tuho.svg', internal: true,
      name: { ko: '투호 놀이', en: 'Tuho (Arrow Toss)' },
      desc: { ko: '전통놀이 투호예요. 버튼을 꾹 눌렀다가 화살이 통을 향할 때 손을 떼어 보세요. 4단계까지 있어요.', en: 'Korean traditional arrow-toss game. Hold the button and release when the arrow aims at the jar. 4 stages.' },
      play: null,
      web: 'tuho.html'
    },
    {
      id: 'omok', icon: 'icons/games/omok.svg', internal: true,
      name: { ko: '오목 놀이', en: 'Omok (Five in a Row)' },
      desc: { ko: '15줄 바둑판에 흑돌·백돌을 번갈아 두어 다섯 개를 먼저 잇는 놀이예요. 혼자 하거나 폰 하나로 둘이 할 수 있어요.', en: 'Place black and white stones on a 15×15 board. Connect five first. Play alone or take turns on one phone.' },
      play: null,
      web: 'omok.html'
    },
    {
      id: 'alkkagi', icon: 'icons/games/alkkagi.svg', internal: true,
      name: { ko: '알까기 놀이', en: 'Alkkagi (Stone Flicking)' },
      desc: { ko: '내 바둑알을 뒤로 당겨 튕겨, 상대 돌을 판 밖으로 밀어내는 놀이예요. 혼자 하거나 폰 하나로 둘이 할 수 있어요.', en: 'Pull your stone back and let go to flick it. Knock the other side off the board. Solo or two players on one phone.' },
      play: null,
      web: 'alkkagi.html'
    },
    {
      id: 'janggi', icon: 'icons/games/janggi.svg', internal: true,
      name: { ko: '장기 놀이', en: 'Janggi (Korean Chess)' },
      desc: { ko: '초와 한이 장기판에서 기물을 두어 상대 궁을 외통으로 몰아넣는 놀이예요. 혼자 하거나 폰 하나로 둘이 할 수 있어요.', en: 'Korean chess: Cho and Han move pieces to checkmate the other king. Play alone or take turns on one phone.' },
      play: null,
      web: 'janggi.html'
    },
    {
      id: 'tetris', icon: 'icons/games/tetris.svg', internal: true,
      name: { ko: '테트리스', en: 'Tetris' },
      desc: { ko: '떨어지는 블록을 옮겨 가로줄을 채우면 줄이 사라지는 블록 쌓기 게임이에요. 큰 버튼으로 쉽게 조작할 수 있어요.', en: 'Move falling blocks to fill rows and clear them. Large on-screen buttons make it easy to play.' },
      play: null,
      web: 'tetris.html'
    },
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
      play: 'https://play.google.com/store/apps/details?id=com.sketchkimhub.kkotgilfarm', // Google Play 게시(2026-12-16 확인, 200)
      web: 'https://sketchkim-hub.github.io/flower-farm-game/'
    }
  ];
  const GL = () => lang == 'en' ? {
    head: '🎮 Games', note: 'Games made by the maker of this guide.', install: '📲 Install app', soon: '📲 Coming soon',
    try: '▶️ Play now', here: '▶️ Play now', ext: 'The install and web buttons of the other games open in a new window.', home: 'Main menu'
  } : {
    head: '🎮 게임', note: '문창가이드 제작자가 만든 게임이에요.', install: '📲 앱 설치', soon: '📲 곧 출시',
    try: '▶️ 바로 해보기', here: '▶️ 바로 해보기', ext: '앱 설치와 다른 게임의 바로 해보기는 새 창으로 열려요.', home: '처음으로'
  };
  const g = o => o[lang] ?? o.ko;
  const GAME_RE = /게임|야찌|기름받이|길동이|꽃길\s*농장|\bgames?\b|yacht|yahtzee|oil\s*drop|flower\s*farm|투호|토호|tuho|오목|알까기|alkkagi|omok|gomoku|장기|장기고|janggi|테트리스|블록|tetris/i;

  function safeHref(href) {
    const raw = String(href || '').trim();
    if (!raw) return '';
    try {
      const u = new URL(raw, location.href);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (e) { return ''; }
  }
  function extLink(href, label, cls) {
    const safe = safeHref(href);
    if (!safe) return '';
    return '<a class="' + cls + '" href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '<span class="sr-only"> (새 창)</span></a>';
  }
  function card(x) {
    const t = GL();
    if (x.internal) { // 문창가이드 안의 게임: 앱 설치 버튼 없이 같은 창에서 연다
      return '<div class="gamecard"><img class="gicon" src="' + esc(x.icon) + '" alt="" width="72" height="72" loading="lazy">'
        + '<div class="ginfo"><p class="gname"><b>' + esc(g(x.name)) + '</b></p><p class="gdesc">' + esc(g(x.desc)) + '</p>'
        + '<div class="gbtns"><a class="gbtn gweb ginternal" href="' + esc(safeHref(x.web) || '#') + '">' + esc(t.here) + '</a></div></div></div>';
    }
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
  // 투호 놀이에서 「← 안내로」로 돌아오면 ./#games 로 오고, app.js가 해시 #games를 읽어 게임 메뉴를 보여 준다.
  const origShow = show;
  show = function (id) { if (id === 'games') return showGames(); return origShow(id); };
  const origAnswer = answer;
  answer = function (q) {
    if (GAME_RE.test(String(q))) { add(esc(q), 'me'); return showGames(); }
    return origAnswer(q);
  };
})();
