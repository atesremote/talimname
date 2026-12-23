// Seçenek: kaynak sayısı, kelime, sıra (ters|duz)
// Yapay zekâ denemesi için gerçek istemler: node araclar/zeka_istemleri.mjs > istemler.json
import fs from 'fs'; import { Arama } from '../src/arama.js'; import { yonerge, pasajlar, istem, bilinmeyenAd } from '../src/zeka.js';
const oku = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), A = await Arama.olustur(oku('../web/kitaplik/kitaplik.json'), () => {});
const [adet = 11, kelime = 140, sira = 'ters'] = process.argv.slice(2);
console.log(JSON.stringify(oku('sorular.json').map(([soru, bekle]) => { const p = pasajlar(A, soru, { adet: +adet, kelime: +kelime });
  return { soru, bekle, ek: bilinmeyenAd(A, soru), yonerge: yonerge(soru), istem: istem(soru, p, sira === 'ters'), kaynak: p.map(x => `${x.kitap.id} s.${x.yer.si + 1}`), pasaj: p.map(x => ({ no: x.no, metin: x.metin })) }; }), null, 1));
