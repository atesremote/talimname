// Cihaz üstünde çalışan akıllı arama. İnternet gerekmez.
// Katmanlar: Türkçe harf eşitleme → ek ayıklama → eş anlam → yazım hatası toleransı →
// sayfa puanı (BM25) → cümle penceresi (kelimeler yan yana mı, sırası doğru mu) → tanım sorusu sezgisi.

const KATLA = { 'ı': 'i', 'ş': 's', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'ê': 'e', 'ô': 'o' };
export const kucult = s => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/i\u0307/g, 'i');
export const katla = s => kucult(s.normalize('NFC')).replace(/[ışçğöüâîûêô]/g, c => KATLA[c]);
export const parcala = s => (katla(s).replace(/(\d)[.,](?=\d)/g, '$1_').match(/[a-z0-9_]+/g) || []).map(t => t.replace(/_/g, '.'));

// Ekler harf eşitlemesinden sonraki hâlleriyle, uzundan kısaya
const EKLER = ('larimizi lerimizi larimi lerimi larim lerim imizi umuzu imiz umuz imdan umdan imda umda imin umun imi umu ima uma abilir ebilir abilirim ebilirim digini dugunu diginde dugunda diklerinde digi dugu tigi tugu ince inca unca erek arak erken arken ecegi acagi ildi ilir ulur ulmali ilmeli iliyor irsa irse arsa erse masi mesi mamak memek madan meden lerinden larindan lerinde larinda lerinin larinin lerine larina lerini larini sindan sinden sinda sinde ' +
  'nindan ninden mektedir maktadir mesine masina mesini masini leri lari lerin larin lere lara lerde larda lerden lardan ' +
  'nin nun dan den tan ten nda nde sina sine sini sunu ndan nden yla yle ler lar dir dur tir tur lik luk mis mus ' +
  'mak mek ecek acak iyor yor in un da de ta te na ne ni nu si su yi yu ya ye im um lim sam sem li lu ci cu la le ma me ir ar er ur ' +
  'di du i u a e dim dum tim tum').split(' ').sort((a, b) => b.length - a.length);
// Sonu ek gibi görünen ama kökün parçası olan sözcükler
const KOKLER = ('mayin komutan kumandan radyasyon kadin basin dusman zaman duman orman vatan meydan astsubay subay asker barut fisek roket hedef ' +
  'emniyet memur kumar silah nobet kamuflaj harekat taarruz savunma malzeme teskere muhabere telsiz karargah garnizon pusula harita rutbe ' +
  'ameliyat diyabet turnike maske doktor tabip hastane yarali disiplin mahkeme tazminat emekli lojman tabur alay tugay batarya kisla karakol ' +
  'gorev izin firar isyan hapis ceza yemin bayrak sancak selam sikayet namlu tapa sarjor dipcik mermi kovan kapsul funye').split(' ').sort((a, b) => b.length - a.length);
const govdeOnbellek = new Map();
export function govde(t) {
  if (/\d/.test(t) || t.length < 4) return t;
  let g = govdeOnbellek.get(t);
  if (g) return g;
  g = KOKLER.find(k => t.startsWith(k) && (t.length === k.length || k.length > 4 || EKLER.includes(t.slice(k.length))));
  if (g) { govdeOnbellek.set(t, g); return g; }
  g = t;
  for (let tur = 0; tur < 3; tur++) {
    const ek = EKLER.find(e => g.length - e.length >= (e.length === 1 || /^([iaeu]r|[dt][iu]r|[iu]m)$/.test(e) ? 4 : 3) && g.endsWith(e) && /[aeiou]/.test(g.slice(0, -e.length)));
    if (!ek) break;
    g = g.slice(0, -ek.length);
  }
  g = g.replace(/b$/, 'p').replace(/d$/, 't').replace(/(..)g$/, '$1k'); // yumuşama: kitab→kitap
  govdeOnbellek.set(t, g);
  return g;
}

const ESANLAM = [
  'komutan amir ust mafevk', 'er erbas nefer', 'izin mezuniyet', 'mermi danesi gulle mühimmat cephane', 'barut hartuc',
  'aydinlatma isik', 'sis duman', 'menzil mesafe uzaklik', 'top obus', 'selam selamlama', 'ceza yaptirim disiplin',
  'pusula yon', 'kiyafet uniforma elbise', 'silah tufek', 'hasta hastalik tabip doktor muayene sihhi', 'yasak memnu',
  'gorev vazife odev', 'emir buyruk', 'itaat riayet', 'sikayet muracaat dilekce', 'siyaset siyasi parti politika',
  'para maas ucret aylik', 'kanun yasa', 'fener lamba', 'agirlik kilo kg', 'zaman sure saniye', 'kapsul funye',
  'renk boya', 'patlama infilak paralanma', 'nobet nobetci karakol', 'kisla garnizon', 'tehlike emniyet guvenlik kaza',
  'baglamak ayarlama tanzim ayar', 'depo depolama muhafaza', 'harp savas muharebe', 'baris hazar', 'sefer seferberlik',
  'lokal kulup orduevi gazino', 'sigara icki alkol', 'cocuk aile es', 'ozellik vasif nitelik', 'parca unsur kisim bilesen',
  'canta malzeme', 'delik oyuk', 'kizil kirmizi', 'sakat malul engelli gazi', 'gazeteci basin', 'eposta internet',
].map(g => g.split(' ').map(katla).map(govde));
const esMap = new Map();
for (const g of ESANLAM) for (const k of g) { const s = esMap.get(k) || new Set(); g.forEach(x => x !== k && s.add(x)); esMap.set(k, s); }

// Günlük dil → belgelerdeki resmî karşılık (tek yönlü)
const KAVRAM = new Map();
for (const satir of `
kacmak kacan kacar kacarsa kacarsam kaciyor kactim kacti: firar kacak izinsiz uzaklasan
firar firari kacak: firar kacmak izinsiz kacak uzaklasan
dovmek doven dovdu dovus dovuldu dayak vurmak vurdu vuran tokat yumruk kavga: muessir fiil fiilen taarruz darp dovusmek siddet
kufur kufretmek sovmek soven hakaret: hakaret tahkir sovme hurmetsizlik
hirsizlik calmak calan caldi calinti: hirsizlik calmak zimmet
rusvet: irtikap menfaat rusvet
uyumak uyuyan uyursa uyudu uyuyakalmak: uyumak uyuyan
icki sarhos alkol alkollu bira raki icmek: sarhosluk alkollu icki alkol
esrar uyusturucu hap: uyusturucu esrar
telefon cep akilli: telefon cihaz haberlesme
instagram facebook twitter whatsapp sosyal medya: internet sosyal medya basin paylasim
isyan ayaklanma: isyan fesat
dinlememek dinlemezse dinlemeyen uymamak uymayan yapmayan reddetmek karsi: itaatsizlik emre riayetsizlik uymamak itaatsizlikte
tayin atanma atanmak sark dogu gorevyeri: atama garnizon atanma
terfi terfim yukselme rutbe kidem: terfi yukselme rutbe nasip
emekli emeklilik: emekli emeklilik ayrilma
istifa ayrilmak ayrilirim: istifa ayrilma
kovulmak kovulur atilmak ihrac atilir cikarma: ayirma cikarma ihrac
maas para ucret zam tazminat: aylik maas odenek tazminat gosterge
ev lojman kira: lojman konut
tatil: izin senelik
rapor raporlu hastayim istirahat: rapor istirahat hastalik hava degisimi
hamile gebe dogum bebek cocuk: dogum analik gebelik
evlenmek evlenince evlilik dugun nikah evlenen evleniyorum: evlenme evlilik evlenen
oldu olum cenaze vefat olunce olen babam annem: olum vefat olumu
baba anne ana kardes dede: ana baba kardes
bosanma bosanmak: bosanma
gec gecikmek gecikirse gecikme kalmak: gec gecikme zamaninda
sakal biyik sac tras: sac sakal biyik tras kilik
elbise giyim uniforma: kiyafet elbise resmi
kanama kan yarali yaralanma: kanama turnike yara tampon
kirik kiriklar: kirik atel tespit
bayilma bayilan: baygin bilinc sok
kalp solunum nefes: suni solunum kalp masaji
yanik yanma: yanik
yilan akrep: isirma sokma zehir
tasima tasimak sedye: tasima sedye
gaz zehirli kimyasal: maske kimyasal ajan
maske maskesi: maske koruyucu
radyasyon atom nukleer bomba: nukleer radyoaktif serpinti
yon yonumu kuzey pusulasiz kaybolmak kayboldum: yon kuzey kutup pusula
yildiz: kutup yildizi
yukseklik yukselti: munhani rakim yukseklik
egim meyil: egim meyil
olcek: olcek
koordinat konum yer: koordinat kareli
saklanmak gizlenmek saklanma: gizleme kamuflaj ortme
siper mevzi cukur: mevzi siper avci
surunmek kosmak ilerlemek: sicrama surunme ilerleme
el-bombasi bomba: bomba bombasi
mayin eyp tuzak: mayin eyp patlayici
parola sifre: parola isaret
kapi nizamiye bekci: nobet nobetci nizamiye
selamlamak selamlama: selam
tufek silahim silah: tufek silah piyade
sokmek temizlemek temizlik bakim: bakim temizlik sokme
nisan nisanlamak: nisan hedef gez arpacik
sikayetci dert haksizlik: sikayet muracaat
sir gizli bilgi-sizdirmak: sir gizli ifsa
siyaset oy parti secim: siyasi siyaset
ticaret calismak ek-is: ticaret kazanc
borc borclanmak: borc borclanma
kumar bahis iddia: kumar
yalan yalanci: yalan
bozmak kirmak hasar zarar: tahrip hasar zarar
kaybetmek kaybeden: kaybetmek ziya
hapis ceza: hapis ceza oda
oda-hapsi: oda hapsi
ogrenci okul kurs: ogrenim kurs okul
yurtdisi yabanci: yurtdisi yabanci
mermi menzili uzak: menzil mesafe azami
seker: diyabet diabet kan
obezite obez sisman kilolu kilo zayif: kitle indeks agirlik beden
gormek gozluk gozum goz miyop kor: gorme goz keskinligi
sagir duymuyor kulak: isitme kulak
psikoloji depresyon ruh: ruh sagligi psikiyatri
yumruk tekme saldirmak saldirdi: fiilen taarruz muessir
habersiz kaybolmak kaybolursa ortadan kacti: izinsiz uzaklasan firar
kopan kopmus kopma parcalanan: uzuv kopmasi turnike kanama
arkadasima arkadasim yaraliya: yarali ilk yardim
haksizlik adaletsizlik: sikayet muracaat
kanunsuz yasadisi suc: suc maksadi kanun emir
bagli emrindeki emrinde yetkisi yetki: maiyet emretmek salahiyet emri
nobetteyken nobette nobetteki: nobet nobetci talimat
uyursam uyuklamak: uyumak uyuyan nobet talimatindaki
kuzey guney dogu bati: kuzey yon tayini pusula
ucak helikopter: hava taarruz ucak
calismiyor bozuldu atesalmaz almazsa sikisti: tutukluk ariza
supheli suphelendigim cisim paket: mayin eyp tespit emniyetli
gecikirsem gecdonmek donmeyen donen: izin tecavuz donmeye mecbur
yas yasi kacyas: yas haddi yasindan
isaret sembol: isaret kademe
radyasyon radyasyondan: radyoaktif serpinti nukleer radyolojik
kanun disi yasa: suc maksadi
boy uzunluk: boylari agirlik
tansiyon tansiyonum: hipertansiyon basinci arteriyel
sicaktan sicak guneste: sicak carpmasi bitkinligi
`.trim().split('\n')) { const [a, b] = satir.split(':'); const h = b.trim().split(/[ -]/).map(x => govde(katla(x))); for (const k of a.trim().split(' ')) { const g = govde(katla(k)); KAVRAM.set(g, new Set([...(KAVRAM.get(g) || []), ...h.filter(x => x !== g)])); } }

// Günlük dildeki söz öbekleri → kanun dilindeki karşılığı
const DEYIM = [
  [/(suc|kanunsuz|kanun disi|yasa disi|hukuka aykiri|yasadisi)\S*( olan| bir)* emir/, 'suç maksadını ihtiva eden emir faili'],
  [/emir verme(k| yetkisi| hakki)/, 'emretmek salahiyetini haiz amir'],
  [/gec (don|kal|kat)|bakaya/, 'izin tecavüzü dönmeye mecbur olduğu'],
  [/obez|cok kilolu|asiri kilo/, 'vücut kitle indeksi boy ağırlık'],
  [/en az (kac )?boy|boy (kac|siniri|sarti)/, 'boy ve ağırlık sınırları boyları cm'],
  [/grev|is birak|toplu/, 'toplu itaatsizlik isyan'],
];
const DOLGU = new Set(('ve ile bir bu su o da de mi mu ne nedir neler nelerdir nasil kim kimdir kime denir kac hangi hangisi hakkinda icin ' +
  'olan olarak gibi veya ya ki en cok daha nerede neden nicin var yok midir mudur acaba bana goster bul anlat acikla ara lutfen kitap kitabi talimname talimnamesi sayfa ise yarar yariyor amaci gorevi ben benim bana biz bizim bir seyi sey olur oluyor olursa ederse edilir edilen eder yapilir yapmali yapmaliyim yapilmali gerekir gerek lazim zaman eger isterse istiyorum istersem hak hakkim hakki sonra once iken ise diye gore kadar her tum butun hem ama fakat ancak sadece etti ettim ettin yaptim yaptin oldum olursam edersem yaparsam ne kadar suresi asagidakilerden asagidaki asagida hangisidir hangileri verilen dogrudur yanlistir dogru yanlis ifade bosluga gelmelidir').split(' '));
const ZAYIF = new Set('gordu gorurse gormek cisim durum kisi biri say sayil kal kalin dur durdur durdurul yap yapil kullan kullanil gor gorunc bul bulun al alin ver veril git gel ol et sor yaz var kal koy'.split(' ')); // tek başına yer göstermeyen fiiller
const GENEL = new Set('tsk kanun yonetmelik yonetmeli bilk bilgi not genel ozellik konu ders'.split(' ').map(x => x)); // birçok kitabın adında geçebilen sözcükler
const TANIM = new Set('nedir ne kimdir kim denir neler nelerdir tanimi tanim demek ise yarar yariyor'.split(' '));

function uzaklik(a, b, ust) { // Damerau-Levenshtein, erken çıkışlı
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > ust) return ust + 1;
  let p2 = null, p = Array.from({ length: m + 1 }, (_, i) => i);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let enAz = i;
    for (let j = 1; j <= m; j++) {
      const f = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + f);
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < enAz) enAz = v;
    }
    if (enAz > ust) return ust + 1;
    p2 = p; p = c;
  }
  return p[m];
}

const imza = t => { let m = 0; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); m |= 1 << (c > 96 ? c - 97 : 26 + (c - 48) % 6); } return m; };
const say = x => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

// İki kelimenin benzerliği, 0..1. fark: iki kelimede ortak olmayan harf sayısı (ucuz ön eleme)
function benzer(q, qg, t, sonMu, tg = govde(t), fark = 0) {
  if (q === t) return 1;
  if (/\d/.test(q) || /\d/.test(t)) return sonMu && q.length >= 2 && t.startsWith(q) ? .7 : 0;
  if (t.length < 2) return 0;
  if (qg === tg && qg.length >= 3) return .93;
  if (sonMu && q.length >= 2 && t.startsWith(q)) return .6 + .3 * q.length / t.length;
  if (qg.length >= 5 && tg.length >= 5 && (tg.startsWith(qg) || qg.startsWith(tg))) return .74;
  if (q.length >= 4 && t.length >= 4 && (fark <= 4 || tg.length >= 4 && qg.length >= 4 && fark <= 9)) {
    const ust = q.length >= 8 ? 2 : 1;
    let d = uzaklik(q, t, ust);
    if (d <= ust && (q[0] === t[0] || d === 1)) return .82 - .14 * d;
    if (qg.length >= 4 && tg.length >= 4) {
      d = uzaklik(qg, tg, qg.length >= 7 ? 2 : 1);
      if (d <= (qg.length >= 7 ? 2 : 1) && qg[0] === tg[0]) return .74 - .14 * d;
    }
  }
  return 0;
}

const ikili = s => { const r = new Set(), x = ' ' + s + ' '; for (let i = 0; i < x.length - 1; i++) r.add(x.slice(i, i + 2)); return r; };
const dice = (a, b) => { let k = 0; a.forEach(x => b.has(x) && k++); return 2 * k / (a.size + b.size); };

export class Arama {
  constructor(kitaplar) {
    this.kitaplar = kitaplar;
    this.sozluk = new Map(); this.kelimeler = []; this.ornek = []; this.kok = []; this.imza = []; this.bellek = new Map();
    const parcaBellek = new Map(), hizliParca = h => { let r = parcaBellek.get(h); if (!r) parcaBellek.set(h, r = parcala(h)); return r; };
    this.gecis = []; // kelime → Map(sayfaNo → adet)
    this.sayfalar = [];
    this.hizliParca = hizliParca;
  }
  // Dizin parça parça kurulur; açılış animasyonu takılmaz
  static async olustur(kitaplar, nefes = () => new Promise(r => setTimeout(r))) {
    const A = new Arama(kitaplar); let t = performance.now();
    for (let ki = 0; ki < kitaplar.length; ki++) {
      const k = kitaplar[ki];
      k.baslik = [...new Set(parcala(`${k.ad} ${k.kod} ${k.diger}`))]; k.adParca = parcala(k.ad); k.adBitisik = k.adParca.join('');
      for (let si = 0; si < k.metin.length; si++) { A.#sayfaEkle(ki, si, k.metin[si]); if (performance.now() - t > 10) { await nefes(); t = performance.now(); } }
    }
    A.ort = A.sayfalar.reduce((a, s) => a + s.id.length, 0) / Math.max(1, A.sayfalar.length);
    return A;
  }
  #sayfaEkle(ki, si, m) {
    const ham = m ? m.split(' ') : [], id = [], yer = [];
    ham.forEach((h, hi) => { for (const t of this.hizliParca(h)) { id.push(this.#kimlik(t, h)); yer.push(hi); } });
    const no = this.sayfalar.length; this.sayfalar.push({ ki, si, ham, id, yer });
    for (const x of id) { const g = this.gecis[x]; g.set(no, (g.get(no) || 0) + 1); }
  }
  #kimlik(t, ham) {
    let i = this.sozluk.get(t);
    if (i === undefined) { i = this.kelimeler.length; this.sozluk.set(t, i); this.kelimeler.push(t); this.kok.push(govde(t)); this.imza.push(imza(t)); this.gecis.push(new Map());
      this.ornek.push(kucult(ham).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')); }
    return i;
  }

  // "haritabilgisi" → "harita bilgisi", "yurt dışı" → "yurtdışı"
  #ayir(ts) {
    const r = [];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i], var_ = x => this.sozluk.has(x), c = t + (ts[i + 1] || '');
      if (ts[i + 1] && c.length > 6 && !/\d/.test(c) && !DOLGU.has(t) && !DOLGU.has(ts[i + 1]) && var_(c) && !(var_(t) && var_(ts[i + 1]))) { r.push(c); i++; continue; }
      if (t.length >= 7 && !var_(t) && !/\d/.test(t) && i < ts.length) {
        let iyi = null;
        for (let j = 3; j <= t.length - 3; j++) { const a = t.slice(0, j), b = t.slice(j); if (var_(a) && var_(b)) { const p = Math.min(j, t.length - j); if (!iyi || p > iyi[2]) iyi = [a, b, p]; } }
        if (iyi && iyi[2] >= 4) { r.push(iyi[0], iyi[1]); continue; }
      }
      r.push(t);
    }
    return r;
  }

  #genislet(q, son) {
    const an = q + (son ? '*' : ''), b = this.bellek.get(an); if (b) return { ...b };
    const y = this.#genisletYeni(q, son); if (this.bellek.size > 400) this.bellek.clear(); this.bellek.set(an, y); return { ...y };
  }
  #genisletYeni(q, son) {
    const qg = govde(q), es = esMap.get(qg), kv = KAVRAM.get(qg), r = new Map();
    let enIyi = 0, enIyiK = -1; const im = imza(q);
    this.kelimeler.forEach((t, i) => {
      const g = this.kok[i]; let s = benzer(q, qg, t, son, g, say(im ^ this.imza[i]));
      if (s > enIyi) { enIyi = s; enIyiK = i; }
      if (es && s < .62 && es.has(g)) s = .62;
      if (kv && s < .58 && kv.has(g)) s = .58;
      if (s) r.set(i, s);
    });
    // Birebir karşılığı olan kelimede uzak benzerleri ele, gürültü yapmasın
    if (enIyi >= .93) for (const [i, s] of r) if (s < .72 && s !== .62 && s !== .58) r.delete(i);
    let df = new Set();
    for (const [i, s] of r) if (s >= .7) for (const p of this.gecis[i].keys()) df.add(p);
    const N = this.sayfalar.length;
    const idf = Math.log(1 + (N - df.size + .5) / (df.size + .5)) + .35;
    return { q, r, idf, enIyi, enIyiK, es: !!(es || kv) };
  }

  #baslikPuani(k, qs, bitisik) {
    let top = 0, ag = 0; const vuran = new Set();
    qs.forEach((q, i) => {
      const g = govde(q.q); let m = 0, mi = -1;
      k.baslik.forEach((b, bi) => { const s = benzer(q.q, g, b, i === qs.length - 1); if (s > m) { m = s; mi = bi; } });
      const w = q.dolgu ? .15 : 1; ag += w; top += w * m; if (m > .5) vuran.add(mi);
    });
    const kapsam = ag ? top / ag : 0;
    const doluluk = Math.min(1, vuran.size / k.adParca.length);
    const yazi = bitisik.length >= 3 ? dice(ikili(bitisik), ikili(k.adBitisik)) : 0;
    const icinde = bitisik.length >= 4 && k.adBitisik.includes(bitisik) ? .9 : 0;
    return { puan: Math.max(kapsam * kapsam * (.8 + .2 * doluluk), icinde, yazi > .5 ? yazi : 0), kapsam, tam: qs.every(q => q.dolgu || k.adParca.some(p => benzer(q.q, govde(q.q), p, false) > .7)) };
  }

  // Sayfa içinde sorguya en çok benzeyen kelime penceresi
  #pencere(sf, qs, toplam, tanim) {
    const vur = [];
    for (let i = 0; i < sf.id.length; i++) for (let j = 0; j < qs.length; j++) {
      const s = qs[j].r.get(sf.id[i]); if (s) vur.push([i, j, s]);
    }
    if (!vur.length) return null;
    const en = Math.max(8, Math.ceil(qs.length * 2.2) + 4);
    let iyi = null;
    for (let a = 0; a < vur.length; a++) {
      const kazanc = new Map(); let sira = 0, sonJ = -1, bitisik = 0, sonI = -9;
      for (let b = a; b < vur.length && vur[b][0] - vur[a][0] < en; b++) {
        const [i, j, s] = vur[b], e = kazanc.get(j);
        if (e && e[1] >= s) { sonI = i; continue; }
        kazanc.set(j, [i, s]);
        if (j > sonJ) sira++;
        if (i - sonI === 1 && j - sonJ === 1) bitisik++;
        sonJ = j; sonI = i;
        let w = 0; kazanc.forEach(([, s2], jj) => w += qs[jj].w * s2);
        const kapsam = w / toplam, n = kazanc.size, acik = vur[b][0] - vur[a][0] + 1;
        const yogun = n / Math.max(n, acik), duzen = n > 1 ? Math.min(1, sira / n) : 1, bit = n > 1 ? bitisik / (n - 1) : 1;
        const p = Math.pow(kapsam, 1.35) * (.68 + .14 * yogun + .06 * duzen + .12 * bit) + (kapsam > .5 ? this.#baslikMi(sf, vur[a][0], i, tanim, kapsam) : 0);
        if (!iyi || p > iyi.p) iyi = { p, kapsam, yogun, bas: vur[a][0], son: vur[b][0], eslesen: [...kazanc.values()].map(x => x[0]) };
      }
    }
    return iyi;
  }

  // Eşleşme bir başlık ya da tanım satırı mı? ("Emir: ...", "... denir")
  #baslikMi(sf, bas, son, tanim, kapsam) {
    const y = sf.yer[son], sonra = sf.ham[y + 1] || '', once = sf.ham[sf.yer[bas] - 1] || '';
    let p = 0;
    if (/^[:–-]/.test(sonra) || /:$/.test(sf.ham[y])) p += tanim ? (kapsam > .9 ? .28 : .16) : .05;
    else if (tanim && /^(tabir|terim|deyim|kavram|tanım)/i.test(sonra)) p += kapsam > .9 ? .3 : .16;
    if (tanim && (/\)$/.test(once) || /^(Madde|\d+\.|[–-])$/.test(once))) p += .04;
    if (tanim && /^\p{Lu}\p{L}*$/u.test(once) && !/^madde$/i.test(once)) p *= .35; // "Ön Emir:" sorulan "emir" değil
    if (tanim && /(denir|denilir|demektir|denilmektedir)/.test(katla(sf.ham.slice(y, y + 28).join(' ')))) p += .05;
    return p;
  }

  // Kitap parçalarını (bkz. parcalar.js) puanlar; ara() gibi eşik uygulamaz, yapay zekânın okuyacağı yerleri seçmek içindir
  parcaDizini(P) {
    if (this.pd) return; const gec = new Map(), ilk = new Map(), uz = new Float32Array(P.length); this.sayfalar.forEach((s, n) => ilk.set(s.ki + '/' + s.si, n));
    P.forEach(([ki, si, a, b], j) => { const s = this.sayfalar[ilk.get(ki + '/' + si)]; let l = 0, h = s.yer.length; while (l < h) { const o = (l + h) >> 1; s.yer[o] < a ? l = o + 1 : h = o; }
      for (let i = l; i < s.id.length && s.yer[i] < b; i++) { uz[j]++; let g = gec.get(s.id[i]); if (!g) gec.set(s.id[i], g = new Map()); g.set(j, (g.get(j) || 0) + 1); } });
    this.pd = { gec, uz, ort: uz.reduce((a, b) => a + b, 0) / Math.max(1, P.length), n: P.length };
  }
  parcaAra(metin) {
    const m0 = katla(metin); for (const [d, ek] of DEYIM) if (d.test(m0)) metin += ' ' + ek;
    const { gec, uz, ort, n } = this.pd, ham = this.#ayir(parcala(metin).slice(0, 60)), puan = new Map(), kac = new Map(), gorulen = new Set();
    for (const t of ham) {
      if (DOLGU.has(t) || t.length < 2 || gorulen.has(govde(t))) continue; gorulen.add(govde(t)); const { r } = this.#genislet(t, false), tf = new Map();
      for (const [i, s] of r) { if (s < .55) continue; const g = gec.get(i); if (g) for (const [j, f] of g) tf.set(j, Math.max(tf.get(j) || 0, s * 2.2 * f / (f + 1.2 * (.4 + .6 * uz[j] / ort)))); }
      const idf = Math.log(1 + (n - tf.size + .5) / (tf.size + .5)) * (ZAYIF.has(govde(t)) ? .4 : 1);
      for (const [j, v] of tf) { puan.set(j, (puan.get(j) || 0) + v * idf); kac.set(j, (kac.get(j) || 0) + 1); }
    }
    return [...puan].map(([j, v]) => [j, v * (.5 + .5 * (kac.get(j) || 0) / Math.max(1, gorulen.size))]).sort((a, b) => b[1] - a[1]); // sorunun çoğunu karşılayan parça öne
  }

  biliyor(kelime) { return parcala(kelime).every(t => this.sozluk.has(t) || this.#genislet(t, false).enIyi > 0 || t.length < 4); }
  eslesen(metin, ham) { // ham kelimelerden soruyla eşleşenlerin sırası
    const qs = parcala(metin).filter(t => !DOLGU.has(t)).map(t => this.#genislet(t, false).r);
    return ham.map((h, i) => this.hizliParca(h).some(t => { const id = this.sozluk.get(t); return id !== undefined && qs.some(r => (r.get(id) || 0) >= .55); }) ? i : -1).filter(i => i >= 0);
  }

  ara(metin) {
    // "öldü" harf eşitlemesinde "oldu" ile karışmasın
    metin = metin.replace(/(^|[^\p{L}])[öÖ][lL](dü|en|ünce|se|müş|mek|ürse|enin)(?=$|[^\p{L}])/giu, '$1ölüm');
    let ham = parcala(metin).slice(0, 40);
    if (!ham.length) return { sonuc: [], duzeltme: null };
    ham = this.#ayir(ham);
    const tanim = ham.some(t => TANIM.has(t)) && ham.some(t => !DOLGU.has(t));
    const dolu = ham.some(t => !DOLGU.has(t));
    const qs = ham.map((t, i) => {
      const g = this.#genislet(t, i === ham.length - 1 && !/\s$/.test(metin));
      g.dolgu = dolu && DOLGU.has(t); g.w = g.idf * (g.dolgu ? .06 : ZAYIF.has(govde(t)) ? .4 : 1); return g;
    });
    const uzun = qs.filter(q => !(tanim && TANIM.has(q.q)));
    const etkin = uzun.length ? uzun : qs;
    const toplam = etkin.reduce((a, q) => a + q.w, 0);

    // 1) Bütün sayfalar için kaba puan
    const kaba = new Map(), k1 = 1.2, b = .5;
    for (const q of etkin) {
      const sayfaTf = new Map();
      for (const [i, s] of q.r) for (const [p, tf] of this.gecis[i]) sayfaTf.set(p, Math.max(sayfaTf.get(p) || 0, s * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * this.sayfalar[p].id.length / this.ort))));
      sayfaTf.forEach((v, p) => kaba.set(p, (kaba.get(p) || 0) + v * q.w));
    }
    const adaylar = [...kaba].sort((x, y) => y[1] - x[1]).slice(0, 160);
    const enKaba = adaylar.length ? adaylar[0][1] : 1;

    // 2) Aday sayfalarda cümle penceresi
    const kitapSayfa = new Map();
    for (const [p, kp] of adaylar) {
      const sf = this.sayfalar[p], w = this.#pencere(sf, etkin, toplam, tanim);
      if (!w) continue;
      let puan = w.p * .9 + .1 * kp / enKaba;
      if (!kitapSayfa.has(sf.ki)) kitapSayfa.set(sf.ki, []);
      kitapSayfa.get(sf.ki).push({ si: sf.si, puan, ...this.#isaret(sf, w, etkin) });
    }

    // 2b) "disiplin kanunu madde 21": sorgunun bir kısmı kitabı, kalanı içindeki yeri anlatıyor
    const onem = etkin.filter(q => !q.dolgu);
    if (onem.length > 1) this.kitaplar.forEach((k, ki) => {
      const vuran = new Set(), kalan = [];
      for (const q of onem) { const g = govde(q.q); let m = 0, mi = -1; k.baslik.forEach((b, bi) => { const s = benzer(q.q, g, b, false); if (s > m) { m = s; mi = bi; } }); m > .7 ? vuran.add(mi) : kalan.push(q); }
      const ozgun = k.adParca.filter(p => p !== 'tsk').length;
      if (!kalan.length || vuran.size / ozgun < .45 || ![...vuran].some(i => !GENEL.has(govde(k.baslik[i])))) return;
      const rT = kalan.reduce((a, q) => a + q.w, 0), hepsi = onem.reduce((a, q) => a + q.w, 0), kitapta = kitapSayfa.get(ki) || [];
      const gorulen = new Map(kitapta.map(x => [x.si, x])), nolar = new Set();
      for (const q of kalan) for (const i of q.r.keys()) for (const p of this.gecis[i].keys()) if (this.sayfalar[p].ki === ki) nolar.add(p);
      for (const p of nolar) {
        const sf = this.sayfalar[p], w = this.#pencere(sf, kalan, rT, tanim); if (!w || w.kapsam < .5) continue;
        const puan = ((hepsi - rT) * .9 + rT * w.p) / hepsi + .16 * Math.min(1, vuran.size / ozgun) * w.p;
        const e = gorulen.get(sf.si); if (e && e.puan >= puan) continue;
        const y = { si: sf.si, puan, ...this.#isaret(sf, w, kalan) };
        if (e) kitapta[kitapta.indexOf(e)] = y; else kitapta.push(y); gorulen.set(sf.si, y);
      }
      if (kitapta.length) kitapSayfa.set(ki, kitapta);
    });

    // 3) Kitap düzeyinde birleştir
    const bitisik = ham.filter((t, i) => !qs[i].dolgu).join('');
    const sonuc = this.kitaplar.map((k, ki) => {
      const bas = this.#baslikPuani(k, qs, bitisik);
      const ic = (kitapSayfa.get(ki) || []).sort((x, y) => y.puan - x.puan);
      const icP = ic.length ? ic[0].puan : 0;
      const ad = !(tanim && icP > 1) && bas.puan >= .6 && (bas.kapsam > .8 || bas.puan > icP);
      const esik = Math.max(.3, icP * .72);
      const yerler = ic.filter(x => x.puan >= esik);
      return { kitap: k, ad, puan: Math.max(bas.puan * 1.12, icP) + (tanim && !ad ? 0 : (bas.tam ? .15 : 0) + .12 * Math.min(bas.puan, icP)) + Math.min(.04, yerler.length * .004), icP, yerler, basP: bas.puan };
    }).filter(r => r.puan > .27).sort((x, y) => y.puan - x.puan);
    const enUst = sonuc.length ? sonuc[0].puan : 0;
    const secilen = sonuc.filter(r => r.puan >= enUst * .38).slice(0, 12);

    // Yazım düzeltmesi bildirimi
    const duz = qs.filter(q => !q.dolgu && !q.es && q.q.length > 3 && q.enIyi >= .5 && q.enIyi < .7 && !/\d/.test(q.q))
      .map(q => this.ornek[q.enIyiK]).filter((x, i, a) => x && a.indexOf(x) === i);
    return { sonuc: secilen, duzeltme: secilen.length && duz.length ? duz : null };
  }

  #isaret(sf, w, qs) {
    const h = w.eslesen.map(i => sf.yer[i]);
    const bas = sf.yer[w.bas], son = sf.yer[w.son];
    // Cümle büyük ölçüde tutuyorsa aradaki kelimeleri de boya
    const isaret = new Set(h);
    if (qs.length >= 3 && w.yogun > .55 && w.kapsam > .6) for (let i = bas; i <= son; i++) isaret.add(i);
    const a = Math.max(0, bas - 6), z = Math.min(sf.ham.length, Math.max(son + 9, a + 20));
    const alinti = [];
    for (let i = a; i < z; i++) alinti.push([sf.ham[i], isaret.has(i)]);
    return { isaret: [...isaret].sort((x, y) => x - y), alinti, bastan: a === 0, sona: z === sf.ham.length };
  }
}
