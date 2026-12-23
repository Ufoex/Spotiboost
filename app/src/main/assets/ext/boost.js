(function () {
  if (window.__sbBoost) return;
  window.__sbBoost = 1;
  // page.js has to run in the page's own context to reach Spotify's internals
  var pg = document.createElement('script'); pg.src = browser.runtime.getURL('page.js'); (document.head || document.documentElement).appendChild(pg);
  // UI text of the injected interface, in the phone's language (Spotify's own text already follows the account).
  var TXT = {
    es: { home: 'Inicio', search: 'Buscar', library: 'Biblioteca', nowPlaying: 'En reproducci\u00f3n', close: 'Cerrar', like: 'Me gusta',
          shuffle: 'Aleatorio', prev: 'Anterior', play: 'Reproducir', next: 'Siguiente', repeat: 'Repetir',
          devices: 'Dispositivos', lyrics: 'Letra', queue: 'Cola', noLyrics: 'Sin letra',
          follow: 'Seguir la canci\u00f3n', lyrStyle: 'Estilo de letra', lyrSpotify: 'Original de Spotify', lyrSpicy: 'Spicy (animada)' },
    en: { home: 'Home', search: 'Search', library: 'Library', nowPlaying: 'Now playing', close: 'Close', like: 'Like',
          shuffle: 'Shuffle', prev: 'Previous', play: 'Play', next: 'Next', repeat: 'Repeat',
          devices: 'Devices', lyrics: 'Lyrics', queue: 'Queue', noLyrics: 'No lyrics',
          follow: 'Follow the song', lyrStyle: 'Lyrics style', lyrSpotify: 'Spotify original', lyrSpicy: 'Spicy (animated)' }
  };
  var L = /^es/i.test(navigator.language || '') ? TXT.es : TXT.en;
  function t(k) { return L[k]; }
  // Spotify's class names are hashed per build, so select by data-testid / structure only.
  var GRID = 'div:has(> [data-testid="global-nav-bar"])';
  var css = `
    /* clip, not hidden: focusing a lyrics line scrolled the hidden-overflow document sideways by a few px */
    :root { --sb-nav: 56px; }
    /* bottom navigation: Inicio / Buscar / Biblioteca (they drive Spotify's own controls); the top bar keeps search + profile */
    #sb-lib-btn, [data-testid="home-button"] { display: none !important; }
    #sb-nav { position: fixed; left: 0; right: 0; bottom: 0; height: var(--sb-nav); z-index: 40; display: flex;
      background: #000; border-top: 1px solid #ffffff14; user-select: none; -webkit-user-select: none; }
    #sb-nav button { flex: 1; background: none; border: 0; color: #b3b3b3; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 2px; font: 600 11px/1 inherit; padding: 0; cursor: pointer; }
    #sb-nav button.on { color: #fff; }
    #sb-nav svg { width: 24px; height: 24px; fill: currentColor; }
    /* signed out (login button in the top bar): no nav bar, and no room reserved for it */
    body:has([data-testid="login-button"]) { --sb-nav: 0px; }
    body:has([data-testid="login-button"]) #sb-nav { display: none; }
    body:has(input:focus) #sb-nav, body.sb-np-open #sb-nav { display: none; } /* keyboard up / full-screen player */
    html, body, ${GRID} { min-width: 0 !important; overflow-x: clip !important; }
    ${GRID} {
      grid-template-areas: "top-banner" "global-nav" "main-view" "now-playing-bar" !important;
      grid-template-columns: minmax(0, 1fr) !important;
      grid-template-rows: auto auto minmax(0, 1fr) auto !important;
      height: 100dvh !important; min-height: 0 !important; padding: 0 0 var(--sb-nav) 0 !important; gap: 0 !important; box-sizing: border-box !important;
    }
    /* right panel (queue / now playing view) is unusable at phone width */
    #main-view + div, .LayoutResizer__resize-bar { display: none !important; }
    /* ...except while a panel is open (devices, queue, lyrics): body.sb-panel is set from the bar buttons' aria-pressed */
    body.sb-panel #main-view + div {
      display: block !important; position: fixed !important; z-index: 60; left: 0; right: 0; top: 56px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav));
      width: auto !important; background: #121212; overflow: auto; scrollbar-width: none;
    }
    /* the wrapper chain from the sheet down to the panel content (not its internals): size to content, full width, in flow */
    body.sb-panel #main-view + div :is(div, aside):has(#Desktop_PanelContainer_Id),
    body.sb-panel #Desktop_PanelContainer_Id,
    body.sb-panel #Desktop_PanelContainer_Id > div,
    body.sb-panel #Desktop_PanelContainer_Id > div > div,
    body.sb-panel #Desktop_PanelContainer_Id > div > div > div,
    body.sb-panel #Desktop_PanelContainer_Id > div > div > div > div,
    body.sb-panel #Desktop_PanelContainer_Id > div > div > div > div > div {
      position: static !important; height: auto !important; min-height: 0 !important; max-height: none !important;
      width: 100% !important; min-width: 0 !important; max-width: 100% !important; overflow: visible !important;
      transform: none !important; box-sizing: border-box;
    }
    /* library becomes a drawer, toggled by the button added below */
    #Desktop_LeftSidebar_Id {
      display: none !important; position: fixed !important; z-index: 50; left: 0; top: 56px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav));
      right: 0; width: auto !important; background: #121212; overflow: auto;
    }
    body.sb-lib #Desktop_LeftSidebar_Id { display: block !important; }
    /* top bar: drop the logo, let the rest scroll sideways instead of overflowing */
    [data-testid="global-nav-bar"] { overflow: auto hidden; scrollbar-width: none; gap: 4px; height: 56px !important; flex-wrap: nowrap !important; margin: 0 !important; }
    [data-testid="global-nav-bar"] a[href*="download"], [data-testid="global-nav-bar"] [data-testid="browse-button"], [data-testid="signup-button"] { display: none !important; }
    [data-testid="login-button"] { white-space: nowrap; }
    [data-testid="global-nav-bar"] > div:first-of-type { display: none !important; }
    /* sign-up / install banners */
    [data-testid="now-playing-bar"], [data-testid="signup-bar"] { min-height: 0 !important; max-width: 100% !important; overflow: hidden; box-sizing: border-box; }
    #main-view { min-width: 0 !important; border-radius: 0 !important; }
    /* tighter side/inner spacing (Spotify's own variable, 16px by default) */
    #main-view, #main-view * { --content-spacing: 12px !important; }
    /* Home hard-codes 40px of side padding on the child of its <section> */
    #main-view [data-testid="home-page"] > div { padding-inline: 12px !important; }
    /* the page's scroller allowed a few px of sideways drag (content 5px wider than the panel): vertical scroll only.
       Carousels keep their own horizontal scrollers. */
    #main-view div[data-overlayscrollbars-viewport], #main-view .os-viewport { overflow-x: hidden !important; overscroll-behavior-x: none; }
    #main-view .os-scrollbar-horizontal { display: none !important; }
    /* lyrics: Spotify mounts them in their own child of the app grid (not in the right panel). My one-column grid has no
       area for it, so it collapses to width 0: pin it as a sheet between the top bar and the player bar, and give every
       wrapper on the way down to the lines a real width. */
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) {
      grid-area: auto !important; position: fixed !important; left: 0; right: 0; top: 56px; bottom: auto !important; z-index: 65;
      width: auto !important; height: calc(100dvh - 56px - var(--sb-bar, 96px) - var(--sb-nav)) !important; min-height: 0 !important; max-height: none !important; margin-top: 0 !important; overflow: clip !important; background: #121212; box-sizing: border-box; /* clip: not even scrollIntoView can shift the sheet and its header */
    }
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) div:has([data-testid="lyrics-line"]) {
      position: static !important; width: 100% !important; min-width: 0 !important; max-width: 100% !important;
      height: auto !important; transform: none !important; overflow: visible !important; box-sizing: border-box;
      padding-top: 0 !important; margin-top: 0 !important; /* desktop layout reserved ~270px above the lines */
    }
    /* Spotify's own scroll node (the sheet's child) must keep the sheet's size and do the scrolling: its auto-scroll only fires for a line
       inside a zone computed from that node's rect, so with the 0px height the rule above gives it, the lyrics never followed the song. */
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) > div:has([data-testid="lyrics-line"]) { height: 100% !important; overflow: auto !important; }
    /* only the wrapper right above the lines keeps room for the (absolute) header, as a % of the screen height */
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) div:has(> div > [data-testid="lyrics-line"]) { padding-top: calc(var(--sb-hd, 9vh) + 1vh) !important; }
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) div:has(> [data-testid="lyrics-line"]) > :not([data-testid="lyrics-line"]) { padding: 0 20px; margin-top: 0 !important; box-sizing: border-box; }
    body.sb-lyrics [data-testid="lyrics-line"] { width: auto !important; padding: 0 20px; box-sizing: border-box; }
    /* touch screens keep :hover on the last tapped line (white + underline): no hover look on lyrics, the current line keeps its own */
    body.sb-lyrics [data-testid="lyrics-line"]:hover, body.sb-lyrics [data-testid="lyrics-line"]:hover * { text-decoration: none !important; }
    body.sb-lyrics [data-testid="lyrics-line"]:hover:not(.sb-act), body.sb-lyrics [data-testid="lyrics-line"]:hover:not(.sb-act) * { color: var(--sb-lyr) !important; }
    /* Spotify balances the wrapped lines (~55% of the width): use the whole row instead */
    body.sb-lyrics [data-testid="lyrics-line"], body.sb-lyrics [data-testid="lyrics-line"] * { text-wrap: wrap !important; }
    /* Spotify fades the player bar and the top bar out (opacity 0) when the lyrics sit idle, as it does on desktop: no mouse to wake them here */
    body.sb-lyrics [data-testid="now-playing-bar"], body.sb-lyrics [data-testid="global-nav-bar"], body.sb-lyrics .sb-hd { opacity: 1 !important; visibility: visible !important; pointer-events: auto !important; }
    /* lyrics header (marked by boost.js): title on its own row, icons below; the "switch to video" label is dropped */
    .sb-hd { flex-wrap: wrap !important; row-gap: 4px; backdrop-filter: blur(12px); background: #0000004d; } /* the lines scroll under it */
    .sb-hd > :first-child { flex: 1 0 100% !important; width: auto !important; }
    .sb-hd button > span:not(:has(svg)) { display: none !important; }
    .sb-hd * { min-width: 0 !important; } /* the video button's wrapper reserves 156px even without its label */
    .sb-hd button:has(> span:not(:has(svg))) { padding-left: 12px; padding-right: 12px; }
    /* fullscreen lyrics (Spotify's own button): the sheet takes the whole screen, over top bar, player bar and nav */
    body:fullscreen.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) { top: 0 !important; height: calc(100dvh - var(--sb-bar, 96px)) !important; margin-top: 0 !important; z-index: 90; } /* Spotify gives it margin-top: -56px here */
    body:fullscreen #sb-nav { display: none; }
    /* drawn under the status bar / camera cutout now: keep the header buttons clear of it (safe area, or ~4% of the height) */
    body:fullscreen .sb-hd { margin-top: max(env(safe-area-inset-top, 0px), 4vh); }
    body:fullscreen.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) div:has(> div > [data-testid="lyrics-line"]) { padding-top: calc(var(--sb-hd, 9vh) + max(env(safe-area-inset-top, 0px), 4vh) + 1vh) !important; }
    /* Spicy-style lyrics (built by boost.js from Spotify's own line times): drawn under Spotify's sheet, which stays only for its header */
    #sb-sl { display: none; position: fixed; left: 0; right: 0; top: 56px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav)); z-index: 64; overflow: auto;
      scrollbar-width: none; background: #121212; color: #fff; overscroll-behavior: contain; clip-path: inset(0); }
    #sb-sl::before { content: ""; position: fixed; inset: -30% -30%; background: var(--sb-cov, none) center / cover; filter: blur(48px) saturate(1.7) brightness(.5);
      animation: sb-slr 50s linear infinite; pointer-events: none; z-index: -1; }
    @keyframes sb-slr { to { transform: rotate(360deg); } }
    body.sb-sl #sb-sl { display: block; isolation: isolate; }
    body.sb-sl ${GRID} > div:has([data-testid="lyrics-line"]) { visibility: hidden; } /* its own sheet (and colour) would paint over the player bar in full screen */
    body.sb-sl [data-testid="lyrics-line"] { visibility: hidden; }
    body:fullscreen.sb-sl #sb-sl { top: 0; bottom: 0; z-index: 89; }
    #sb-sl-in { position: relative; padding: calc(var(--sb-hd, 9vh) + 22vh) 0 55vh; }
    #sb-sl .l { padding: 9px 22px; font-size: clamp(26px, 7.6vw, 42px); font-weight: 800; line-height: 1.18; transform-origin: left center; cursor: pointer;
      transform: scale(.86); opacity: .5; filter: blur(calc(min(var(--d, 6), 5) * .8px)); transition: transform .45s, opacity .45s, filter .45s; -webkit-tap-highlight-color: transparent; }
    #sb-sl .l.a { transform: none; opacity: 1; filter: none; }
    #sb-sl .l.p { opacity: .4; }
    #sb-sl .w { display: inline-block; margin-right: .27em; --p: 0; color: transparent; -webkit-background-clip: text; background-clip: text;
      background-image: linear-gradient(90deg, #fff calc(var(--p) * 120% - 20%), #ffffff59 calc(var(--p) * 120%)); }
    #sb-sl .l.p .w { --p: 1 !important; } #sb-sl .l.n .w { --p: 0 !important; }
    #sb-fs { display: none; position: fixed; right: 10px; top: calc(66px + env(safe-area-inset-top, 0px) * 0); z-index: 91; width: 44px; height: 44px; border: 0; border-radius: 50%;
      background: #0006; color: #fff; align-items: center; justify-content: center; backdrop-filter: blur(12px); }
    body:fullscreen #sb-fs { top: max(env(safe-area-inset-top, 0px), 4vh); }
    #sb-fs svg { width: 24px; height: 24px; fill: currentColor; }
    body.sb-sl #sb-fs { display: flex; }
    body:fullscreen.sb-lyrics { --sb-nav: 0px; }  /* nav bar is hidden in full screen: keep the player bar at the very bottom, not floating over a black strip */
    body:fullscreen.sb-sl #sb-sl { bottom: var(--sb-bar, 96px); }
    body:fullscreen.sb-lyrics [data-testid="now-playing-bar"] { position: relative; z-index: 95; background: #000; }
    #sb-lm { display: none; position: fixed; right: 12px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav) + 12px); z-index: 92; width: 46px; height: 46px; border: 0; border-radius: 50%;
      background: #000a; color: #fff; align-items: center; justify-content: center; backdrop-filter: blur(12px); }
    body:fullscreen #sb-lm { bottom: calc(var(--sb-bar, 96px) + 12px); }
    #sb-sy { display: none; position: fixed; right: 12px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav) + 68px); z-index: 92; width: 46px; height: 46px; border: 0; border-radius: 50%;
      background: #000a; color: #fff; align-items: center; justify-content: center; backdrop-filter: blur(12px); }
    #sb-sy.on { background: #fff; color: #000; }
    body:fullscreen #sb-sy { bottom: calc(var(--sb-bar, 96px) + 68px); }
    body.sb-lyrics #sb-sy { display: flex; }
    #sb-sy svg { width: 24px; height: 24px; fill: currentColor; }
    #sb-lm svg { width: 24px; height: 24px; fill: currentColor; }
    body.sb-lyrics #sb-lm { display: flex; }
    #sb-lmm { display: none; position: fixed; inset: 0; z-index: 100; background: #0009; align-items: flex-end; }
    #sb-lmm.open { display: flex; }
    #sb-lmm > div { width: 100%; background: #202020; border-radius: 18px 18px 0 0; padding: 14px 0 calc(14px + env(safe-area-inset-bottom, 0px)); }
    #sb-lmm h4 { margin: 0 20px 8px; font-size: 14px; color: #b3b3b3; font-weight: 700; }
    #sb-lmm button { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 12px; background: none; border: 0; color: #fff; padding: 14px 20px; text-align: left; font: 700 17px/1.2 inherit; }
    #sb-lmm button[aria-checked=true] { color: #1db954; }
    #sb-lmm button[aria-checked=true]::after { content: "\\2713"; }
    #sb-sl .l.i { letter-spacing: .3em; }
    #sb-sl.still .l { transform: none; opacity: .95; filter: none; cursor: default; font-size: clamp(22px, 6vw, 34px); }
    #sb-x { display: none; position: fixed; left: 10px; top: 66px; z-index: 91; width: 44px; height: 44px; border: 0; border-radius: 50%; background: #0006; color: #fff; font-size: 26px; backdrop-filter: blur(12px); }
    body:fullscreen #sb-x { top: max(env(safe-area-inset-top, 0px), 4vh); }
    body.sb-own #sb-x { display: block; }
    /* "no lyrics" notice (built by boost.js): dimmed, blurred cover behind a centred message, same slot as the lyrics sheet */
    #sb-nolyr { display: none; position: fixed; left: 0; right: 0; top: 56px; bottom: calc(var(--sb-bar, 96px) + var(--sb-nav)); z-index: 66;
      align-items: center; justify-content: center; background: #121212 center / cover no-repeat; color: #fff; font-size: 22px; font-weight: 800; }
    #sb-nolyr::before { content: ""; position: absolute; inset: 0; background: linear-gradient(#121212cc, #121212f2); backdrop-filter: blur(24px); }
    #sb-nolyr span { position: relative; }
    body.sb-nolyr #sb-nolyr { display: flex; }
    /* Spotify adds an empty spacer (about a screen tall) after the lines so the last one can reach the middle: keep a sliver */
    body.sb-lyrics ${GRID} > div:has([data-testid="lyrics-line"]) div:has([data-testid="lyrics-line"]) + div:not(:has([data-testid="lyrics-line"])) { height: 4vh !important; min-height: 0 !important; }
    /* modal dialogs (Premium offers...) are laid out for a desktop width: keep them inside the screen */
    [role="dialog"] { max-width: calc(100vw - 16px) !important; min-width: 0 !important; box-sizing: border-box; }
    /* signed-out "sample of Spotify" banner: the text column was squeezed to 106px by the wide button, making it a screen tall */
    [data-testid="signup-bar"] { align-items: center; gap: 10px; }
    [data-testid="signup-bar"] > div:first-child { flex: 1 1 0 !important; min-width: 0 !important; width: auto !important; }
    [data-testid="signup-bar"] > div:first-child p { font-size: 12px !important; line-height: 1.3 !important; margin: 0; }
    [data-testid="signup-bar"] > div:first-child p:first-child { font-size: 11px !important; font-weight: 700; }
    [data-testid="signup-bar"] button > span { flex: none !important; padding: 8px 14px !important; font-size: 14px !important; white-space: nowrap; }
    /* signed out: the player part of the bar is disabled (and its volume spills off the screen): keep only the banner */
    [data-testid="now-playing-bar"]:has([data-testid="signup-bar"]) > :not([data-testid="signup-bar"]):not(:has([data-testid="signup-bar"])) { display: none !important; }
    /* hover tooltips ("Anterior", "Salir de pantalla completa"...): meaningless on touch, and they linger over the buttons after a tap */
    div[id^="tippy-"]:has([data-testid="hover-or-focus-tooltip"]) { display: none !important; }
    /* loading: a broken ring spins on the play buttons while the player waits for audio (body.sb-buf, set by page.js).
       page.js adds the class only after 250ms of waiting. */
    @keyframes sb-spin { to { transform: rotate(360deg); } }
    [data-testid="control-button-playpause"], #sb-np .sb-play { position: relative; }
    body.sb-buf [data-testid="control-button-playpause"] svg, body.sb-buf #sb-np .sb-play svg { opacity: 0; }
    body.sb-buf [data-testid="control-button-playpause"]::after, body.sb-buf #sb-np .sb-play::after {
      content: ""; position: absolute; inset: 24%; box-sizing: border-box; border-radius: 50%; pointer-events: none;
      border: 3px solid #0003; border-top-color: #000; animation: sb-spin .8s linear infinite; }
    /* the panel's overlay scrollbars are empty flex siblings of the content and would split the row: the sheet scrolls natively */
    body.sb-panel #main-view + div .os-scrollbar { display: none !important; }
    /* player bar: [cover+title | prev play next] on top, progress underneath, extras (lyrics, volume...) dropped */
    div:has(> [data-testid="now-playing-bar"]) { margin: 0 !important; padding: 0 !important; }
    div:has(> [data-testid="now-playing-bar"]), [data-testid="now-playing-bar"] { min-width: 0 !important; width: 100% !important; box-sizing: border-box; }
    [data-testid="now-playing-bar"] > div:first-child {
      min-width: 0 !important;
      flex-wrap: wrap !important; width: 100% !important; height: auto !important;
      padding: 4px 8px !important; box-sizing: border-box; gap: 0 !important;
    }
    [data-testid="now-playing-bar"] > div:first-child > :nth-child(1) { flex: 1 1 0 !important; min-width: 0 !important; width: auto !important; }
    [data-testid="now-playing-bar"] > div:first-child > :nth-child(2), [data-testid="player-controls"] { display: contents !important; }
    [data-testid="general-controls"] { flex: none !important; width: auto !important; }
    [data-testid="general-controls"] button:not([data-testid]), [data-testid="control-button-repeat"] { display: none !important; }
    [data-testid="player-controls"] > :nth-child(2) { flex: 1 1 100% !important; order: 3; width: 100% !important; }
    /* "Playing on <device>" strip under the player row (Connect): one centred line, not squeezed by the rules above */
    [data-testid="now-playing-bar"] > div:not(:first-child) { display: flex !important; align-items: center; justify-content: center; gap: 10px; flex: none !important;
      width: 100% !important; height: auto !important; min-height: 0 !important; padding: 6px 12px !important; box-sizing: border-box; font-size: 13px; font-weight: 700; }
    [data-testid="now-playing-bar"] > div:not(:first-child) > * { flex: none !important; width: auto !important; min-width: 0 !important; margin: 0 !important; }
    [data-testid="now-playing-bar"] > div:first-child { flex: none !important; }
    /* right block: keep only "Conectar a un dispositivo" (3rd item), drop lyrics, queue and volume */
    [data-testid="now-playing-bar"] > div:first-child > :nth-child(3) { display: flex !important; flex: none !important; width: auto !important; min-width: 0 !important; }
    [data-testid="now-playing-bar"] > div:first-child > :nth-child(3) > div { min-width: 0 !important; width: auto !important; }
    [data-testid="now-playing-bar"] > div:first-child > :nth-child(3) > div > :not(:nth-child(3)) { display: none !important; }

    /* expanded now-playing sheet (built by boost.js) */
    #sb-np { display: none; position: fixed; inset: 0; z-index: 70; flex-direction: column; box-sizing: border-box;
      padding: 8px 22px 18px; height: 100dvh; background: linear-gradient(#303030, #121212 60%); color: #fff;
      font-family: inherit; user-select: none; -webkit-user-select: none; }
    body.sb-np-open #sb-np { display: flex; }
    #sb-np button { background: none; border: 0; color: #fff; padding: 0; cursor: pointer; display: inline-flex;
      align-items: center; justify-content: center; opacity: .85; }
    #sb-np button.on { color: #1db954; opacity: 1; }
    #sb-np button:disabled { opacity: .3; }
    #sb-np svg { width: 26px; height: 26px; fill: currentColor; }
    #sb-np .sb-top { display: flex; align-items: center; justify-content: space-between; height: 44px; font-size: 13px; font-weight: 700; }
    #sb-np .sb-top button { width: 40px; height: 40px; }
    #sb-np .sb-cover { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
    #sb-np .sb-cover img { width: 100%; max-height: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 8px; background: #282828;
      box-shadow: 0 10px 34px #0009; }
    #sb-np .sb-meta { display: flex; align-items: center; gap: 12px; margin-top: 16px; }
    #sb-np .sb-meta > div { flex: 1; min-width: 0; }
    #sb-np .sb-title { font-size: 21px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #sb-np .sb-artist { font-size: 15px; color: #b3b3b3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
    #sb-np input[type=range] { width: 100%; margin: 14px 0 0; accent-color: #fff; height: 28px; }
    #sb-np .sb-times { display: flex; justify-content: space-between; font-size: 12px; color: #b3b3b3; margin-top: -4px; }
    #sb-np .sb-ctl { display: flex; align-items: center; justify-content: space-between; margin-top: 14px; }
    #sb-np .sb-ctl button { width: 52px; height: 52px; }
    #sb-np .sb-ctl button svg { width: 30px; height: 30px; }
    #sb-np .sb-ctl button.sb-play { width: 68px; height: 68px; border-radius: 50%; background: #fff; color: #000; opacity: 1; }
    #sb-np .sb-ctl button.sb-play svg { width: 34px; height: 34px; }
    #sb-np .sb-bot { display: flex; justify-content: space-around; margin-top: 12px; }
    #sb-np .sb-bot button { width: 56px; height: 44px; }
    #sb-lib-btn {
      flex: none; width: 40px; height: 40px; border: 0; border-radius: 50%; margin: 0 4px;
      background: #1f1f1f; color: #fff; font-size: 20px; line-height: 40px; text-align: center;
    }
  `;
  function apply() {
    var h = document.head || document.documentElement;
    if (!h) return false;
    var m = document.querySelector('meta[name=viewport]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; h.appendChild(m); }
    m.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    var s = document.createElement('style');
    s.id = '__sb_css'; s.textContent = css; h.appendChild(s);
    return true;
  }
  // The SPA rebuilds its DOM on navigation, so (re)attach the library button when the nav bar shows up.
  function addBtn() {
    var bar = document.querySelector('[data-testid="global-nav-bar"]');
    if (!bar || document.getElementById('sb-lib-btn')) return;
    var b = document.createElement('button');
    b.id = 'sb-lib-btn'; b.textContent = '☰'; b.setAttribute('aria-label', t('library'));
    b.onclick = function () { document.body.classList.toggle('sb-lib'); };
    bar.insertBefore(b, bar.firstChild);
  }
  function onMutate() { addBtn(); }

  // ---- expanded "now playing" sheet: mirrors the bar's state, drives the bar's own buttons
  var SPICY_ICON = '<svg viewBox="0 0 24 24"><path d="M18.9962 5.00357C18.5208 4.52802 17.9233 4.19298 17.2696 4.03541C16.6159 3.87784 15.9313 3.90387 15.2915 4.11061C14.6516 4.31735 14.0813 4.69678 13.6433 5.20705C13.2054 5.71733 12.9169 6.33862 12.8097 7.00242L16.9973 11.1897C17.6611 11.0825 18.2824 10.794 18.7927 10.3561C19.303 9.91824 19.6825 9.34793 19.8893 8.7081C20.096 8.06827 20.122 7.38377 19.9645 6.73009C19.8069 6.07641 19.4718 5.47894 18.9962 5.00357ZM15.2227 12.153L11.845 8.77431C10.4947 10.3119 9.14443 11.8495 7.79421 13.3871L4.34436 17.3139C4.06732 17.6308 3.92106 18.0412 3.93518 18.4618C3.94929 18.8825 4.12273 19.2821 4.42039 19.5798C4.71804 19.8774 5.11767 20.0508 5.53838 20.0649C5.9591 20.0791 6.36945 19.9328 6.68639 19.6558L10.6328 16.1894L15.224 12.1543L15.2227 12.153ZM10.8636 6.96374C10.9806 5.9186 11.3904 4.92775 12.0457 4.10518C12.701 3.28261 13.5752 2.66176 14.5678 2.31407C15.5604 1.96638 16.631 1.90598 17.6564 2.13981C18.6818 2.37365 19.6203 2.89222 20.364 3.63586C21.1077 4.3795 21.6263 5.31798 21.8602 6.34331C22.094 7.36865 22.0336 8.43917 21.6859 9.43169C21.3382 10.4242 20.7173 11.2984 19.8947 11.9537C19.0721 12.6089 18.0811 13.0187 17.0359 13.1357L11.9108 17.6402L7.96445 21.1079C7.27835 21.7096 6.38902 22.0279 5.47687 21.9981C4.56473 21.9683 3.69808 21.5926 3.05275 20.9473C2.40742 20.302 2.03174 19.4354 2.00192 18.5234C1.97211 17.6113 2.29039 16.722 2.8922 16.0359L6.34334 12.1092L10.8636 6.96374Z"/><path d="M8.35932 0.380176C8.40765 0.249583 8.59235 0.249583 8.64068 0.380176L9.15129 1.76009C9.16648 1.80114 9.19886 1.83352 9.23991 1.84871L10.6198 2.35932C10.7504 2.40765 10.7504 2.59235 10.6198 2.64068L9.23991 3.15129C9.19886 3.16648 9.16648 3.19886 9.15129 3.23991L8.64068 4.61982C8.59235 4.75042 8.40765 4.75042 8.35932 4.61982L7.84871 3.23991C7.83352 3.19886 7.80114 3.16648 7.76009 3.15129L6.38018 2.64068C6.24958 2.59235 6.24958 2.40765 6.38018 2.35932L7.76009 1.84871C7.80114 1.83352 7.83352 1.80114 7.84871 1.76009L8.35932 0.380176Z"/><path d="M19.8593 14.3802C19.9076 14.2496 20.0924 14.2496 20.1407 14.3802L21.0564 16.855C21.0716 16.896 21.104 16.9284 21.145 16.9436L23.6198 17.8593C23.7504 17.9076 23.7504 18.0924 23.6198 18.1407L21.145 19.0564C21.104 19.0716 21.0716 19.104 21.0564 19.145L20.1407 21.6198C20.0924 21.7504 19.9076 21.7504 19.8593 21.6198L18.9436 19.145C18.9284 19.104 18.896 19.0716 18.855 19.0564L16.3802 18.1407C16.2496 18.0924 16.2496 17.9076 16.3802 17.8593L18.855 16.9436C18.896 16.9284 18.9284 16.896 18.9436 16.855L19.8593 14.3802Z"/><path d="M13.3593 18.3802C13.4076 18.2496 13.5924 18.2496 13.6407 18.3802L14.1513 19.7601C14.1665 19.8011 14.1989 19.8335 14.2399 19.8487L15.6198 20.3593C15.7504 20.4076 15.7504 20.5924 15.6198 20.6407L14.2399 21.1513C14.1989 21.1665 14.1665 21.1989 14.1513 21.2399L13.6407 22.6198C13.5924 22.7504 13.4076 22.7504 13.3593 22.6198L12.8487 21.2399C12.8335 21.1989 12.8011 21.1665 12.7601 21.1513L11.3802 20.6407C11.2496 20.5924 11.2496 20.4076 11.3802 20.3593L12.7601 19.8487C12.8011 19.8335 12.8335 19.8011 12.8487 19.7601L13.3593 18.3802Z"/><path d="M3.85932 3.38018C3.90765 3.24958 4.09235 3.24958 4.14068 3.38018L5.05643 5.85495C5.07162 5.89601 5.10399 5.92838 5.14505 5.94357L7.61982 6.85932C7.75042 6.90765 7.75042 7.09235 7.61982 7.14068L5.14505 8.05643C5.10399 8.07162 5.07162 8.10399 5.05643 8.14505L4.14068 10.6198C4.09235 10.7504 3.90765 10.7504 3.85932 10.6198L2.94357 8.14505C2.92838 8.10399 2.89601 8.07162 2.85495 8.05643L0.380176 7.14068C0.249583 7.09235 0.249583 6.90765 0.380176 6.85932L2.85495 5.94357C2.89601 5.92838 2.92838 5.89601 2.94357 5.85495L3.85932 3.38018Z"/></svg>';
  var IC = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM9.5 12L18 18V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
    shuf: '<svg viewBox="0 0 24 24"><path d="M10.6 9.2L5.4 4 4 5.4l5.2 5.2zM14.5 4l2.5 2.5L4 19.6 5.4 21 18.5 7.9 21 10.5V4zM14.8 13.4l-1.4 1.4 3.6 3.6-2.5 2.5H21v-6.5l-2.5 2.5z"/></svg>',
    rep: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M7.4 8.6L12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg>',
    queue: '<svg viewBox="0 0 24 24"><path d="M3 6h13v2H3zM3 11h13v2H3zM3 16h8v2H3zM18 11v6.3a2.5 2.5 0 1 0 2 2.4V14h2v-3z"/></svg>',
    lyr: '<svg viewBox="0 0 24 24"><path d="M4 4h16v13H8l-4 4zM7 8v2h10V8zm0 4v2h7v-2z"/></svg>',
    lyr2: SPICY_ICON, // Spicy Lyrics' own icon
    dev: '<svg viewBox="0 0 24 24"><path d="M4 6h10v2H4v8h6v2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm12 4h6a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm3 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    like: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.4 5.4 0 0 1 12 6.1 5.4 5.4 0 0 1 21.3 12C19 16.4 12 21 12 21z"/></svg>'
  };
  function q1(sel, root) { return (root || document).querySelector(sel); }
  function origs() {
    var b = q1('[data-testid="now-playing-bar"]'); if (!b) return null;
    var gc = q1('[data-testid="general-controls"]', b), btns = [].slice.call(b.querySelectorAll('button'));
    return {
      b: b, play: q1('[data-testid="control-button-playpause"]', b), prev: q1('[data-testid="control-button-skip-back"]', b),
      next: q1('[data-testid="control-button-skip-forward"]', b), repeat: q1('[data-testid="control-button-repeat"]', b),
      shuffle: gc && gc.querySelector('button:not([data-testid])'),
      queue: q1('[data-testid="control-button-queue"]', b), lyrics: q1('[data-testid="lyrics-button"]', b),
      connect: btns.filter(function (x) { return /dispositivo|device/i.test(x.getAttribute('aria-label') || ''); })[0],
      like: btns.filter(function (x) { return !x.dataset.testid && /^(true|false)$/.test(x.getAttribute('aria-checked') || '') &&
        /playlist|gusta|liked|saved|guardad|agregar|quitar|add to|remove from/i.test(x.getAttribute('aria-label') || ''); })[0],
      range: q1('[data-testid="playback-progressbar"] input[type=range]', b),
      pos: q1('[data-testid="playback-position"]', b), dur: q1('[data-testid="playback-duration"]', b),
      title: q1('[data-testid="context-item-link"]', b), artist: q1('[data-testid="context-item-info-artist"], [data-testid="now-playing-widget-v2-byline"]', b),
      img: q1('[data-testid^="now-playing-widget"] img', b)
    };
  }
  function hasNpUi() { return !!q1('#sb-np'); }
  function buildNp() {
    if (hasNpUi() || !document.body) return;
    var d = document.createElement('div'); d.id = 'sb-np';
    d.innerHTML =
      '<div class="sb-top"><button data-a="close" aria-label="' + t('close') + '">' + IC.down + '</button><span>' + t('nowPlaying') + '</span><span style="width:40px"></span></div>' +
      '<div class="sb-cover"><img alt=""></div>' +
      '<div class="sb-meta"><div><div class="sb-title"></div><div class="sb-artist"></div></div><button data-a="like" aria-label="' + t('like') + '">' + IC.like + '</button></div>' +
      '<input type="range" min="0" max="1" value="0" step="1000"><div class="sb-times"><span class="sb-pos">0:00</span><span class="sb-dur">0:00</span></div>' +
      '<div class="sb-ctl"><button data-a="shuffle" aria-label="' + t('shuffle') + '">' + IC.shuf + '</button><button data-a="prev" aria-label="' + t('prev') + '">' + IC.prev + '</button>' +
      '<button data-a="play" class="sb-play" aria-label="' + t('play') + '">' + IC.play + '</button><button data-a="next" aria-label="' + t('next') + '">' + IC.next + '</button>' +
      '<button data-a="repeat" aria-label="' + t('repeat') + '">' + IC.rep + '</button></div>' +
      '<div class="sb-bot"><button data-a="connect" aria-label="' + t('devices') + '">' + IC.dev + '</button><button data-a="lyrics" aria-label="' + t('lyrSpotify') + '">' + IC.lyr + '</button><button data-a="lyrics2" aria-label="' + t('lyrSpicy') + '">' + IC.lyr2 + '</button><button data-a="queue" aria-label="' + t('queue') + '">' + IC.queue + '</button></div>';
    document.body.appendChild(d);
    var dragging = false, seek = q1('input[type=range]', d);
    seek.addEventListener('pointerdown', function () { dragging = true; });
    seek.addEventListener('change', function () {
      var o = origs(); dragging = false; if (!o || !o.range) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(o.range, seek.value);
      o.range.dispatchEvent(new Event('input', { bubbles: true })); o.range.dispatchEvent(new Event('change', { bubbles: true }));
    });
    d.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('button[data-a]'); if (!btn) return;
      var o = origs(), a = btn.dataset.a; if (!o) return;
      if (a === 'lyrics' || a === 'lyrics2') setPref(a === 'lyrics2' ? 'spicy' : 'spotify'), a = 'lyrics'; // two buttons, one per lyrics style
      if (a === 'close') return closeNp();
      if (a === 'queue' || a === 'connect') SL.own = false;
      // Spotify has nothing for this song: its panel can't be opened, ours stands alone
      if (a === 'lyrics' && !spotifyHas(o)) { SL.own = true; closeNp(); document.body.classList.add('sb-lyrics', 'sb-own'); slSync(true, o); return; }
      if (a === 'lyrics') SL.own = false;
      // lyrics: mark the sheet before they mount, Spotify's one scroll to the current line (song already running) would hit a collapsed layout
      if (a === 'lyrics' && o.lyrics && o.lyrics.getAttribute('aria-pressed') !== 'true') document.body.classList.add('sb-lyrics'), lyrGrace = Date.now() + 1500, slSync(true, o); // the 400 ms sync would drop it before Spotify's button turns pressed
      // lyrics already open (Spotify's button is pressed): the other style just replaces it, clicking again would close the panel
      if (a === 'lyrics' && o.lyrics && o.lyrics.getAttribute('aria-pressed') === 'true') { closeNp(); slSync(true, o); return; }
      if (a === 'connect' || a === 'lyrics' || a === 'queue') { closeNp(); setTimeout(function () { if (o[a]) o[a].click(); }, 120); return; }
      if (o[a]) o[a].click();
      setTimeout(syncNp, 150);
    });
    d._dragging = function () { return dragging; };
  }
  function syncNp() {
    var d = q1('#sb-np'), o = origs(); if (!d || !o || !document.body.classList.contains('sb-np-open')) return;
    var img = d.querySelector('.sb-cover img'), src = o.img ? (o.img.currentSrc || o.img.src) : '';
    src = src.replace(/(ab67616d0000)[0-9a-f]{4}/, '$1b273'); // same album art, 640px
    if (src && img.dataset.s !== src) { img.src = src; img.dataset.s = src; }
    d.querySelector('.sb-title').textContent = o.title ? o.title.textContent : '';
    d.querySelector('.sb-artist').textContent = o.artist ? o.artist.textContent : '';
    var playing = o.play && /pausar|pause/i.test(o.play.getAttribute('aria-label') || '');
    var pb = d.querySelector('[data-a=play]'); if (pb.dataset.p !== String(playing)) { pb.dataset.p = String(playing); pb.innerHTML = playing ? IC.pause : IC.play; }
    var seek = q1('input[type=range]', d);
    if (o.range && !d._dragging()) { seek.max = o.range.max; seek.value = o.range.value; }
    d.querySelector('.sb-pos').textContent = o.pos ? o.pos.textContent : '0:00';
    d.querySelector('.sb-dur').textContent = o.dur ? o.dur.textContent : '0:00';
    d.querySelector('[data-a=shuffle]').classList.toggle('on', !!(o.shuffle && /desactivar|disable|turn off/i.test(o.shuffle.getAttribute('aria-label') || '')));
    var rp = o.repeat ? o.repeat.getAttribute('aria-checked') : 'false';
    d.querySelector('[data-a=repeat]').classList.toggle('on', rp === 'true' || rp === 'mixed');
    d.querySelector('[data-a=like]').classList.toggle('on', !!(o.like && o.like.getAttribute('aria-checked') === 'true'));
    d.querySelector('[data-a=like]').style.visibility = o.like ? 'visible' : 'hidden';
    ['queue', 'connect'].forEach(function (k) { d.querySelector('[data-a=' + k + ']').disabled = !o[k] || !!o[k].disabled; });
    d.querySelector('[data-a=lyrics]').style.display = spotifyHas(o) ? '' : 'none'; // no lyrics: no option
    d.querySelector('[data-a=lyrics2]').style.display = spicyHas(o) ? '' : 'none';
  }
  // Android Back: the Gecko app talks to us through a native port (its canGoBack ignores pushState entries); the plain
  // WebView app can rely on history entries instead.
  var native = null;
  try {
    if (typeof browser !== 'undefined' && browser.runtime && browser.runtime.connect) {
      native = browser.runtime.connect({ name: 'sb' });  // -> background page -> app (content scripts can't use native messaging)
      native.onMessage.addListener(function (m) { if (m && m.back) closeTop(); });
    }
  } catch (e) { native = null; }
  var lyrGrace = 0, lyrAway = 0; // lyrAway: no auto-centring until this time, set while the finger scrolls the lyrics
  document.addEventListener('touchmove', function () { if (document.body.classList.contains('sb-lyrics')) lyrAway = Date.now() + 4000; }, { capture: true, passive: true });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-testid="lyrics-line"]')) lyrAway = 0; }, true);
  function overlayOpen() { var c = document.body.classList; return c.contains('sb-np-open') || c.contains('sb-panel') || c.contains('sb-lyrics'); }

  // ---- Spicy-style lyrics. page.js relays Spotify's lyrics response (line start times) and the player position; the real lines
  // are hidden and these are drawn instead: the current line scaled up and wiped word by word, the rest blurred by distance.
  // ponytail: Spotify only gives line times, so a line's words are timed by their length. Word-synced data needs another source.
  var colAct = null, spLast = null, spAt = 0;
  var SL = { sync: true, pref: 'spicy', map: {}, cur: '', id: '', pos: 0, at: 0, paused: true, act: -2, L: null, raf: 0 };
  window.addEventListener('message', function (e) {
    var m = e.data; if (!m || m.sb !== 'sb1') return;
    if (m.lyrics) SL.map[m.lyrics.id] = m.lyrics;
    if (m.st) { SL.meta = m.st; SL.cur = m.st.id; SL.pos = m.st.pos; SL.at = performance.now(); SL.paused = m.st.paused; }
  });
  try { if (localStorage.getItem('sbLyr') === 'spotify') SL.pref = 'spotify'; if (localStorage.getItem('sbSync') === '0') SL.sync = false; } catch (e) {}
  // Spotify's own lyrics view only follows the song while the current line sits in a central zone (and is jerky). Same idea as Spicy Lyrics:
  // the current line comes from the line times (Spotify's response, matched to the DOM by index) and every change glides it to the middle.
  // With "follow" off nothing scrolls; with it on, a hand scroll is respected for 4 s and then the view goes back to the current line.
  function spIndex(n) {
    var d = SL.map[SL.cur]; if (!d || d.type !== 'LINE_SYNCED' || d.lines.length !== n) return -2;   // -2: unknown
    var p = SL.paused ? SL.pos : SL.pos + performance.now() - SL.at, i = -1;
    for (var k = 0; k < n && d.lines[k][0] <= p; k++) i = k;
    return i;
  }
  function spFollow() {
    var cl = document.body.classList;
    if (!cl.contains('sb-lyrics') || cl.contains('sb-sl')) { spLast = null; return; }
    var ls = [].slice.call(document.querySelectorAll('[data-testid="lyrics-line"]')); if (!ls.length) return;
    var i = spIndex(ls.length), act = i >= 0 ? ls[i] : i === -2 ? colAct : null;
    if (!act) return;
    var first = spLast === null, changed = act !== spLast, back = spAway && Date.now() >= lyrAway;
    spLast = act; if (Date.now() < lyrAway) { spAway = true; return; } spAway = false;
    if (!SL.sync) return;
    for (var node = act; node && getComputedStyle(node).overflowY !== 'auto'; node = node.parentElement);
    if (!node) return;
    var r = act.getBoundingClientRect(), nr = node.getBoundingClientRect(), delta = (r.top + r.bottom) / 2 - (nr.top + nr.height / 2);
    if (changed || back || (Date.now() - spAt > 800 && Math.abs(delta) > 40)) { spAt = Date.now(); node.scrollBy({ top: delta, behavior: first ? 'auto' : 'smooth' }); }
  }
  var spAway = false;
  setInterval(spFollow, 150);
  function syncBtn() { var b = q1('#sb-sy'); if (b) b.classList.toggle('on', SL.sync); }
  function setSync(v) {
    SL.sync = v; try { localStorage.setItem('sbSync', v ? '1' : '0'); } catch (x) {}
    if (v) { lyrAway = 0; spLast = null; SL.act = -2; }   // jump back to the current line now
    syncBtn();
  }
  function setPref(k) { SL.pref = k; try { localStorage.setItem('sbLyr', k); } catch (x) {} }
  function lmBuild() {
    if (q1('#sb-lm') || !document.body) return;
    var b = document.createElement('button'), m = document.createElement('div');
    b.id = 'sb-lm'; b.setAttribute('aria-label', t('lyrStyle'));
    b.innerHTML = SPICY_ICON;
    m.id = 'sb-lmm';
    m.innerHTML = '<div role="menu"><h4>' + t('lyrStyle') + '</h4>' +
      ['spotify', 'spicy'].map(function (k) { return '<button role="menuitemradio" data-k="' + k + '"><span>' + t(k === 'spicy' ? 'lyrSpicy' : 'lyrSpotify') + '</span></button>'; }).join('') + '</div>';
    b.onclick = function () { m.classList.add('open'); };
    m.addEventListener('click', function (e) {
      var o = e.target.closest && e.target.closest('button[data-k]');
      if (o) setPref(o.dataset.k);
      if (o && o.dataset.k === 'spotify' && SL.own) { var or = origs(); SL.own = false; if (or && or.lyrics) or.lyrics.click(); }
      m.classList.remove('open');
    });
    var y = document.createElement('button');
    y.id = 'sb-sy'; y.setAttribute('aria-label', t('follow'));
    y.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.9 3A9 9 0 0 0 13 3.1V1h-2v2.1A9 9 0 0 0 3.1 11H1v2h2.1A9 9 0 0 0 11 20.9V23h2v-2.1a9 9 0 0 0 7.9-7.9H23v-2z"/></svg>';
    y.onclick = function () { setSync(!SL.sync); };
    document.body.appendChild(y); syncBtn();
    document.body.appendChild(b); document.body.appendChild(m);
  }
  // LRCLIB: second source for Spicy, asked (title, artist, length) only when Spotify has no timed lines for the song
  var lrc = {}; // track id -> 'wait' | 'none' | { id, lines }
  function parseLrc(s) {
    return (s || '').split('\n').map(function (l) { return /^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)/.exec(l); }).filter(Boolean)
      .map(function (m) { return [Math.round((m[1] * 60 + +m[2]) * 1000), m[3]]; });
  }
  // synced lines if the entry has them, else its plain text ({ still: true }), else null
  function lrcEntry(id, j) {
    var l = parseLrc(j && j.syncedLyrics); if (l.length > 1) return { id: id, lines: l };
    var p = ((j && j.plainLyrics) || '').trim();
    return p ? { id: id, still: true, lines: p.split('\n').map(function (x) { return [0, x]; }) } : null;
  }
  // Spotify's page policy blocks requests to other sites from here (seen on the phone): the background script makes them
  function lrcJson(url) {
    return fetch(url).then(function (r) { if (r.ok) return r.json(); if (r.status === 404) return null; throw new Error(r.status); });
  }
  function lrcGet(path, q) {
    var tail = path + '?' + new URLSearchParams(q);
    return typeof browser !== 'undefined' && browser.runtime && browser.runtime.sendMessage
      ? browser.runtime.sendMessage({ lrc: tail }) : lrcJson('https://lrclib.net/api/' + tail);
  }
  function lrcAsk() {
    var id = SL.cur, m = SL.meta; if (!id || lrc[id] || !m || !m.title || !m.artist) return;
    lrc[id] = 'wait';
    var sec = Math.round(m.dur / 1000);
    lrcGet('get', { track_name: m.title, artist_name: m.artist, duration: sec }).then(function (j) {
      var e = lrcEntry(id, j); if (e && !e.still) return e;
      // no exact synced match: search without "- Remastered" / "(feat. x)" tails, same length (+-3 s) only
      var name = m.title.replace(/\s+-\s.*$|\s*[([](feat|with|remaster)[^)\]]*[)\]]/gi, '');
      return lrcGet('search', { track_name: name, artist_name: m.artist }).then(function (all) {
        var found = (all || []).filter(function (x) { return Math.abs(x.duration - sec) <= 3; }).map(function (x) { return lrcEntry(id, x); }).filter(Boolean);
        return found.filter(function (x) { return !x.still; })[0] || e || found[0];
      });
    }).then(function (e) { lrc[id] = e || 'none'; })
      .catch(function () { setTimeout(function () { delete lrc[id]; }, 10000); }); // network trouble: ask again later
  }
  function spotifyHas(o) { return !!(o && o.lyrics && !o.lyrics.disabled); }
  // Spicy lyrics for the current song: { id, lines, still? } | 'wait' | 'none'. Synced first (Spotify, LRCLIB), then plain text
  function slData(o) {
    var d = SL.map[SL.cur];
    if (d && d.type === 'LINE_SYNCED' && d.lines.length > 1) return d;
    if (!d && spotifyHas(o) && !(SL.t0 && Date.now() - SL.t0 > 2500)) return 'wait'; // Spotify's may still arrive
    lrcAsk();
    var x = lrc[SL.cur] || 'wait';
    if (x === 'wait' || (typeof x === 'object' && !x.still)) return x;
    if (d && d.lines.length > 1) { d.still = true; return d; }
    return x;
  }
  // is the Spicy option worth showing: found, or Spotify has lyrics and nothing says otherwise yet
  function spicyHas(o) { var d = slData(o); return typeof d === 'object' || (d !== 'none' && spotifyHas(o)); }
  function lmSync(o) {
    lmBuild();
    var has = { spotify: spotifyHas(o), spicy: spicyHas(o) };
    var lm = q1('#sb-lm'); if (!lm) return;
    if (lm.dataset.p !== SL.pref) { lm.dataset.p = SL.pref; lm.innerHTML = SL.pref === 'spicy' ? SPICY_ICON : IC.lyr; lm.setAttribute('aria-label', t(SL.pref === 'spicy' ? 'lyrSpicy' : 'lyrSpotify')); } // shows the style in use
    lm.style.display = (SL.pref === 'spicy' ? has.spotify : has.spicy) ? '' : 'none'; // nothing to switch to: no button
    [].forEach.call(document.querySelectorAll('#sb-lmm button[data-k]'), function (b) {
      b.style.display = has[b.dataset.k] ? '' : 'none'; b.setAttribute('aria-checked', String(SL.pref === b.dataset.k));
    });
  }
  function slBuild(d) {
    var box = q1('#sb-sl'), inn = q1('#sb-sl-in');
    if (!box) { box = document.createElement('div'); box.id = 'sb-sl'; inn = document.createElement('div'); inn.id = 'sb-sl-in'; box.appendChild(inn); document.body.appendChild(box);
      var fs = document.createElement('button'); fs.id = 'sb-fs'; fs.setAttribute('aria-label', 'Fullscreen');
      fs.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5h5v2H7v3H5zM14 5h5v5h-2V7h-3zM5 14h2v3h3v2H5zM17 14h2v5h-5v-2h3z"/></svg>';
      fs.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else document.body.requestFullscreen(); };
      document.body.appendChild(fs);
      var x = document.createElement('button'); x.id = 'sb-x'; x.setAttribute('aria-label', t('close')); x.textContent = '\u00d7';
      x.onclick = closeTop;
      document.body.appendChild(x);
      box.addEventListener('touchmove', function () { lyrAway = Date.now() + 4000; }, { passive: true });
      box.addEventListener('click', function (e) {
        var l = e.target.closest && e.target.closest('.l'); if (!l || !SL.L) return;
        var ln = SL.L[+l.dataset.i]; lyrAway = 0; SL.pos = ln.t; SL.at = performance.now();
        window.postMessage({ sb: 'sb1', seek: ln.t }, '*');
      }); }
    inn.textContent = ''; SL.id = d.id; SL.src = d; SL.act = -2;
    q1('#sb-sl').classList.toggle('still', !!d.still); q1('#sb-sl').scrollTop = 0;
    if (d.still) { // no times: just the text, nothing to animate or seek
      SL.L = null;
      d.lines.forEach(function (x) { var el = document.createElement('div'); el.className = 'l'; el.textContent = x[1] || '\u00a0'; inn.appendChild(el); });
      return;
    }
    SL.L = d.lines.map(function (x, i) {
      var el = document.createElement('div'), txt = (x[1] || '').trim(), ws = [], n = 0;
      el.className = 'l n'; el.dataset.i = i;
      if (!txt || txt === '\u266a') { el.classList.add('i'); el.textContent = '\u266a'; }
      else txt.split(/\s+/).forEach(function (w) { var sp = document.createElement('span'); sp.className = 'w'; sp.textContent = w; el.appendChild(sp); ws.push({ el: sp, a: n, b: (n += w.length + 1) }); });
      inn.appendChild(el);
      return { t: x[0], el: el, ws: ws, n: n };
    });
  }
  function slTick() {
    if (!document.body.classList.contains('sb-sl')) { SL.raf = 0; return; }
    SL.raf = requestAnimationFrame(slTick);
    if (!SL.L) return;
    var away = Date.now() < lyrAway; if (SL.wasAway && !away && SL.sync) SL.act = -3; SL.wasAway = away;   // hand scroll over: glide back
    var L = SL.L, p = SL.paused ? SL.pos : SL.pos + performance.now() - SL.at, i = Math.max(SL.act, -1);
    while (i + 1 < L.length && L[i + 1].t <= p) i++;
    while (i >= 0 && L[i].t > p) i--;
    if (i !== SL.act) {
      var first = SL.act === -2;   // (-3: coming back from a hand scroll, glide)
      L.forEach(function (l, j) { l.el.classList.toggle('a', j === i); l.el.classList.toggle('p', j < i); l.el.classList.toggle('n', j > i); l.el.style.setProperty('--d', Math.abs(j - i)); });
      SL.act = i;
      var box = q1('#sb-sl'), el = i >= 0 && L[i].el;
      if (el && SL.sync && (first || Date.now() > lyrAway)) box.scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - box.clientHeight * 0.4, behavior: first ? 'auto' : 'smooth' });
    }
    if (i < 0) return;
    var ln = L[i], end = Math.min(i + 1 < L.length ? L[i + 1].t : Infinity, ln.t + 500 + ln.n * 85), lp = Math.max(0, Math.min(1, (p - ln.t) / Math.max(end - ln.t, 1)));
    ln.ws.forEach(function (w) { w.el.style.setProperty('--p', Math.max(0, Math.min(1, (lp * ln.n - w.a) / (w.b - w.a - 1))).toFixed(3)); });
  }
  function slSync(on, o) {
    if (!on) SL.t0 = 0; else if (!SL.t0 || SL.t0cur !== SL.cur) { SL.t0 = Date.now(); SL.t0cur = SL.cur; } // when we started waiting for this song's lyrics
    var d = on && SL.pref === 'spicy' ? slData(o) : 'none', ok = d !== 'none';
    if (ok && d !== 'wait' && SL.src !== d) slBuild(d);
    if (d === 'wait' && SL.id && SL.id !== SL.cur) { q1('#sb-sl-in').textContent = ''; SL.L = null; SL.id = ''; SL.src = null; } // other song's lines: drop them while waiting
    document.body.classList.toggle('sb-sl', ok);
    if (!ok) return;
    if (!q1('#sb-sl')) slBuild({ id: '', lines: [] });
    var cover = o && o.img ? (o.img.currentSrc || o.img.src).replace(/(ab67616d0000)[0-9a-f]{4}/, '$1b273') : '', box = q1('#sb-sl');
    if (cover && box.dataset.s !== cover) { box.dataset.s = cover; box.style.setProperty('--sb-cov', 'url("' + cover + '")'); }
    if (!SL.raf) SL.raf = requestAnimationFrame(slTick);
  }
  var lastReported = null;
  function report() {
    var o = overlayOpen(); if (!native || o === lastReported) return; lastReported = o;
    try { native.postMessage({ overlay: o }); } catch (e) {}
  }
  function openNp() {
    buildNp(); if (!hasNpUi() || !origs()) return;
    document.body.classList.add('sb-np-open');
    if (!native) { try { history.pushState({ sbnp: 1 }, ''); } catch (e) {} }
    syncNp(); report();
  }
  function closeNp() {
    if (!native && history.state && history.state.sbnp) history.back(); else document.body.classList.remove('sb-np-open');
    report();
  }
  // Back with an overlay up: close the topmost one (sheet first, then the devices/queue/lyrics panel)
  function closeTop() {
    if (document.body.classList.contains('sb-np-open')) { document.body.classList.remove('sb-np-open'); }
    else if (document.body.classList.contains('sb-panel') || document.body.classList.contains('sb-lyrics')) {
      SL.own = false; document.body.classList.remove('sb-own');
      var o = origs(); if (!(o && o.lyrics && o.lyrics.getAttribute('aria-pressed') === 'true')) document.body.classList.remove('sb-lyrics', 'sb-sl', 'sb-nolyr');
      if (o) [o.queue, o.lyrics, o.connect].forEach(function (b) { if (b && b.getAttribute('aria-pressed') === 'true') b.click(); });
    }
    setTimeout(report, 300);
  }
  window.addEventListener('popstate', function () { document.body.classList.remove('sb-np-open'); });
  // tap the cover/title in the bar -> expand (the like button and the other bar buttons keep working)
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest || !t.closest('[data-testid^="now-playing-widget"]')) return;
    var b = t.closest('button'); if (b && !/cover-art-button/.test(b.dataset.testid || '')) return;
    e.preventDefault(); e.stopPropagation(); openNp();
  }, true);
  setInterval(syncNp, 500);
  // ---- bottom navigation
  var NAV = [
    ['home', t('home'), '<svg viewBox="0 0 24 24"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>'],
    ['search', t('search'), '<svg viewBox="0 0 24 24"><path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.3 4.3-1.4 1.4-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"/></svg>'],
    ['library', t('library'), '<svg viewBox="0 0 24 24"><path d="M4 4h2v16H4zM8 4h2v16H8zM12.4 5.2l1.9-.6 4.6 15.3-1.9.6z"/></svg>']
  ];
  function buildNav() {
    if (q1('#sb-nav') || !document.body || location.hostname !== 'open.spotify.com') return; // not on accounts.spotify.com (login)
    var n = document.createElement('div'); n.id = 'sb-nav';
    n.innerHTML = NAV.map(function (i) { return '<button data-n="' + i[0] + '">' + i[2] + '<span>' + i[1] + '</span></button>'; }).join('');
    document.body.appendChild(n);
    n.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-n]'); if (!b) return;
      var k = b.dataset.n, cl = document.body.classList;
      if (overlayOpen()) closeTop();                     // close lyrics / queue / devices first
      if (k === 'library') { cl.toggle('sb-lib'); return; }
      cl.remove('sb-lib');
      if (k === 'home') { var h = q1('[data-testid="home-button"]'); if (h) h.click(); }
      else {
        var i = q1('[data-testid="search-icon"]'); if (i) (i.closest('button, a, [role=button]') || i).click();
        setTimeout(function () { var f = q1('[data-testid="search-input"]'); if (f) f.focus(); }, 250);
      }
    });
  }
  var navPath = location.pathname;
  function syncNav() {
    var n = q1('#sb-nav'); if (!n) return;
    if (location.pathname !== navPath) { navPath = location.pathname; document.body.classList.remove('sb-lib'); } // picked something: close the library
    var p = location.pathname, cl = document.body.classList;
    var cur = cl.contains('sb-lib') ? 'library' : /\/search(\/|$)/.test(p) ? 'search' : /^\/(intl-[a-z-]+\/)?$/.test(p) ? 'home' : '';
    [].forEach.call(n.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.n === cur); });
  }
  // Spotify keeps the library in a collapsed icon rail unless its own toggle ("Abre Tu biblioteca") is pressed
  var lastExpand = 0;
  var noLyrSince = 0;
  function expandLibrary() {
    var lib = q1('#Desktop_LeftSidebar_Id'); if (!lib || !document.body.classList.contains('sb-lib')) return;
    var t = lib.querySelector('button');
    if (t && /^(abre|open|expand|ampl)/i.test(t.getAttribute('aria-label') || '') && Date.now() - lastExpand > 1500) { lastExpand = Date.now(); t.click(); }
  }
  setInterval(function () { buildNav(); syncNav(); expandLibrary(); }, 400);
  // right panel (devices / queue / lyrics) is shown as a sheet only while its bar button is pressed
  setInterval(function () {
    var o = origs(); if (!o) return;
    var on = function (x) { return !!x && x.getAttribute('aria-pressed') === 'true'; };
    document.body.classList.toggle('sb-panel', on(o.queue) || on(o.connect));
    document.body.classList.toggle('sb-lyrics', on(o.lyrics) || Date.now() < lyrGrace || !!SL.own);
    document.body.classList.toggle('sb-own', !!SL.own);
    // lyrics panel open but nothing to show for 1.5 s (a song without lyrics): say so instead of a black screen
    var lyrOn = document.body.classList.contains('sb-lyrics'), hasLines = !!q1('[data-testid="lyrics-line"]');
    if (!lyrOn || hasLines) noLyrSince = 0; else if (!noLyrSince) noLyrSince = Date.now();
    slSync(lyrOn, o);
    var showNo = lyrOn && !hasLines && !document.body.classList.contains('sb-sl') && Date.now() - noLyrSince > 1500;
    // spFollow (below) does the scrolling; here only the current line by colour, as a fallback when the line times don't match the DOM
    if (!lyrOn) lyrAway = 0;
    if (lyrOn && hasLines) {
      var ls = [].slice.call(document.querySelectorAll('[data-testid="lyrics-line"]')), cc = {}, top = '', act = null;
      ls.forEach(function (l) { var c = getComputedStyle(l).color; cc[c] = (cc[c] || 0) + 1; if (!top || cc[c] > cc[top]) top = c; });
      // current line = the only one drawn in another colour; the instrumental marks (♪) can be white even when idle, so they only count when nothing else does
      var odd = ls.filter(function (l) { var c = getComputedStyle(l); return c.color !== top && c.textDecorationLine !== 'underline'; }),
          words = odd.filter(function (l) { return l.textContent.trim() !== '\u266a'; });
      act = words.length === 1 ? words[0] : !words.length && odd.length === 1 ? odd[0] : null;
      ls.forEach(function (l) { l.classList.toggle('sb-act', l === act); }); // lets the CSS drop the sticky touch :hover on every other line
      if (top) document.body.style.setProperty('--sb-lyr', top);
      colAct = act;
    }
    if (showNo && !q1('#sb-nolyr')) {
      var nl = document.createElement('div'); nl.id = 'sb-nolyr'; nl.innerHTML = '<span>' + t('noLyrics') + '</span>'; document.body.appendChild(nl);
    }
    document.body.classList.toggle('sb-nolyr', showNo);
    if (showNo && o.img) {
      var cover = (o.img.currentSrc || o.img.src).replace(/(ab67616d0000)[0-9a-f]{4}/, '$1b273'), nlEl = q1('#sb-nolyr');
      if (nlEl && nlEl.dataset.s !== cover) { nlEl.dataset.s = cover; nlEl.style.backgroundImage = 'url("' + cover + '")'; }
    }
    document.body.style.setProperty('--sb-bar', o.b.offsetHeight + 'px'); // the bar grows by a strip when playing on another device
    lmSync(o);
    // the lyrics header is an absolutely positioned sibling of the lines' wrappers, inside the fixed sheet
    var ln = document.body.classList.contains('sb-lyrics') && q1('[data-testid="lyrics-line"]');
    for (var a = ln; a && a !== document.body && a.parentElement && getComputedStyle(a).position !== 'fixed'; a = a.parentElement) {
      [].forEach.call(a.parentElement.children, function (k) {
        if (k !== a && !k.classList.contains('sb-hd') && getComputedStyle(k).position === 'absolute' && k.querySelector('button')) k.classList.add('sb-hd');
        if (k.classList.contains('sb-hd')) document.body.style.setProperty('--sb-hd', k.offsetHeight + 'px'); // lyrics start right under it
      });
    }
    report();
  }, 400);

  if (!apply()) document.addEventListener('DOMContentLoaded', apply);
  new MutationObserver(onMutate).observe(document, { childList: true, subtree: true });
})();
