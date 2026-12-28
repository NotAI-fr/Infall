// The Update button on the start screen. The app around the game looks for a new
// release and installs it (wrap/); here it only says so. In a browser there is none.
const APPS = ['127.0.0.1:47811', 'appassets.androidplatform.net'];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// idle(): whether no run is on. waiting(): whether this is the start screen.
export function setupUpdate(idle, waiting) {
  const button = document.getElementById('update');
  if (!APPS.includes(location.host)) return { show() {} };
  let shown = false, busy = false, wanted = false, clean = false; // clean: there is an app with the old id to remove first
  const place = () => { button.hidden = !(shown && wanted); };
  const say = (text) => { button.textContent = text; wanted = Boolean(text); place(); };
  const ask = () => fetch('update').then((r) => r.json());
  const tell = (key, what) => fetch(`${key}/${what}`, { method: 'POST' }).then((r) => { if (!r.ok) throw new Error(what); });

  async function follow(facts) { // until there is nothing left to wait for
    clean = Boolean(facts.old);
    if (clean) return say('Remove the old version');
    let mine = false; // whether this page put the new one in place. The program goes on saying "done" to the new page too
    for (;; facts = await ask()) {
      const { key, state, part } = facts;
      if (state === 'loading' || state === 'loaded') say(`Updating ${Math.floor(part * 100)}%`);
      if (state === 'loaded' && idle()) { await tell(key, 'apply'); mine = true; } // never into a run
      else if (state === 'done') { say(''); if (mine && waiting()) location.reload(); return; } // else the next start is the new one
      else if (state === 'ready' || state === 'failed') return say(state === 'ready' ? 'Update' : 'Update failed, try again');
      else if (state === 'none') return say('');
      await wait(250);
    }
  }
  async function run(first) {
    if (busy) return;
    busy = true;
    try {
      const facts = await ask();
      if (first) await tell(facts.key, first);
      await follow(first ? await ask() : facts);
    } catch { // the app will say more when asked again
      say(wanted ? 'Update failed, try again' : '');
    }
    busy = false;
  }
  button.addEventListener('click', () => run(clean ? 'clean' : 'update'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  window.addEventListener('focus', () => run()); // back from a question that Android asked
  run();
  return { show(yes) { shown = yes; place(); } };
}
