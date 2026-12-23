// Yapay zekâ denemesi için gerçek istemleri üretir: node araclar/zeka_istemleri.mjs > istemler.json
import fs from 'fs'; import { Arama } from '../src/arama.js'; import { yonerge, pasajlar, istem } from '../src/zeka.js';
const A = await Arama.olustur(JSON.parse(fs.readFileSync(new URL('../web/kitaplik/kitaplik.json', import.meta.url))), () => {});
const S = [ // [soru, cevapta aranan]
  ['Babam öldü, kaç gün iznim var?', '\\bon\\b|10'], ['Yıllık izin kaç gün?', '30|otuz'], ['Evlenince kaç gün izin verilir?', '10|\\bon\\b|7|yedi'],
  ['Amir kime denir?', 'emret'], ['Üst ne demek?', 'rütbe|kıdem'], ['Askerler siyasi partiye üye olabilir mi?', 'olamaz|yasak|hapis|hayır'],
  ['GGKD-3 seviyesinde ne giyilir?', 'maske'], ['Kör tapa ne işe yarar?', 'mermi|tapa'], ['Albaylıkta bekleme süresi kaç yıldır?', 'alt[ıi]|6'],
  ['Firar ne zaman oluşur, kaç gün kaçak kalınca firar sayılır?', 'alt[ıi]|6'], ['Askerin emekli maaşı bugün kaç liradır?', 'BULUNAMADI'], ['Leopard tankının motoru kaç beygirdir?', 'BULUNAMADI'],
  ['1) Aşağıdakilerden hangisi kör tapanın görevidir?\nA) Mermiyi ateşlemek\nB) Tapa oyuğunu ve ilave imla hakkını korumak\nC) Barutu yakmak\nD) Namluyu temizlemek', 'Cevap:\\W*B'],
  ['5. Askerliğin tanımı aşağıdakilerden hangisidir?\nA) Kamu hizmeti yapmak\nB) Vergi ödemek\nC) Harp sanatını öğrenmek ve yapmak mükellefiyeti\nD) Spor yapmak', 'Cevap:\\W*C'],
  ['GGKD kaç seviyeden oluşur?\nA) 3 B) 4 C) 5 D) 6', 'Cevap:\\W*C'], ['Kumar oynamanın disiplin cezası nedir?', 'BULUNAMADI|hizmet|aylık'],
  ['12- Rütbe veya kıdem büyüklüğünü gösteren tabir hangisidir?\nA) Amir\nB) Üst\nC) Maiyet\nD) Kıta', 'Cevap:\\W*B'],
  ['3) Subay ve astsubayların barışta yıllık planlı izin hakkı kaç gündür?\nA) 15\nB) 20\nC) 30\nD) 45', 'Cevap:\\W*C'],
  ['Koruyucu maske kaç saniyede takılır?\nA) 5\nB) 9\nC) 15\nD) 30', 'Cevap:\\W*C'],
  ['Geceleyin yön tayini nasıl yapılır?', 'yıldız'], ['Turnike nasıl uygulanır?', 'turnike'], ['Nöbetçi kime denir?', 'nöbet'], ['155 mm obüsün namlu ömrü kaç atımdır?', 'BULUNAMADI'],
];
console.log(JSON.stringify(S.map(([soru, bekle]) => { const p = pasajlar(A, soru); return { soru, bekle, yonerge: yonerge(soru), istem: istem(soru, p), kaynak: p.map(x => `${x.kitap.id} s.${x.yer.si + 1}`), pasaj: p.map(x => ({ no: x.no, metin: x.metin })) }; }), null, 1));
