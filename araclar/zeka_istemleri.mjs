// Yapay zekâ denemesinin iki aşaması. 1: node zeka_istemleri.mjs ara > a.json   2: node zeka_istemleri.mjs coz a.json.cevap > c.json
import fs from 'fs'; import { Arama } from '../src/arama.js'; import { ARAMA_YONERGE, ifadeler, yonerge, pasajlar, istem, soruAyir } from '../src/zeka.js';
const oku = f => JSON.parse(fs.readFileSync(f)), S = oku(new URL('sorular.json', import.meta.url)), [, , is, dosya] = process.argv;
if (is === 'ara') console.log(JSON.stringify(S.map(([soru]) => ({ soru, yonerge: ARAMA_YONERGE, istem: soru }))));
else {
  const A = await Arama.olustur(oku(new URL('../web/kitaplik/kitaplik.json', import.meta.url)), () => {}), c = dosya ? oku(dosya) : [];
  console.log(JSON.stringify(S.map(([soru, bekle], i) => { const ek = c[i] ? ifadeler(c[i].cevap) : [], p = pasajlar(A, soru, ek, { adet: 7, kelime: 230 });
    return { soru, bekle, ek, sik: !!soruAyir(soru).sik, yonerge: yonerge(soru), istem: istem(soru, p), kaynak: p.map(x => `${x.kitap.id} s.${x.yer.si + 1}`), pasaj: p.map(x => ({ no: x.no, metin: x.metin })) }; }), null, 1));
}
