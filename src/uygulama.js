import { Arama } from './arama.js';
import { kapak } from './kapak.js';
import { Okuyucu } from './okuyucu.js';
import { sesHazirla, titre } from './ses.js';
import * as H from './hesap.js';
import { yonerge, ARAMA_YONERGE, ifadeler, soruAyir, pasajlar, istem, denetle, sadelestir, eskiyebilir } from './zeka.js';

const $ = s => document.querySelector(s), el = (t, c, m) => { const e = document.createElement(t); if (c) e.className = c; if (m != null) e.textContent = m; return e; };
const kok = document.documentElement;
let arama, okur, acikKitap = null, girdi = $('#ara');
const goster = ad => { document.body.dataset.ekran = ad; };

// ---- açılış ----
async function basla() {
  await H.ayarYukle();
  const yazi = Promise.all(['800 40px "Sofia Sans Extra Condensed"', '700 40px "Sofia Sans Extra Condensed"', '400 16px "Sofia Sans"', '600 16px "Sofia Sans"'].map(f => document.fonts.load(f, 'ağşıİ'))).catch(() => {});
  const kitap = Promise.all([fetch('kitaplik/kitaplik.json').then(r => r.json()), yazi]).then(async ([l]) => { arama = await Arama.olustur(l); });
  const bek = new Promise(r => setTimeout(r, 900));
  const gecerli = H.oturum() ? Promise.race([H.oturumGecerli(), new Promise(r => setTimeout(() => r('gec'), 3500))]) : Promise.resolve(false);
  const [, , , g] = await Promise.all([yazi, kitap, bek, gecerli]);
  okur = new Okuyucu($('#tuval'), { sayfa: sayfaDegisti, dokun: panelDegis });
  sesHazirla();
  if (g === 'gec') H.oturumGecerli().then(ok => { if (!ok) girisEkrani('Oturumun kapandı. Yeniden giriş yap.'); });
  g ? anaEkran() : girisEkrani();
  guncelleBak();
}

// ---- giriş ----
const MESAJ = { yanlis: 'Kullanıcı adı ya da şifre yanlış.', ag: 'GitHub’a ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.',
  gistyok: 'Kullanıcı listesi bulunamadı. Gist’te kullanicilar.txt dosyasını oluşturman gerekiyor.' };
async function girisEkrani(not) { if (acikKitap) await kitapKapat(); $('#hata').textContent = not || ''; $('#sifre').value = ''; goster('giris'); }
$('#giris').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#girisDugme'), ad = $('#kullanici').value, s = $('#sifre').value;
  if (!ad.trim() || !s) { $('#hata').textContent = 'Kullanıcı adını ve şifreni yaz.'; return; }
  d.disabled = true; d.textContent = 'Kontrol ediliyor'; $('#hata').textContent = '';
  try { await H.girisYap(ad, s); document.activeElement?.blur(); titre(15); anaEkran(); }
  catch (h) { $('#hata').textContent = MESAJ[h.message] || MESAJ.ag; titre(40); $('#giris').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], 320); }
  d.disabled = false; d.textContent = 'Giriş yap';
});
$('#goz').addEventListener('click', () => { const s = $('#sifre'), a = s.type === 'password'; s.type = a ? 'text' : 'password'; $('#goz').textContent = a ? 'Gizle' : 'Göster'; });

// ---- arama ----
function anaEkran() { goster('ana'); girdi.value = ''; listele(); zekaBasla(); }
let zaman;
girdi.addEventListener('input', () => { clearTimeout(zaman); tamSoru = ''; zaman = setTimeout(listele, 120); });
$('#araForm').addEventListener('submit', e => { e.preventDefault(); girdi.blur(); clearTimeout(zaman); listele(); if (zeka.durum === 'hazir' && soruMu(girdi.value)) cevapla(tamSoru || girdi.value); });
$('#temizle').addEventListener('click', () => { girdi.value = ''; tamSoru = ''; listele(); girdi.focus(); });

function komut(q) {
  const k = q.toLocaleLowerCase('tr').trim();
  if (k === 'çıkış' || k === 'çıkış yap') return ['Oturumu kapat', () => { H.cikis(); girdi.blur(); girisEkrani(); }];
  if (k === 'sürüm' || k === 'güncelleme') return [`Sürüm ${H.SURUM}. Güncellemeleri denetle`, async e => { e.textContent = 'Denetleniyor'; e.textContent = (await guncelleBak()) ? 'Yeni sürüm bulundu' : 'Yeni sürüm bulunamadı'; }];
}
function listele() {
  const q = girdi.value, kap = $('#sonuc'); document.body.classList.toggle('dolu', !!q.trim()); $('#temizle').hidden = !q; cevapKapat();
  if (!q.trim()) { kap.replaceChildren(); $('#duzeltme').textContent = ''; return; }
  const km = komut(q);
  if (km) { const d = el('button', 'komut', km[0]); d.onclick = () => km[1](d); $('#duzeltme').textContent = ''; kap.replaceChildren(d); return; }
  if (zeka.durum === 'hazir' && soruMu(q)) { const d = el('button', 'altin', 'Yapay zekâ cevaplasın'); d.id = 'sorBtn'; d.onclick = () => { girdi.blur(); cevapla(tamSoru || q); }; $('#cevap').replaceChildren(d); $('#cevap').hidden = false; }
  const { sonuc, duzeltme } = arama.ara(q);
  $('#duzeltme').textContent = duzeltme ? `“${duzeltme.join(' ')}” için sonuçlar gösteriliyor` : '';
  const eski = new Map([...kap.children].filter(x => x.dataset.id).map(x => [x.dataset.id, x])), once = new Map([...eski].map(([i, e]) => [i, e.getBoundingClientRect().top]));
  const yeni = sonuc.map((r, i) => satir(r, q, eski.get(r.kitap.id), i));
  if (!yeni.length) { const b = el('p', 'yok', 'Buna benzeyen bir talimname ya da cümle bulunamadı. Daha kısa yaz ya da başka bir kelime dene.'); kap.replaceChildren(b); return; }
  kap.replaceChildren(...yeni);
  yeni.forEach((e, i) => { const y = once.get(e.dataset.id);
    if (y === undefined) e.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    else { const f = y - e.getBoundingClientRect().top; if (Math.abs(f) > 1) e.animate([{ transform: `translateY(${f}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); } });
}
function alinti(y, sinif) {
  const s = el('span', sinif), oy = []; if (!y.bastan) s.append('… '); // art arda gelen işaretli kelimeler tek parça
  for (const [w, m] of y.alinti) { const o = oy[oy.length - 1]; if (o && o[1] === m) o[0] += ' ' + w; else oy.push([w, m]); }
  for (const [w, m] of oy) s.append(m ? el('mark', '', w) : w, ' ');
  if (!y.sona) s.append('…'); return s;
}
function satir(r, q, e, i) {
  const k = r.kitap, y = r.yerler[0], icerik = !r.ad && y;
  if (!e) {
    e = el('div', 'kitap'); e.dataset.id = k.id; const ac = el('button', 'ac'), c = el('canvas', 'kapak'), t = kapak(k); c.width = t.width >> 1; c.height = t.height >> 1;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, c.width, c.height); ac.append(c, el('span', 'bilgi')); e.append(ac, el('div', 'gecisler'));
  }
  e.classList.toggle('ilk', i === 0);
  const b = e.querySelector('.bilgi'); b.replaceChildren(el('span', 'ad', k.ad));
  if (icerik) b.append(alinti(y, 'alinti'), el('span', 'yer', `Sayfa ${y.si + 1}` + (r.yerler.length > 1 ? `, toplam ${r.yerler.length} sayfada geçiyor` : '')));
  else b.append(el('span', 'yer', `${k.kod}, ${k.sayfa} sayfa`));
  e.querySelector('.ac').onclick = () => kitapAc(r, e, q, icerik ? y : null);
  // En iyi sonuçta, cümlenin geçtiği diğer yerler de tek dokunuşla açılır
  const diger = i === 0 ? r.yerler.slice(icerik ? 1 : 0, icerik ? 4 : 3) : [];
  e.querySelector('.gecisler').replaceChildren(...diger.map(z => { const d = el('button', 'gecis'); d.append(el('span', 'no', `s. ${z.si + 1}`), alinti(z, 'kisa')); d.onclick = () => kitapAc(r, e, q, z); return d; }));
  return e;
}

// ---- yapay zekâ ----
const Y = window.Yerel?.zekaDurum ? window.Yerel : null, gb = b => (b / 1e9).toLocaleString('tr', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' GB';
let zeka = { durum: 'yok' }, zekaZaman, tamSoru = '', soruNo = 0, cevap = null, hizOlcum = null;
const soruMu = q => q.trim().split(/\s+/).length > 1 && !komut(q);
function zekaBasla() { if (!Y) return; $('#kamera').hidden = false; $('#zekaAlt').hidden = false; window.zekaDurum(); if (Y.fotoBekliyor()) kirpAc(); }
window.zekaDurum = () => {
  if (!Y) return; clearTimeout(zekaZaman); const once = zeka.durum; zeka = JSON.parse(Y.zekaDurum());
  const a = $('#zekaAlt'), t = $('#zekaYazi'), d = zeka.durum, y = d === 'dogrulama' ? zeka.yuzde : zeka.inen ? zeka.inen / zeka.toplam * 100 : 0; let kalan = '';
  if (d === 'iniyor') {
    const s = performance.now(); if (!hizOlcum || zeka.inen < hizOlcum.b) hizOlcum = { t: s, b: zeka.inen };
    const sn = (s - hizOlcum.t) / 1000; if (sn > 4 && zeka.inen > hizOlcum.b) { const k = (zeka.toplam - zeka.inen) / ((zeka.inen - hizOlcum.b) / sn); kalan = k < 90 ? 'bir dakikadan az kaldı' : `yaklaşık ${Math.round(k / 60)} dakika kaldı`; }
  } else hizOlcum = null;
  a.style.setProperty('--i', (d === 'hazir' || d === 'yok' ? 0 : y) + '%'); a.classList.toggle('sakin', d === 'hazir');
  t.textContent = d === 'hazir' ? 'Yapay zekâ hazır' : d === 'iniyor' ? `İndiriliyor %${Math.floor(y)}, ${gb(zeka.inen)} / ${gb(zeka.toplam)}` : d === 'bekliyor' ? (zeka.wifi ? 'Wi-Fi bekleniyor' : 'Bağlantı bekleniyor') + `, %${Math.floor(y)}` : d === 'dogrulama' ? `Dosya denetleniyor %${Math.floor(y)}` : zeka.hata ? 'Yapay zekâ indirilemedi' : `Yapay zekâyı indir (${gb(zeka.toplam)})`;
  const b = $('#zekaBilgi'), is = $('#zekaIs'); is.disabled = false; is.hidden = false;
  if (d === 'hazir') { b.textContent = `Sorularını bu telefonda, internetsiz cevaplıyor. Yalnızca kitaplardaki bilgiyi kullanır ve kaynağını gösterir.\n${gb(zeka.toplam)} yer kaplıyor.`; is.textContent = 'Yapay zekâyı sil'; is.onclick = () => { if (is.dataset.emin) { delete is.dataset.emin; Y.zekaSil(); pencere(false); } else { is.dataset.emin = 1; is.textContent = 'Silmek için bir daha dokun'; } }; }
  else if (d === 'dogrulama') { b.textContent = 'İndirme bitti. Dosyanın eksiksiz olduğu denetleniyor.'; is.hidden = true; }
  else if (d === 'yok') {
    const yer = zeka.bos < zeka.toplam + 5e8;
    b.textContent = (zeka.hata ? zeka.hata + '\n' : '') + (!zeka.uygun ? 'Bu telefonun belleği yapay zekâ için yeterli değil. En az 6 GB RAM gerekiyor. Arama ve kamera yine çalışır.'
      : yer ? `İndirmek için ${gb(zeka.toplam + 5e8)} boş yer gerekiyor. Telefonda ${gb(zeka.bos)} var.`
      : `Sorularını kitaplardan bulup cevaplayan Gemma 4 modeli telefona iner. İndirdikten sonra internet gerekmez.\nBoyut ${gb(zeka.toplam)}, boş yerin ${gb(zeka.bos)}.${zeka.mobil ? '\nŞu an mobil veri ya da kotalı bir ağ kullanıyorsun.' : ''}`);
    is.textContent = zeka.mobil ? 'Mobil veriyle indir' : 'İndir'; is.disabled = !zeka.uygun || yer; is.onclick = () => { Y.zekaIndir(!!zeka.mobil); pencere(false); setTimeout(window.zekaDurum, 200); };
  } else { b.textContent = `${gb(zeka.inen || 0)} / ${gb(zeka.toplam)} indi${kalan ? ', ' + kalan : ''}.\nUygulamayı kapatsan da indirme sürer. Bağlantı koparsa kaldığı yerden devam eder.`; is.textContent = 'İndirmeyi iptal et'; is.onclick = () => { Y.zekaIptal(); pencere(false); window.zekaDurum(); }; }
  if (d !== 'hazir' && d !== 'yok') zekaZaman = setTimeout(window.zekaDurum, 1000);
  if (d === 'hazir' && once !== 'hazir' && once !== 'yok') { titre(30); if (girdi.value.trim()) listele(); }
};
const pencere = ac => { delete $('#zekaIs').dataset.emin; $('#zekaPencere').classList.toggle('acik', ac); };
$('#zekaAlt').addEventListener('click', () => { window.zekaDurum(); pencere(true); });
$('#zekaKapat').addEventListener('click', () => pencere(false));

function cevapKapat() { if (cevap && !cevap.bitti) Y?.zekaDurdur(); cevap = null; $('#cevap').hidden = true; $('#cevap').replaceChildren(); }
function cevapla(soru) {
  if (cevap && !cevap.bitti && cevap.soru === soru) return; cevapKapat();
  const kart = el('div', 'cevapKart'), yazi = el('div', 'yazi bekle', 'Soru inceleniyor'); kart.append(yazi); $('#cevap').replaceChildren(kart); $('#cevap').hidden = false; $('#ana').scrollTo({ top: 0, behavior: 'smooth' });
  cevap = { no: ++soruNo, soru, p: [], metin: '', kart, yazi, asama: 1 };
  Y.zekaSor(cevap.no, ARAMA_YONERGE, soru.trim().slice(0, 1200));
}
function kitaplariOku(c) { // 2. aşama: bulunan sayfaları oku ve çöz
  const bol = zeka.ram > 11000; c.p = pasajlar(arama, c.soru, ifadeler(c.metin), bol ? { adet: 7, kelime: 230 } : { adet: 4, kelime: 165 }); c.metin = ''; c.asama = 2;
  if (!c.p.length) { c.bitti = true; c.yazi.classList.remove('bekle'); c.yazi.textContent = 'Kitaplarda bu konuyu bulamadım. Soruyu başka kelimelerle dene.'; return; }
  const ad = [...new Set(c.p.map(x => x.kitap.ad))]; c.yazi.textContent = `${c.p.length} sayfa okunuyor: ${ad.slice(0, 3).join(', ')}${ad.length > 3 ? ' ve diğerleri' : ''}`;
  c.no = ++soruNo; Y.zekaSor(c.no, yonerge(c.soru), istem(c.soru, c.p));
}
function cevapYaz(c, metin) { // [1] atıflarını kaynağa giden düğmeye çevir
  c.yazi.classList.remove('bekle'); const parca = metin.replace(/\*\*/g, '').split(/(\[\s*\d+(?:\s*,\s*\d+)*\s*\])/);
  c.yazi.replaceChildren(...parca.map((x, i) => { if (i % 2 === 0) return document.createTextNode(x); const n = +x.match(/\d+/)[0], k = c.p.find(z => z.no === n); if (!k) return document.createTextNode(''); const b = el('button', 'atif', '' + n); b.setAttribute('aria-label', `Kaynak ${n}`); b.onclick = () => c.kart.querySelector(`[data-no="${n}"]`)?.click(); return b; }));
}
window.zekaParca = (no, m) => { if (cevap?.no !== no) return; cevap.metin += m; if (cevap.asama === 2 && !'BULUNAMADI'.startsWith(cevap.metin.trim().slice(0, 10))) cevapYaz(cevap, cevap.metin); };
window.zekaBitti = (no, hata) => {
  const c = cevap; if (c?.no !== no) return; if (c.asama === 1 && !hata) { kitaplariOku(c); return; } c.bitti = true;
  if (hata && !c.metin) { c.yazi.classList.remove('bekle'); c.yazi.textContent = hata; return; }
  const d = denetle(c.metin, c.soru, c.p);
  if (d.bulunamadi) { c.yazi.classList.remove('bekle'); c.yazi.textContent = 'Kitaplarda bu sorunun net cevabını bulamadım. Şu sayfalar ilgili olabilir:'; }
  else { cevapYaz(c, sadelestir(c.metin, c.soru)); if (eskiyebilir(c.soru, c.metin)) c.kart.append(el('p', 'uyari', 'Kitaplardaki tutarlar ve süreler eski olabilir. Güncel hükmü ayrıca kontrol et.')); if (hata) c.kart.append(el('p', 'uyari', hata)); if (d.supheli.length) c.kart.append(el('p', 'uyari', `Cevaptaki ${d.supheli.join(', ')} sayısı kaynak metinde geçmiyor. Aşağıdaki sayfadan kontrol et.`)); }
  const k = el('div', 'kaynaklar'), goster = d.atif.length ? c.p.filter(x => d.atif.includes(x.no)) : c.p.slice(0, 3);
  for (const x of goster) {
    const s = el('button', 'kaynakS'), cv = el('canvas', 'kapak'), t = kapak(x.kitap); s.dataset.no = x.no; cv.width = t.width >> 2; cv.height = t.height >> 2; cv.getContext('2d').drawImage(t, 0, 0, cv.width, cv.height);
    s.append(el('b', '', '' + x.no), cv, (() => { const t = el('span', '', `${x.kitap.ad}, sayfa ${x.yer.si + 1}`); t.append(el('small', '', x.kitap.kod)); return t; })()); s.onclick = () => kitapAc({ kitap: x.kitap, yerler: c.p.filter(z => z.kitap === x.kitap).map(z => z.yer) }, s, c.soru, x.yer); k.append(s);
  }
  c.kart.append(k); if (!d.bulunamadi) c.kart.append(el('p', 'dipnot', 'Yapay zekâ yanılabilir. Karar vermeden önce kaynak sayfayı oku.'));
};

// ---- kamera: çek, çerçevele, oku, düzelt, sor ----
$('#kamera').addEventListener('click', () => { girdi.blur(); Y.fotoCek(); });
let kutu = [.05, .05, .95, .95], alan;
const kutuCiz = () => { const k = $('#kutu').style; k.left = alan.x + kutu[0] * alan.w + 'px'; k.top = alan.y + kutu[1] * alan.h + 'px'; k.width = (kutu[2] - kutu[0]) * alan.w + 'px'; k.height = (kutu[3] - kutu[1]) * alan.h + 'px'; };
const adim = m => { $('#kirpAdim').hidden = m; $('#metinAdim').hidden = !m; $('#kirpHata').textContent = ''; };
function kirpAc() {
  $('#kirpEkran').hidden = false; adim(false); $('#kirpOku').disabled = false; const f = $('#kirpFoto');
  f.onload = () => { const K = $('#kirpAlan').getBoundingClientRect(), o = Math.min(K.width / f.naturalWidth, K.height / f.naturalHeight), w = f.naturalWidth * o, h = f.naturalHeight * o; alan = { x: (K.width - w) / 2, y: (K.height - h) / 2, w, h }; kutu = [.05, .05, .95, .95]; kutuCiz(); };
  f.src = 'foto.jpg?' + Date.now();
}
window.fotoGeldi = () => { if (document.body.dataset.ekran === 'ana' && Y.fotoBekliyor()) kirpAc(); };
window.fotoHata = m => { $('#kirpEkran').hidden = false; $('#kirpHata').textContent = m; $('#kirpOku').disabled = false; };
{ let tut; const K = $('#kutu');
  K.addEventListener('pointerdown', e => { K.setPointerCapture(e.pointerId); tut = { k: e.target.dataset.k || 'hepsi', x: e.clientX, y: e.clientY, b: [...kutu] }; });
  K.addEventListener('pointermove', e => { if (!tut) return; const dx = (e.clientX - tut.x) / alan.w, dy = (e.clientY - tut.y) / alan.h, b = tut.b, s = (v, a, z) => Math.max(a, Math.min(z, v)), en = .08;
    if (tut.k === 'hepsi') { const x = s(dx, -b[0], 1 - b[2]), y = s(dy, -b[1], 1 - b[3]); kutu = [b[0] + x, b[1] + y, b[2] + x, b[3] + y]; }
    else { if (tut.k.includes('sol')) kutu[0] = s(b[0] + dx, 0, kutu[2] - en); else kutu[2] = s(b[2] + dx, kutu[0] + en, 1); if (tut.k.includes('ust')) kutu[1] = s(b[1] + dy, 0, kutu[3] - en); else kutu[3] = s(b[3] + dy, kutu[1] + en, 1); }
    kutuCiz(); });
  for (const o of ['pointerup', 'pointercancel']) K.addEventListener(o, () => { tut = null; }); }
const kirpKapat = () => { $('#kirpEkran').hidden = true; };
$('#kirpVazgec').addEventListener('click', kirpKapat); $('#kirpYeni').addEventListener('click', () => Y.fotoCek());
$('#kirpOku').addEventListener('click', () => { $('#kirpOku').disabled = true; $('#kirpHata').textContent = ''; Y.fotoOku(...kutu); });
window.fotoMetin = m => { $('#kirpOku').disabled = false; if (m.replace(/\s/g, '').length < 4) { window.fotoHata('Çerçevede yazı bulunamadı. Daha yakından ve aydınlıkta çek.'); return; } adim(true); $('#fotoYazi').value = m; $('#metinTamam').textContent = zeka.durum === 'hazir' ? 'Cevapla' : 'Kitaplarda ara'; };
$('#metinGeri').addEventListener('click', () => adim(false));
$('#metinTamam').addEventListener('click', () => { const m = $('#fotoYazi').value.trim(); if (!m) return; kirpKapat(); girdi.value = soruAyir(m).kok; tamSoru = m; clearTimeout(zaman); listele(); if (zeka.durum === 'hazir') cevapla(m); });

// ---- kitap ----
let kaynak, gezi = null;
async function kitapAc(r, e, q, yer) {
  if (acikKitap || okur.mesgul) return; if (cevap && !cevap.bitti) cevapKapat(); const c = e.querySelector('.kapak'), rect = c.getBoundingClientRect(); girdi.blur();
  acikKitap = r.kitap; kaynak = c; const icerik = !!yer;
  gezi = icerik ? { q: q.trim(), liste: [...r.yerler].sort((a, b) => a.si - b.si), i: 0 } : null;
  if (gezi) gezi.i = gezi.liste.indexOf(yer);
  document.body.classList.add('okuyor'); $('#okurAd').textContent = r.kitap.ad;
  $('#kaydir').max = r.kitap.sayfa; $('#kaydir').disabled = r.kitap.sayfa < 2; $('#gezi').hidden = !gezi; geziYaz();
  $('#tuval').hidden = false; c.style.visibility = 'hidden'; okur.k = r.kitap;
  if (gezi) okur.isaretle(gezi.liste);
  await okur.ac(r.kitap, gezi ? gezi.liste[gezi.i].si : 0, rect);
  document.body.classList.add('panel'); clearTimeout(panelZaman); panelZaman = setTimeout(() => document.body.classList.remove('panel'), 2600);
}
async function kitapKapat() {
  if (!acikKitap || okur.mesgul) return; document.body.classList.remove('panel', 'okuyor');
  await okur.kapat(kaynak.isConnected ? kaynak.getBoundingClientRect() : { left: innerWidth / 2 - 45, top: innerHeight, width: 90, height: 127 });
  kaynak.style.visibility = ''; $('#tuval').hidden = true; acikKitap = null; gezi = null;
}
let panelZaman;
function panelDegis() { clearTimeout(panelZaman); document.body.classList.toggle('panel'); }
function sayfaDegisti(s) { $('#kaydir').value = s + 1; sayfaYaz(s + 1); if (gezi) { const i = gezi.liste.findIndex(y => y.si === s); if (i >= 0) gezi.i = i; geziYaz(); } }
const sayfaYaz = n => { $('#sayfaNo').textContent = `${n} / ${acikKitap?.sayfa || 1}`; const m = acikKitap?.sayfa || 1; $('#kaydir').style.setProperty('--o', m > 1 ? (n - 1) / (m - 1) : 1); };
$('#kaydir').addEventListener('input', e => { clearTimeout(panelZaman); sayfaYaz(+e.target.value); });
$('#kaydir').addEventListener('change', e => okur.git(e.target.value - 1));
$('#geri').addEventListener('click', kitapKapat);
function geziYaz() { if (!gezi) return; $('#geziYazi').textContent = `${gezi.i + 1} / ${gezi.liste.length} eşleşme`; $('#onceki').disabled = gezi.i <= 0; $('#sonraki').disabled = gezi.i >= gezi.liste.length - 1; }
const gez = y => { clearTimeout(panelZaman); if (!gezi || okur.mesgul) return; const i = gezi.i + y; if (!gezi.liste[i]) return; gezi.i = i; geziYaz(); okur.git(gezi.liste[i].si); };
$('#onceki').addEventListener('click', () => gez(-1)); $('#sonraki').addEventListener('click', () => gez(1));
addEventListener('keydown', e => { if (!acikKitap) return; if (e.key === 'ArrowRight') okur.cevir(1); if (e.key === 'ArrowLeft') okur.cevir(-1); if (e.key === 'Escape') kitapKapat(); });

// ---- güncelleme ----
let bekleyen, sonBakis = 0;
document.addEventListener('visibilitychange', () => { if (!document.hidden && !bekleyen && Date.now() - sonBakis > 36e5) guncelleBak(); }); // uygulama açık bırakılsa da saatte bir
async function guncelleBak() {
  sonBakis = Date.now();
  const g = await H.guncellemeVar(); if (!g) return false; bekleyen = g;
  $('#gSurum').textContent = `Güncelleme gerekiyor`; $('#gNot').textContent = `Devam etmek için ${g.surum} sürümünü kur.\n\n${g.not}`.trim(); $('#gDugme').textContent = `Güncelle (${(g.boyut / 1048576).toFixed(0)} MB)`; $('#gDugme').disabled = false;
  $('#guncelleme').classList.add('acik'); document.body.classList.add('zorunlu'); document.activeElement?.blur(); if (cevap && !cevap.bitti) cevapKapat(); return true;
}
$('#gDugme').addEventListener('click', () => { if (!window.Yerel) { location.href = bekleyen.url; return; } $('#gDugme').disabled = true; $('#gDugme').textContent = 'İndiriliyor'; window.Yerel.guncelle(bekleyen.url); });
// Android tarafının çağırdığı işlevler
window.indirme = y => { $('#gDugme').textContent = `İndiriliyor %${y}`; $('#gDugme').style.setProperty('--i', y + '%'); };
window.indirmeBitti = h => { $('#gDugme').disabled = false; $('#gDugme').style.setProperty('--i', '0%'); $('#gDugme').textContent = h ? 'Yeniden dene' : 'Kur'; if (h) $('#gNot').textContent = h; };
window.kenar = (u, a) => { document.body.classList.toggle('klavye', a > 140); kok.style.setProperty('--ust', u + 'px'); kok.style.setProperty('--alt', a + 'px'); };
window.geriBas = () => { if (!$('#kirpEkran').hidden) { if (!$('#metinAdim').hidden) adim(false); else kirpKapat(); return true; } if ($('#zekaPencere').classList.contains('acik')) { pencere(false); return true; } if (document.body.classList.contains('zorunlu')) return false; if (acikKitap) { kitapKapat(); return true; } if (document.body.dataset.ekran === 'ana' && girdi.value) { girdi.value = ''; girdi.blur(); listele(); return true; } return false; };
window.__uyg = { anaEkran, cevapla, kirpAc, get cevap() { return cevap; }, get zeka() { return zeka; }, get okur() { return okur; }, kitapAc, get arama() { return arama; } };
basla();
