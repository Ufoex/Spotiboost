// Runs in the page's own context (injected by boost.js). Finds Spotify's Platform object through React's tree
// (Spicetify patches the bundle for the same object) and gets rid of audio ads, like the adblockify extension does.
(function () {
  if (window.__sbPage) return; window.__sbPage = 1;
  const log = (...a) => console.log('SBPAGE', ...a);
  function findPlatform() {
    const rootEl = [document.body, ...document.body.children].find(e => Object.keys(e).some(k => k.startsWith('__reactContainer$')));
    if (!rootEl) return null;
    const stack = [rootEl[Object.keys(rootEl).find(k => k.startsWith('__reactContainer$'))]];
    for (let n = 0; stack.length && n < 300000; n++) {
      const f = stack.pop(), p = f.memoizedProps;
      if (p && p.platform && p.platform.version) return p.platform;
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
    return null;
  }
  // Lyrics for the content script: Spotify's own lyrics response (line times), and the player position below.
  const send = m => window.postMessage(Object.assign({ sb: 'sb1' }, m), '*');
  const fetch0 = window.fetch;
  window.fetch = function (u) {
    const r = fetch0.apply(this, arguments), m = /color-lyrics\/v2\/track\/(\w+)/.exec(typeof u === 'string' ? u : (u && u.url) || '');
    if (m) r.then(x => x.ok ? x.clone().json() : null).then(j => {
      const l = j && j.lyrics; if (!l || !l.lines) return;
      send({ lyrics: { id: m[1], type: l.syncType, lines: l.lines.map(x => [+x.startTimeMs, x.words]) } });
    }).catch(() => {});
    return r;
  };
  const played = new Set(), play = HTMLMediaElement.prototype.play, touched = new Set();
  let isAd = () => false; // set once the player is found
  // Ad audio: mute it, speed it up and jump to its last moments. Called from the poll below AND from the media's own events:
  // with the screen off the page is hidden and Gecko throttles timers, but media events still fire on time.
  const skipAd = m => {
    if (!/adstudio/.test(m.currentSrc)) return;
    if (!touched.has(m)) { touched.add(m); log('muting ad media, duration', m.duration); }
    m.muted = true; m.playbackRate = 16;
    if (isAd() && m.currentTime > 0.5 && isFinite(m.duration) && m.currentTime < m.duration - 0.3) m.currentTime = m.duration - 0.2;
  };
  const watched = new WeakSet();
  HTMLMediaElement.prototype.play = function () {
    played.add(this);
    if (!watched.has(this)) { watched.add(this); ['loadedmetadata', 'durationchange', 'canplay', 'playing', 'timeupdate'].forEach(e => this.addEventListener(e, () => skipAd(this))); }
    return play.apply(this, arguments);
  };
  const wait = setInterval(() => {
    const p = findPlatform();
    if (!p) return;
    clearInterval(wait);
    const reg = p.getRegistry();
    const player = reg.resolve([...reg._map.keys()].find(k => k.description === 'PlayerAPI'));
    isAd = () => { const it = player._state && player._state.item; return !!it && (it.type === 'ad' || (it.metadata && it.metadata.is_advertisement === 'true')); };
    // Skipping an ad is refused by the server and the in-stream API ignores it, so play it out silently and at once.
    let since = 0, adUri = '', rung = 0;
    log('ready v' + p.version);
    setInterval(() => {
      const s = player._state; if (!s || !s.item) return;
      const pa = s.positionAsOfTimestamp || 0, paused = !!s.isPaused || !!s.isBuffering;
      const it = s.item, artist = ((it.artists || [])[0] || {}).name || (it.metadata && it.metadata.artist_name);
      send({ st: { id: (it.uri || '').split(':')[2], pos: paused ? pa : pa + Date.now() - s.timestamp, paused, title: it.name || (it.metadata && it.metadata.title), artist, dur: s.duration } });
    }, 250);
    window.addEventListener('message', e => {
      const m = e.data; if (!m || m.sb !== 'sb1' || typeof m.seek !== 'number') return;
      try { (player.seekTo || player.seek).call(player, m.seek); } catch (x) { log('seek failed', x.message); }
    });
    // body.sb-buf while the player waits for audio: boost.js draws a spinner on the play buttons
    let bufSince = 0;   // only after 250ms, so a quick start does not flash the spinner
    setInterval(() => {
      const st = player._state;
      if (st && st.isBuffering && !st.isPaused) bufSince = bufSince || Date.now(); else bufSince = 0;
      const b = !!bufSince && Date.now() - bufSince > 250;
      if (document.body.classList.contains('sb-buf') !== b) document.body.classList.toggle('sb-buf', b);
    }, 100);
    // Every page load registers a new Connect device ("Web Player (Firefox)") and the one from the previous run lingers,
    // often still marked active: Play would then drive a dead session. Once, at start, pull playback to this session.
    const get = n => reg.resolve([...reg._map.keys()].find(k => k.description === n));
    let tries = 0;
    const pull = setInterval(() => {
      try {
        const devs = get('ConnectDevicesAPI').getDevices(), me = devs.find(d => d.isLocal), act = devs.find(d => d.isActive);
        if (!me && ++tries < 30) return;
        clearInterval(pull);
        if (me && act && !act.isLocal && act.name === me.name) {
          log('stale session', act.id.slice(0, 8), 'is active: pulling playback here');
          get('ConnectTransferAPI').pullToLocalDevice({}).then(() => log('pulled'), e => log('pull failed', e && e.message));
        }
      } catch (e) { clearInterval(pull); log('pull check failed', e.message); }
    }, 1000);
    // Safety net. The ad is over in a second or two; if it is still the current item after 4 s something hung (audio never
    // loaded, paused, or finished without Spotify noticing), so escalate whatever the audio element says. Per ad, one step each 3 s.
    const call = (...names) => {
      const n = names.find(x => typeof player[x] === 'function'); if (!n) return;
      const fail = e => log(n + ' failed', e && e.message);
      try { log('ad stuck: player.' + n + '()'); Promise.resolve(player[n]()).catch(fail); } catch (e) { fail(e); }
    };
    const steps = [
      () => call('resume', 'play'), // seen on the phone: audio ended, skipping refused, resume() moves on
      () => call('skipToNext', 'next'),
      ads => ads.forEach(m => { if (m.paused) play.call(m).catch(() => {}); ['timeupdate', 'ended'].forEach(e => m.dispatchEvent(new Event(e))); }),
      () => { // last resort, at most twice in 2 minutes so a restored ad can't become a reload loop
        const past = JSON.parse(sessionStorage.getItem('sbReloads') || '[]').filter(t => Date.now() - t < 120000);
        if (past.length >= 2) return log('ad stuck: giving up on reloading');
        sessionStorage.setItem('sbReloads', JSON.stringify(past.concat(Date.now())));
        log('ad stuck: reloading the page'); location.reload();
      }
    ];
    setInterval(() => {
      if (!isAd()) {
        if (since) { log('ad over after', Date.now() - since, 'ms'); since = 0; adUri = ''; }
        touched.forEach(m => { m.muted = false; m.playbackRate = 1; }); touched.clear();
        return;
      }
      const uri = player._state.item.uri;
      if (!since || uri !== adUri) { since = Date.now(); adUri = uri; rung = 0; log('AD', uri); }
      const ads = [...played].filter(m => /adstudio/.test(m.currentSrc));
      ads.forEach(skipAd);
      if (rung < steps.length && Date.now() - since > 4000 + rung * 3000) {
        log('ad stuck', rung + 1, 'hidden=' + document.hidden, ads.map(m => [m.currentTime.toFixed(1), m.duration, m.readyState, m.paused, m.ended].join('/')).join(' '));
        steps[rung++](ads);
      }
    }, 250);
  }, 500);
})();
