// Kitapları anlam aramasının birimi olan kısa parçalara böler. Aynı bölme derlemede ve telefonda yapılır.
export function parcala2(kitaplar, boy = 110, adim = 78) {
  const r = [];
  kitaplar.forEach((k, ki) => { if (k.soru) return; k.metin.forEach((m, si) => {
    const w = m ? m.split(' ') : []; if (w.length < 6) return;
    const bas = [0]; w.forEach((x, i) => { if (/^madde$/i.test(x) && /^\d+/.test(w[i + 1] || '') && /^[–\-(:]/.test(w[i + 2] || '') && i > 12) bas.push(i); }); // madde başından yeni parça
    bas.forEach((b, j) => { const s = bas[j + 1] ?? w.length; for (let a = b; a < s; a += adim) { r.push([ki, si, a, Math.min(s, a + boy)]); if (a + boy >= s) break; } });
  }); });
  return r;
}
export const parcaMetni = (kitaplar, [ki, si, a, b]) => `${kitaplar[ki].ad}. ` + kitaplar[ki].metin[si].split(' ').slice(a, b).join(' ').replace(/([-_.])\1{4,}/g, ' ').replace(/[●•]+/g, ' ');
