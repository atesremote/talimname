// Bez ciltli, altın yaldız baskılı kitap kapağı; kitap bilgisinden çizilir.
const onbellek = new Map();
let doku;
function bez() {
  if (doku) return doku;
  doku = document.createElement('canvas'); doku.width = doku.height = 128;
  const c = doku.getContext('2d'), d = c.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const v = 128 + ((x & 2) ^ (y & 2) ? 16 : -16) + (Math.random() - .5) * 44, i = (y * 128 + x) * 4;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 40;
  }
  c.putImageData(d, 0, 0); return doku;
}
export function altin(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  [[0, '#c9a24a'], [.25, '#f3dc94'], [.45, '#cfa647'], [.62, '#f7e7ad'], [.8, '#b98f38'], [1, '#e9cc7c']].forEach(([a, r]) => g.addColorStop(a, r));
  return g;
}
export function kapak(k) {
  if (onbellek.has(k.id)) return onbellek.get(k.id);
  const yatay = k.oran > 1, H = yatay ? 640 : 900, W = Math.round(H * k.oran);
  const t = document.createElement('canvas'); t.width = W; t.height = H;
  const c = t.getContext('2d');
  c.fillStyle = k.renk; c.fillRect(0, 0, W, H);
  c.fillStyle = c.createPattern(bez(), 'repeat'); c.fillRect(0, 0, W, H);
  // Işık ve sırt oluğu
  let g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.26)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 0, 64, 0);
  [[0, 'rgba(0,0,0,.28)'], [.35, 'rgba(255,255,255,.08)'], [.62, 'rgba(0,0,0,.42)'], [.78, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,0)']].forEach(([a, r]) => g.addColorStop(a, r));
  c.fillStyle = g; c.fillRect(0, 0, 64, H);

  const x = 92, sag = W - 46, en = sag - x;
  const bas = (ciz) => { // gömme baskı: altta koyu, üstte yaldız
    c.save(); c.translate(0, 2.5); c.fillStyle = c.strokeStyle = 'rgba(0,0,0,.45)'; ciz(); c.restore();
    c.fillStyle = c.strokeStyle = altin(c, x, 0, sag, H); ciz();
  };
  const ad = k.ad.toLocaleUpperCase('tr'), kelime = ad.split(' ');
  let boy = yatay ? 132 : 142, satir;
  for (; boy > 40; boy -= 4) {
    c.font = `800 ${boy}px "Sofia Sans Extra Condensed"`;
    satir = ['']; let sigmaz = false;
    for (const w of kelime) {
      if (c.measureText(w).width > en) sigmaz = true;
      const d = satir[satir.length - 1], y = d ? d + ' ' + w : w;
      if (c.measureText(y).width > en && d) satir.push(w); else satir[satir.length - 1] = y;
    }
    if (!sigmaz && satir.length * boy * .92 < H * (yatay ? .56 : .6)) break;
  }
  bas(() => {
    c.lineWidth = 5; c.beginPath(); c.moveTo(x, 62); c.lineTo(sag, 62); c.stroke();
    c.font = `800 ${boy}px "Sofia Sans Extra Condensed"`; c.textBaseline = 'alphabetic';
    satir.forEach((s, i) => c.fillText(s, x - 2, 62 + boy * .98 + i * boy * .92));
    c.lineWidth = 2; c.beginPath(); c.moveTo(x, H - 108); c.lineTo(sag, H - 108); c.stroke();
    let kb = 40; do c.font = `700 ${kb}px "Sofia Sans Extra Condensed"`; while (c.measureText(k.kod).width > en && kb-- > 20);
    c.fillText(k.kod, x, H - 58);
  });
  onbellek.set(k.id, t); return t;
}
