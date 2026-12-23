// Yerel yapay zekânın beyni: hangi sayfaları okuyacağı, ne isteneceği ve cevabın denetimi.
import { parcala } from './arama.js';

const TEMEL = `Sen Türk Silahlı Kuvvetleri personeline yardım eden bir talimname asistanısın. Sana bir soru ve kitaplardan alınmış numaralı kaynak metinler verilir.
Kurallar:
- Yalnızca verilen kaynaklardaki bilgiyi kullan. Kendi bilgini ekleme, tahmin etme.
- Süre, sayı, ceza ve madde numaralarını kaynakta yazdığı gibi aktar. Hesap yapma.
- Her cümlenin sonuna dayandığı kaynağın numarasını köşeli ayraçla yaz: [1]
- Türkçe, sade ve kısa yaz.
- Kaynaklar sorudan farklı bir şey anlatıyorsa ya da sorulan bilgi içlerinde açıkça yazmıyorsa yalnızca şunu yaz: BULUNAMADI
- Kaynaklar birbiriyle çelişirse [1] numaralı kaynağı esas al.
`;
export const yonerge = soru => TEMEL + (soruAyir(soru).sik
  ? `- Soru çoktan seçmeli. Önce kaynağın bu konuda ne dediğini bir cümleyle yaz. Şıkları tek tek açıklama. Anlamı bu cümleye en yakın şıkkı seç.
- Son satıra yalnızca doğru şıkkın harfini şu biçimde yaz: Cevap: (harf)`
  : `- Doğrudan sorunun cevabıyla başla. En çok üç kısa cümle yaz.`);

// Fotoğraftan gelen soruda şıkları kökten ayır
export function soruAyir(metin) {
  const satir = metin.split(/\n/).map(s => s.trim()).filter(Boolean), i = satir.findIndex(s => /^\(?[Aa]\s?[).\-:]/.test(s));
  if (i > 0) return { kok: satir.slice(0, i).join(' ').replace(/^\d{1,3}\s?[).\-:]\s*/, ''), sik: satir.slice(i).join('\n') };
  const m = metin.match(/\s\(?[Aa]\s?[)]\s/);
  if (m && m.index > 8) return { kok: metin.slice(0, m.index).trim(), sik: metin.slice(m.index).trim() };
  return { kok: metin.replace(/\s+/g, ' ').trim(), sik: '' };
}

export function pasajlar(arama, soru, adet = 4) {
  const { kok, sik } = soruAyir(soru), aday = new Map();
  const ekle = (q, kat) => { for (const r of arama.ara(q + ' ').sonuc) r.yerler.slice(0, 5).forEach((y, i) => {
    const an = r.kitap.id + y.si, p = (y.puan - i * .015) * kat, e = aday.get(an);
    if (!e) aday.set(an, { kitap: r.kitap, yer: y, puan: p }); else if (e.puan < p) e.puan = p; }); }; // yeri hep soru kökü belirler
  ekle(kok, 1);
  if (sik) for (const s of sik.split(/\n|\s(?=\(?[B-Eb-e]\s?[)]\s)/).slice(0, 5)) { const t = s.replace(/^\(?[A-Ea-e]\s?[).\-:]\s*/, ''); if (t.length > 3) ekle(kok + ' ' + t, .85); }
  const sirali = [...aday.values()].sort((a, b) => b.puan - a.puan), en = sirali[0]?.puan || 0;
  return sirali.filter(x => x.puan > .3 && x.puan > en * .55).slice(0, adet).map((x, i) => {
    const ham = x.kitap.metin[x.yer.si].split(' '), ilk = x.yer.isaret[0] ?? 0;
    let a = Math.max(0, ilk - 40);
    for (let j = ilk; j > Math.max(-1, ilk - 95); j--) if (/^(madde)$/i.test(ham[j]) && /^\d/.test(ham[j + 1] || '')) { a = j; break; } // maddenin başından al
    let metin = ham.slice(a, a + 165);
    if (metin.length < 120 && x.kitap.metin[x.yer.si + 1]) metin = metin.concat(x.kitap.metin[x.yer.si + 1].split(' ').slice(0, 165 - metin.length));
    return { ...x, no: i + 1, metin: metin.join(' ').replace(/[●•]+/g, ' ').replace(/([-_.])\1{4,}/g, ' ').replace(/\s+/g, ' ') };
  });
}

export const istem = (soru, p) => p.map(x => `[${x.no}] ${x.kitap.ad}, sayfa ${x.yer.si + 1}\n${x.metin}`).join('\n\n') + `\n\nSoru: ${soru.trim().slice(0, 1200)}`;

const YAZI = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90, yuz: 100 };
const ONLUK = new Set([10, 20, 30, 40, 50, 60, 70, 80, 90]);
function sayilar(m) {
  const r = new Set(), t = parcala(m);
  t.forEach((x, i) => {
    const d = x.match(/^\d+(\.\d+)?/); if (d) { r.add(d[0]); r.add(d[0].replace('.', '')); }
    const y = YAZI[x]; if (y) { r.add('' + y); const z = YAZI[t[i + 1]]; if (ONLUK.has(y) && z < 10) r.add('' + (y + z)); }
    const b = x.match(/^(yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan|on)(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz)$/); if (b) r.add('' + (YAZI[b[1]] + YAZI[b[2]]));
  });
  return r;
}
// Cevapta olup kaynakta olmayan sayılar: küçük modelin en tehlikeli hatası
export function denetle(cevap, soru, p) {
  const bulunamadi = !cevap.trim() || /BULUNAMADI/.test(cevap) || (!soruAyir(soru).sik && cevap.length < 220 && /(belirtilme|verilme|bulunma|yer alma|geçme)(miş|mekte|mamak|makta)/i.test(cevap));
  const kaynak = sayilar(p.map(x => x.metin).join(' ') + ' ' + soru);
  const temiz = cevap.replace(/\[\s*\d+(?:\s*,\s*\d+)*\s*\]/g, ' ').replace(/^\s*\d+[.)]\s/gm, ' ');
  const supheli = [...new Set((parcala(temiz).map(x => (x.match(/^\d+(\.\d+)?/) || [])[0]).filter(Boolean)))].filter(x => !kaynak.has(x) && !kaynak.has(x.replace('.', '')));
  const atif = [...new Set([...cevap.matchAll(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g)].flatMap(m => m[1].split(',').map(Number)))].filter(n => p.some(x => x.no === n));
  return { bulunamadi, supheli, atif };
}

// Şıklı soruda model şıkları uzun uzun gezer; ekrana sonuç ve ilk gerekçe yeter
export function sadelestir(cevap, soru) {
  if (!soruAyir(soru).sik) return cevap.trim();
  const m = [...cevap.matchAll(/Cevap\s*:\s*[("*]*([A-Ea-e])\b/g)].pop(); if (!m) return cevap.trim();
  const neden = cevap.slice(0, m.index).split(/\n+/).map(x => x.trim()).filter(x => x && !/^\W*[A-E]\s*(\)|:|şıkkı)/.test(x) && !/seçenek|şıkları|doğru şık/i.test(x));
  return `Cevap: ${m[1].toUpperCase()}\n${neden.slice(0, 2).join(' ')}`.trim();
}
export const eskiyebilir = (soru, cevap) => /\blira|\bTL\b|maaş|ücret|tazminat/i.test(cevap) && /\d/.test(cevap) || /bugün|şu an|güncel|bu yıl/i.test(soru);
