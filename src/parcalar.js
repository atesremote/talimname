// Kitapları anlam aramasının birimi olan kısa parçalara böler. Aynı bölme derlemede ve telefonda yapılır.
// "Firar ve cezası: Madde 66" gibi yerlerde madde başlığı da parçaya girsin
function baslikBas(w, i) { let j = i; while (j > 0 && i - j < 14 && !/[.;)]$|^\d+$/.test(w[j - 1]) && (j === i || !/:$/.test(w[j - 1]))) j--; return i - j < 14 && i - j > 0 ? j : i; }
export function parcala2(kitaplar, boy = 110, adim = 78) {
  const r = [];
  kitaplar.forEach((k, ki) => { if (k.soru) return; k.metin.forEach((m, si) => {
    const w = m ? m.split(' ') : []; if (w.length < 6 || (m.match(/\d[-–]\d{1,3} \d{1,2}\. /g) || []).length > 4) return; // içindekiler sayfası kaynak olmaz
    const bas = [0]; w.forEach((x, i) => { if (/^madde$/i.test(x) && /^\d+/.test(w[i + 1] || '') && /^[–\-(:]/.test(w[i + 2] || '') && i > 12) bas.push(baslikBas(w, i)); }); // madde başından yeni parça
    bas.forEach((b, j) => { const s = bas[j + 1] ?? w.length; for (let a = b; a < s; a += adim) { r.push([ki, si, a, Math.min(s, a + boy)]); if (a + boy >= s) break; } });
  }); });
  return r;
}
export const parcaMetni = (kitaplar, [ki, si, a, b]) => `${kitaplar[ki].ad}. ` + kitaplar[ki].metin[si].split(' ').slice(a, b).join(' ').replace(/([-_.])\1{4,}/g, ' ').replace(/[●•]+/g, ' ');
