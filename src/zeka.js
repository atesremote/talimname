// Yerel yapay zekânın beyni: hangi sayfaları okuyacağı, ne isteneceği ve cevabın denetimi.
import { parcala } from './arama.js';

const TEMEL = `Sen Türk Silahlı Kuvvetleri personeline yardım eden bir talimname asistanısın. Sana kitaplardan alınmış numaralı kaynak metinler ve bir soru verilir.
Önce bütün kaynakları oku ve anla. Soruyu bu bilgiden sonuç çıkararak çöz. Sorunun cümlesini kaynakta aynen arama, aynı bilgi başka kelimelerle anlatılmış olabilir.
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

// 1. aşama: model soruyu anlar ve kitaplarda ne aranacağını söyler. Sorunun kelimeleri kitapta geçmese de konu bulunur.
export const ARAMA_YONERGE = `Sen askerî mevzuat ve talimname uzmanısın. Sana bir soru verilir. Soruyu cevaplama.
Bu sorunun cevabının yazdığı sayfayı bulmak için kitaplarda aranacak ifadeleri yaz.
- Tam 5 satır yaz, her satırda 2-5 kelimelik tek bir ifade olsun.
- Günlük dili resmî terime çevir. Örnek: "askerden kaçmak" için "firar", "izinsiz uzaklaşma".
- Sorudaki cümleyi aynen tekrarlama. Konunun başlığını, tanımını ve cevapta geçmesi beklenen kelimeleri yaz.
- Numara, tire ya da açıklama yazma.`;
export const ifadeler = metin => [...new Set(metin.split(/\n+/).map(x => x.replace(/^[\s\-*•\d.)"“]+|["”.,;:]+$/g, '').replace(/\*\*/g, '').trim()).filter(x => x.length > 3 && x.split(/\s+/).length <= 8))].slice(0, 6);

const soruCumlesi = /aşağıdaki(lerden|\s)|hangisi(dir)?\s*\?|boşlu(ğu|k)\s+doldur/i;
export function pasajlar(arama, soru, ek = [], { adet = 4, kelime = 165 } = {}) {
  const { kok, sik } = soruAyir(soru), aday = new Map();
  const ekle = (q, kat) => { let sira = 0; for (const r of arama.ara(q + ' ').sonuc) { if (r.kitap.soru) continue; for (const y of r.yerler.slice(0, 6)) {
    const an = r.kitap.id + y.si, p = y.puan * kat - sira * .012, e = aday.get(an); sira++;
    if (!e) aday.set(an, { kitap: r.kitap, yer: y, puan: p, sayi: 1, kat }); else { e.sayi++; if (p > e.puan) { e.puan = p; if (kat > e.kat - .001) { e.yer = y; e.kat = kat; } } }
  } } };
  ekle(kok, 1); ek.forEach(q => ekle(q, .9));
  if (sik) for (const s of sik.split(/\n|\s(?=\(?[B-Eb-e]\s?[)]\s)/).slice(0, 5)) { const t = s.replace(/^\(?[A-Ea-e]\s?[).\-:]\s*/, ''); if (t.length > 3) ekle(kok + ' ' + t, .85); }
  const sirali = [...aday.values()].map(x => ({ ...x, puan: x.puan + Math.min(.36, (x.sayi - 1) * .09) })).sort((a, b) => b.puan - a.puan), en = sirali[0]?.puan || 0, r = [];
  for (const x of sirali) {
    if (r.length >= adet || x.puan < .3 || x.puan < en * .45) break;
    const m = parca(x.kitap, x.yer, kelime); if (soruCumlesi.test(m)) continue; // sınav sorusu kaynak sayılmaz
    r.push({ ...x, no: r.length + 1, metin: m });
  }
  return r;
}
// Eşleşmenin bulunduğu maddeyi ya da paragrafı baştan al, sayfa biterse sonrakinden devam et
function parca(kitap, yer, kelime) {
  const ham = kitap.metin[yer.si].split(' '), ilk = yer.isaret[0] ?? 0; let a = Math.max(0, ilk - 40);
  for (let j = ilk; j > Math.max(-1, ilk - 95); j--) if (/^madde$/i.test(ham[j]) && /^\d/.test(ham[j + 1] || '')) { a = j; break; }
  let m = ham.slice(a, a + kelime);
  if (m.length < kelime * .75 && kitap.metin[yer.si + 1]) m = m.concat(kitap.metin[yer.si + 1].split(' ').slice(0, kelime - m.length));
  return m.join(' ').replace(/[●•]+/g, ' ').replace(/([-_.])\1{4,}/g, ' ').replace(/\s+/g, ' ');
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
