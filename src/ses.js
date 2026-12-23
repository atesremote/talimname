// Gerçek kitap kayıtları (Kenney RPG Audio, CC0)
const DOSYA = ['bookFlip1', 'bookFlip2', 'bookFlip3', 'bookOpen', 'bookClose', 'bookPlace1', 'bookPlace2'];
let ctx, ses = {};
export async function sesHazirla() {
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    await Promise.all(DOSYA.map(async d => { ses[d] = await ctx.decodeAudioData(await (await fetch(`sfx/${d}.ogg`)).arrayBuffer()); }));
  } catch (e) { /* ses yoksa uygulama sessiz çalışır */ }
}
export function cal(ad, { guc = .8, hiz = 1, gecikme = 0, yon = 0 } = {}) {
  if (!ctx || !ses[ad]) return;
  if (ctx.state === 'suspended') ctx.resume();
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = ses[ad];
  s.playbackRate.value = hiz * (.93 + Math.random() * .14); g.gain.value = guc * (.85 + Math.random() * .3);
  let son = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = yon; g.connect(p); son = p; }
  s.connect(g); son.connect(ctx.destination); s.start(ctx.currentTime + gecikme);
}
let sonF = 0;
export function sayfaSesi(o = {}) { let n; do n = 1 + Math.floor(Math.random() * 3); while (n === sonF); sonF = n; cal('bookFlip' + n, o); }
export const titre = ms => { try { if (window.Yerel) window.Yerel.titre(ms); else navigator.vibrate?.(ms); } catch (e) {} };
