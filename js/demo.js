/* One click: thirty seconds that show what the wheel does. Touching the wheel takes over at any moment. */
import { app, steer, setPolicy, setStart, caption, drive, touched, back } from './main.js';
export async function demo() {
  app.busy?.stop?.(); back(); touched(); let on = true; const alive = () => on, me = { stop() { on = false; caption(''); app.busy = null; } }; app.busy = me;
  const say = async (t, ms) => { if (on) { caption(t); await app.wait(ms); } };
  await setPolicy({}); await setStart(2027); app.wheel.select('all');
  await say('This is the road we are on', 2300);
  if (on) { caption('Undo today’s policies: it gets hotter'); await steer('all', -1, 1600, alive); await app.wait(1500); }
  if (on) { caption('Everything, at full speed'); await steer('all', 1, 2800, alive); await app.wait(2200); }
  if (on) { await steer('all', 0, 1100, alive); await setPolicy({}); }
  for (const [k, t] of [['methane', 'Only methane'], ['price', 'Plus a carbon price'], ['sunwind', 'Plus sun and wind'], ['efficiency', 'Plus wasting less']]) if (on) { caption(t); await steer(k, 1, 900, alive); await app.wait(900); }
  if (on) { app.busy = null; caption(''); app.wheel.select('all'); await drive(alive); }
}
