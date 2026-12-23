// Yerel yapay zekânın beyni: hangi sayfaları okuyacağı, ne isteneceği ve cevabın denetimi.
import { parcala } from './arama.js';
import { parcala2 } from './parcalar.js';

const TEMEL = `Sen Türk Silahlı Kuvvetleri personeline yardım eden bir talimname asistanısın. Sana kitaplardan alınmış numaralı kaynak metinler ve bir soru verilir.
Kurallar:
- Yalnızca kaynaklardaki bilgiyi kullan. Aynı bilgi kaynakta başka kelimelerle anlatılmış olabilir, anlamına bak.
- Kaynakların hepsi soruyla ilgili değildir. İlgisiz olanları hiç anma.
- Süre, sayı, ceza ve madde numaralarını kaynakta yazdığı gibi aktar. Hesap yapma.
- Her cümlenin sonuna dayandığı kaynağın numarasını köşeli ayraçla yaz: [1]
- Türkçe, sade ve kısa yaz. Başlık, liste ve özet yazma.
- Sorulan şey kaynaklarda yoksa ya da kaynak başka bir şeyi anlatıyorsa yalnızca şunu yaz: BULUNAMADI
`;
export const yonerge = soru => TEMEL + (soruAyir(soru).sik
  ? `- Soru çoktan seçmeli. Yalnızca iki satır yaz.
- Birinci satır "Kitapta:" ile başlar ve soruyu cevaplayan bilgiyi kaynaktan aktarır.
- İkinci satır "Cevap:" ile başlar ve bu bilgiye uyan şıkkın harfini yazar. Başka satır yazma.`
  : `- İlk cümlede doğrudan soruyu cevapla. En çok üç cümle yaz.`);

// Fotoğraftan gelen soruda şıkları kökten ayır
export function soruAyir(metin) {
  const satir = metin.split(/\n/).map(s => s.trim()).filter(Boolean), i = satir.findIndex(s => /^\(?[Aa]\s?[).\-:]/.test(s));
  if (i > 0) return { kok: satir.slice(0, i).join(' ').replace(/^\d{1,3}\s?[).\-:]\s*/, ''), sik: satir.slice(i).join('\n') };
  const m = metin.match(/\s\(?[Aa]\s?[)]\s/);
  if (m && m.index > 8) return { kok: metin.slice(0, m.index).trim(), sik: metin.slice(m.index).trim() };
  return { kok: metin.replace(/\s+/g, ' ').trim(), sik: '' };
}

const soruCumlesi = /aşağıdaki(lerden|\s)|hangisi(dir)?\s*\?|boşlu(ğu|k)\s+doldur/i;
const temizle = m => m.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/[●•]+/g, ' ').replace(/([-_.])\1{4,}/g, ' ').replace(/\s+/g, ' ');
// Modelin okuyacağı yerler: sayfa araması ile paragraf puanı birleştirilir. Sorunun cümlesi kitapta geçmese de konu bulunur.
export function pasajlar(arama, soru, { adet = 6, kelime = 130 } = {}) {
  const K = arama.kitaplar, P = arama.parcalar ||= parcala2(K); arama.parcaDizini(P);
  const { kok, sik } = soruAyir(soru), puan = new Map(), yerler = new Map(), ekle = (j, sira, w = 1) => puan.set(j, (puan.get(j) || 0) + w / (10 + sira));
  const sayfa = []; for (const r of arama.ara(kok + ' ').sonuc) if (!r.kitap.soru) for (const y of r.yerler.slice(0, 8)) sayfa.push({ ki: K.indexOf(r.kitap), y });
  sayfa.sort((a, b) => b.y.puan - a.y.puan); let n = 0;
  for (const { ki, y } of sayfa) { const w = y.isaret[0] ?? 0, j = P.findIndex(p => p[0] === ki && p[1] === y.si && w >= p[2] && w < p[3]); if (j < 0 || yerler.has(j)) continue; yerler.set(j, y); ekle(j, n++); if (n >= 40) break; }
  arama.parcaAra(kok).slice(0, 40).forEach(([j], i) => ekle(j, i)); if (sik) arama.parcaAra(soru).slice(0, 40).forEach(([j], i) => ekle(j, i, .7));
  const r = [];
  for (const [j] of [...puan].sort((a, b) => b[1] - a[1])) {
    if (r.length >= adet) break; const [ki, si, a, b] = P[j], ham = K[ki].metin[si].split(' ');
    const e = r.find(x => x.kitap === K[ki] && x.yer.si === si && a < x.b + 25 && b > x.a - 25); // komşu parça: aynı kaynağı uzat
    if (e) { e.a = Math.min(e.a, a); e.b = Math.max(e.b, b); e.metin = temizle(ham.slice(e.a, e.b).join(' ')); continue; }
    let m = ham.slice(a, a + kelime); const bit = a + m.length; if (m.length < kelime * .6 && K[ki].metin[si + 1] && bit >= ham.length) m = m.concat(K[ki].metin[si + 1].split(' ').slice(0, kelime - m.length));
    const metin = temizle(m.join(' ')); if (soruCumlesi.test(metin)) continue; // sınav sorusu kaynak sayılmaz
    r.push({ kitap: K[ki], yer: yerler.get(j) || { si, puan: 0, isaret: isaretle(arama, kok, ham, a, Math.min(b, ham.length)), alinti: [] }, a, b: bit, metin, no: r.length + 1 });
  }
  return r;
}
// Paragraftan gelen kaynakta kitap açılınca boyanacak kelimeler
function isaretle(arama, soru, ham, a, b) { const i = arama.eslesen(soru, ham.slice(a, b)).map(x => x + a); return i.length ? i : Array.from({ length: Math.min(8, b - a) }, (_, k) => a + k); }
// Soruda geçen özel ad ya da model numarası hiçbir kitapta yoksa modele sormadan söyle
export function bilinmeyenAd(arama, soru) {
  const { kok } = soruAyir(soru), w = kok.split(/\s+/);
  return w.filter((x, i) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]{3,}|^(?=.*\d)(?=.*[A-Za-z])[\w-]{3,}/.test(x)).map(x => x.replace(/['’].*$|[^\p{L}\p{N}-]+$/gu, '')).filter(x => !arama.biliyor(x));
}

// En ilgili kaynak sorunun hemen üstünde dursun: küçük model yakındakini daha iyi okur
export const istem = (soru, p, ters = true) => (ters ? [...p].reverse() : p).map(x => `[${x.no}] ${x.kitap.ad}, sayfa ${x.yer.si + 1}\n${x.metin}`).join('\n\n') + `\n\nSoru: ${soru.trim().slice(0, 1200)}`;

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
