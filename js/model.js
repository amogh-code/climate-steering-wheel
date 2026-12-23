/* Talks to the worker. ask('road', {...}) resolves with the answer. */
const quick = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let slow = null, n = 0; const waiting = new Map();
const listen = w => {
  w.onmessage = ({ data }) => { const p = waiting.get(data.id); waiting.delete(data.id); if (p) data.error ? p.no(new Error(data.error)) : p.yes(data.answer); };
  w.onerror = e => { const err = new Error(e.message || 'The climate model could not start'); for (const p of waiting.values()) p.no(err); waiting.clear(); };
  return w;
};
listen(quick);
const send = (w, ask, more) => new Promise((yes, no) => { const id = ++n; waiting.set(id, { yes, no }); w.postMessage({ id, ask, ...more }); });
export const ask = (what, more) => send(quick, what, more);
/* Long questions get a second worker, so the wheel never waits for them. */
export const askSlow = (what, more) => send(slow ||= listen(new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })), what, more);
