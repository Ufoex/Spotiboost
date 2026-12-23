// Relay between the page's content script and the Android app (native messaging is only allowed from here):
//   content --{overlay:bool}--> app     app --{back:true}--> content
let content = null, nat = null;
function app() {
  if (!nat) {
    nat = browser.runtime.connectNative('browser');
    nat.onMessage.addListener(m => { if (content) content.postMessage(m); });
    nat.onDisconnect.addListener(() => { nat = null; });
  }
  return nat;
}
browser.runtime.onConnect.addListener(p => {
  content = p;
  p.onMessage.addListener(m => app().postMessage(m));
  p.onDisconnect.addListener(() => { if (content === p) { content = null; if (nat) nat.postMessage({ overlay: false }); } });
});
// LRCLIB for the content script, whose own requests the page's policy blocks
browser.runtime.onMessage.addListener(m => {
  if (!m || typeof m.lrc !== 'string') return;
  return fetch('https://lrclib.net/api/' + m.lrc).then(r => { if (r.ok) return r.json(); if (r.status === 404) return null; throw new Error(r.status); });
});
