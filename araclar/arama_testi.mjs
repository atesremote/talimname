import fs from 'fs'; import { Arama } from '../src/arama.js';
const k = JSON.parse(fs.readFileSync(new URL('../web/kitaplik/kitaplik.json', import.meta.url)));
let t = performance.now(); const A = await Arama.olustur(k, () => {}); console.log('dizin', (performance.now() - t).toFixed(0), 'ms', A.kelimeler.length, 'kelime');
// [sorgu, beklenen kitap, metinde geçmesi gereken parça]
const T = [
 // Kitap adı: tam, yarım, hatalı, bitişik
 ['iç hizmet','ic-hizmet-kanunu',null],['ichizmet','ic-hizmet-kanunu',null],['ic hizmt kanun','ic-hizmet-kanunu',null],['211','ic-hizmet-kanunu',null],
 ['mühimmat','topcu-muhimmati',null],['muhimat','topcu-muhimmati',null],['TAM ATIM','tam-atim-unsurlari',null],['harita cantası','harita-cantasi',null],
 ['haritabilgisi','ortak-temel-egitim',/harita/i],['harita','harita-okuma-rehberi',null],['askeri işaretler','askeri-isaretler',null],['sar56','sar-56',null],['sağlık yeteneği','saglik-yonetmeligi',null],['atış emniyeti','atis-emniyeti',null],['ortak temel sorular','ortak-temel-sorular',null],['disiplin','disiplin-kanunu',null],['askeri ceza','askeri-ceza-kanunu',null],['askeri czea kanunu','askeri-ceza-kanunu',null],
 ['1632','askeri-ceza-kanunu',null],['6413','disiplin-kanunu',null],['926 sayılı kanun','personel-kanunu',null],['personel kanunu','personel-kanunu',null],['izin','izin-yonetmeligi',null],['izin yönetmelği','izin-yonetmeligi',null],
 ['kbrn','kbrn-brosuru',null],['yitp','yitp',null],['sıfırlama','sifirlama-kagitlari',null],['ortak temel','ortak-temel-egitim',null],['atama yönetmeliği','atama-bilgi-notu',null],
 // Kitap + yer
 ['disiplin kanunu madde 21','disiplin-kanunu',/^MADDE \[?21/i],['iç hizmet kanunu madde 14','ic-hizmet-kanunu',/Madde 14/],['askeri ceza kanunu madde 66','askeri-ceza-kanunu',/Madde 66/i],['personel kanunu madde 30','personel-kanunu',/Madde 30/i],
 // Belgede geçen cümle
 ['hesap makinesi','harita-cantasi',/HESAP MAKİNESİ/],['el feneri','',/fener/i],['askerlik harp sanatını öğrenmek','ic-hizmet-kanunu',/Harp sanat/],
 ['kılavuz kabarıntısı','topcu-muhimmati',/Kılavuz/],['eğitim atış mühimmatı rengi','topcu-muhimmati',/rengi|Eğitim Atış/],['beyaz kese','tam-atim-unsurlari',/Beyaz/],
 ['yurt savunması ve caydırıcılık','ic-hizmet-kanunu',null],['ataletsel konumlama sistemi','yitp',/Ataletsel/i],['dönüölçer','yitp',null],['geçirgen olan elbise','kbrn-brosuru',/GEÇİRGEN/i],
 // Soru
 ['asker kimdir','ic-hizmet-kanunu',/Askerlik mükellefiyeti altına/],['üst kime denir','',/Üst/],['emir nedir','ic-hizmet-kanunu',/Emir:/],['amir nedir','ic-hizmet-kanunu',/Amir:/],['disiplin nedir','ic-hizmet-kanunu',/Disiplin:/],
 ['kör tapa ne işe yarar','topcu-muhimmati',/Kör Tapa/i],['harita nedir','ortak-temel-egitim',/yeryüzünün/i],['şeker hastalığı askerlik','saglik-yonetmeligi',null],['ggkd nedir','kbrn-brosuru',/GGKD/],['askerler siyasi partiye üye olabilir mi','',/siyas/i],
 // Günlük dil → resmî terim
 ['evlenince kaç gün izin var','izin-yonetmeligi',/evlen/i],['babam öldü kaç gün izin','izin-yonetmeligi',/ölüm|vefat|öl/i],['doğum izni','',/doğum/i],['hasta olursam rapor','',/rapor/i],
 ['askerden kaçmanın cezası','askeri-ceza-kanunu',/firar|kaç/i],['nöbette uyumak','',/uyu/i],['amirine vurmanın cezası','askeri-ceza-kanunu',/taar?ruz|taaruz|müessir/i],['silahımı kaybettim','',/kaybe/i],['emre itaatsizlik cezası','',/itaatsiz/i],['sarhoş olmak','',/sarhoş|alkol/i],
 ['pusulasız yön bulma','harita-okuma-rehberi',/yön|kuzey/i],['kanama nasıl durdurulur','ortak-temel-egitim',/kanama/i],['yaralıya turnike uygulama','ortak-temel-egitim',/turnike/i],['nöbette parola nasıl sorulur','ortak-temel-egitim',/parola/i],
 ['gaz maskesi ne kadar sürede takılır','',/maske/i],['mayın görünce ne yapmalı','ortak-temel-egitim',/mayın|EYP/i],['terfi için gereken süre','personel-kanunu',/terfi|bekleme|yüksel/i],['maaşım ne kadar kesilir','',/ayl|maaş/i],
 ['xqzwv','',null],
];
let ok = 0;
for (const [q, b, p] of T) {
  t = performance.now(); const { sonuc, duzeltme } = A.ara(q); const ms = performance.now() - t, r = sonuc[0];
  const al = r?.yerler[0]?.alinti.map(([x, i]) => i ? `[${x}]` : x).join(' ') || '';
  if (q === 'asker kimdir' && sonuc.some(x => x.yerler.some(y => y.alinti.some(([w, m]) => m && /^asgari/i.test(w))))) { console.log('XX  asker→asgari'); ok--; }
  const ilk2 = sonuc.slice(1, 3).map(x => x.kitap.id + ' ' + x.puan.toFixed(2)).join(', ');
  const iyi = (b === '' ? !!r === !!p : r?.kitap.id === b) && (!p || (r.yerler.length && p.test(r.yerler[0].alinti.map(x => x[0]).join(' '))) || (p.source[0] === '^' && r.yerler[0].alinti.map(x => x[0]).join(' ').search(new RegExp(p.source.slice(1), 'i')) >= 0)); ok += iyi;
  console.log(`${iyi ? 'OK ' : 'XX '} ${q}  →  ${r ? r.kitap.id + (r.ad ? ' (ad)' : ` s.${r.yerler[0].si + 1}`) + ' ' + r.puan.toFixed(2) : '-'} +${sonuc.length - 1} ${ms.toFixed(0)}ms ${duzeltme || ''} | ${ilk2}\n      ${al}`);
}
console.log(ok + '/' + T.length); process.exit(ok === T.length ? 0 : 1);
