import * as T from 'three';
import { kapak } from './kapak.js';
import { cal, sayfaSesi, titre } from './ses.js';

const SEG = 56, KUYRUK = 8;
const kis = (v, a, b) => Math.max(a, Math.min(b, v));
const kar = (a, b, t) => a + (b - a) * t;
const yumus = (a, b, x) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const io2 = t => .5 - Math.cos(Math.PI * t) / 2;
const cik = t => 1 - Math.pow(1 - t, 3);

// Kâğıt: silindire sarılarak kıvrılan yaprak. Açılma uzunluğu korunur, kâğıt esnemez.
const KIVRIM = `
uniform float uFold,uA,uR; uniform vec2 uB;
float mesafe(vec2 q){ vec2 n=vec2(cos(uA),-sin(uA)); return dot(q-vec2(uFold,0.),n); }`;
const VS = `${KIVRIM}
uniform float uSira; uniform bool uKivrik;
varying vec2 vUv; varying vec3 vN; varying vec2 vQ;
void main(){
  vUv=uv; vec3 p=position; vec3 nn=vec3(0.,0.,1.); vQ=p.xy;
  if(uKivrik){
    vec2 n=vec2(cos(uA),-sin(uA)); float d=mesafe(p.xy); float r=max(uR,.01); float k=0.;
    if(d>0.){
      float a=d/r;
      if(a<3.14159){ p.xy+=n*(r*sin(a)-d); p.z+=r*(1.-cos(a)); nn=vec3(n*-sin(a),cos(a)); }
      else { p.xy+=n*(3.14159*r-2.*d); p.z+=2.*r; nn=vec3(0.,0.,-1.); }
      k=smoothstep(0.,3.14159,a);
    }
    p.z+=mix(-uSira,uSira,k)*.35;
  }
  vN=nn; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const FS = `${KIVRIM}
uniform sampler2D uOn,uArka,uIsaret; uniform bool uOnVar,uArkaVar,uHayalet,uSol,uIsaretVar,uKivrik; uniform float uGolge,uIsaretT;
varying vec2 vUv; varying vec3 vN; varying vec2 vQ;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
const vec3 KAGIT=vec3(.985,.968,.93);
void main(){
  bool on=gl_FrontFacing; vec3 n=normalize(vN); vec3 c; bool arka=(uSol!=!on);
  if(!arka){ c=uOnVar?texture2D(uOn,vUv).rgb:vec3(1.); 
    if(uIsaretVar){ vec2 m=texture2D(uIsaret,vUv).rg; float s=m.r*smoothstep(0.,.06,uIsaretT*1.06-m.g/max(m.r,.01)); c*=mix(vec3(1.),vec3(1.,.83,.2),s); } }
  else if(uHayalet){ vec2 u=vec2(uSol?1.-vUv.x:vUv.x,vUv.y); c=uOnVar?mix(vec3(.965),texture2D(uOn,u).rgb,.07):vec3(.97); }
  else { vec2 u=vec2(uSol?vUv.x:1.-vUv.x,vUv.y); c=uArkaVar?texture2D(uArka,u).rgb:vec3(1.);
    if(uIsaretVar){ vec2 m=texture2D(uIsaret,u).rg; c*=mix(vec3(1.),vec3(1.,.83,.2),m.r); } }
  c*=KAGIT; c*=.988+.024*h(floor(vUv*vec2(700.,990.)));
  if(!on) n=-n;
  vec3 L=normalize(vec3(-.45,.35,.82)); float d=max(dot(n,L),0.)/L.z;
  float s=.5+.5*min(d,1.12);
  c*=s; c+=vec3(.10,.095,.08)*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),40.)*(1.-abs(n.z));
  float x=abs(vQ.x)/uB.x;                         // cilt payı gölgesi
  c*=1.-.30*exp(-x/.028)-.08*exp(-x/.11);
  if(uGolge>0.&&on){                              // kıvrılan yaprağın düşürdüğü gölge
    float dd=mesafe(vQ); float r=max(uR,.01);
    if(!uKivrik&&dd>0.) c*=1.-uGolge*.55*exp(-max(dd-r*.8,0.)/(r*1.1+2.));
    if(dd<=0.){ float tas=vQ.x+cos(uA)*(3.14159*r-2.*dd)-uB.x; c*=1.-uGolge*.42*exp(-max(tas,0.)/(r*1.3+2.)); }
  }
  gl_FragColor=vec4(c,1.);
}`;

export class Okuyucu {
  constructor(tuval, olay) {
    this.olay = olay; this.tuval = tuval;
    this.r = new T.WebGLRenderer({ canvas: tuval, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.r.setClearColor(0, 0);
    this.sahne = new T.Scene(); this.kam = new T.PerspectiveCamera(30, 1, 40, 9000);
    this.sahne.add(new T.AmbientLight(0xffffff, 1.7));
    const g = new T.DirectionalLight(0xfff1d6, 2.2); g.position.set(-500, 600, 900); this.sahne.add(g);
    this.kitap3b = new T.Group(); this.sahne.add(this.kitap3b);
    this.animler = new Set(); this.donus = []; this.kaplama = new Map(); this.isaretler = new Map();
    this.gor = { s: 1, x: 0, y: 0 }; this.acik = false; this.kirli = false; this.son = 0;
    this.bos = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.bos.needsUpdate = true;
    this.#dokunus();
    addEventListener('resize', () => this.boyutla());
  }

  // ---- çizim döngüsü: yalnızca hareket varken çalışır ----
  ciz() { if (!this.kirli) { this.kirli = true; requestAnimationFrame(t => this.kare(t)); } }
  kare(t) {
    this.kirli = false;
    for (const a of [...this.animler]) {
      if (a.t0 === undefined) a.t0 = t;
      const u = kis((t - a.t0) / a.sure, 0, 1); a.f(u);
      if (u === 1) { this.animler.delete(a); a.bitti?.(); }
    }
    if (this.k) { this.#yerlestir(); this.r.render(this.sahne, this.kam); }
    if (this.animler.size) this.ciz();
  }
  anim(sure, f) { return new Promise(bitti => { const a = { sure: this.hizli ? 1 : sure, f, bitti }; this.animler.add(a); this.ciz(); }); }

  boyutla() {
    const w = innerWidth, h = innerHeight; this.vw = w; this.vh = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 3)); this.r.setSize(w, h, false);
    this.kam.aspect = w / h; this.kam.position.set(0, 0, h / 2 / Math.tan(15 * Math.PI / 180)); this.kam.updateProjectionMatrix();
    if (this.k) {
      const o = this.k.oran, tek = Math.min(w, h * o), cift = Math.min(w / 2, h * o);
      const yeniCift = o < 1 && w > h && cift > tek * .5 && this.k.sayfa > 1, eski = this.sayfaNo();
      if (yeniCift !== this.cift) { this.donus.length = 0; this.cift = yeniCift; this.yaprak = this.yaprakNo(eski); }
      const pw = Math.floor(this.cift ? cift : tek);
      if (pw !== this.pw) { this.pw = pw; this.ph = pw / o; this.#kur(); }
      this.gor = { s: 1, x: 0, y: 0 }; if (!this.mesgul && this.acik) this.#koy(this.#durus()); this.#kamera(); this.guncelle();
    }
  }

  // ---- yaprak/sayfa eşlemesi ----
  on(n) { return this.cift ? 2 * n : n; }
  arka(n) { return this.cift ? 2 * n + 1 : -1; }
  yaprakNo(s) { return this.cift ? Math.ceil(s / 2) : s; }
  sonYaprak() { return this.cift ? Math.ceil((this.k.sayfa - 1) / 2) : this.k.sayfa - 1; }
  sayfaNo() { return this.k ? kis(this.cift ? (this.yaprak ? 2 * this.yaprak - 1 : 0) : this.yaprak || 0, 0, this.k.sayfa - 1) : 0; }

  #malzeme() {
    return new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, uniforms: {
      uFold: { value: 1e5 }, uA: { value: 0 }, uR: { value: 1 }, uSira: { value: 0 }, uB: { value: new T.Vector2(1, 1) }, uKivrik: { value: false },
      uOn: { value: this.bos }, uArka: { value: this.bos }, uIsaret: { value: this.bos }, uOnVar: { value: false }, uArkaVar: { value: false }, uHayalet: { value: false },
      uSol: { value: false }, uIsaretVar: { value: false }, uGolge: { value: 0 }, uIsaretT: { value: 1 } } });
  }

  #kur() { // kitabın parçaları
    this.kitap3b.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.kitap3b.clear();
    const { pw, ph, k } = this, pay = pw * .022, cw = pw + pay, ch = ph + pay * 2;
    this.kalin = kis(k.sayfa * .55, 7, 46) * pw / 390; const kt = 3.4 * pw / 390;
    const geo = new T.PlaneGeometry(pw, ph, SEG, KUYRUK); geo.translate(pw / 2, 0, 0);
    const solGeo = new T.PlaneGeometry(pw, ph); solGeo.translate(-pw / 2, 0, 0);
    this.sag = new T.Mesh(geo, this.#malzeme()); this.sol = new T.Mesh(solGeo, this.#malzeme());
    this.yapraklar = Array.from({ length: KUYRUK }, () => { const m = new T.Mesh(geo, this.#malzeme()); m.visible = false; m.frustumCulled = false; m.position.z = .5; return m; });
    // kapak dokuları
    if (!k.dokuKapak) {
      const t = k.dokuKapak = new T.CanvasTexture(kapak(k)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
      const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
      for (let i = 0; i < 256; i++) { const v = 205 + Math.random() * 45 | 0; x.fillStyle = `rgb(${v},${v - 9},${v - 30})`; x.fillRect(0, i, 8, 1); }
      k.dokuKenar = new T.CanvasTexture(c); k.dokuKenar.colorSpace = T.SRGBColorSpace;
    }
    const bez = new T.MeshLambertMaterial({ color: k.renk }), ic = new T.MeshLambertMaterial({ color: '#d9c9a3' }), yuz = new T.MeshLambertMaterial({ map: k.dokuKapak });
    const kg = new T.BoxGeometry(cw, ch, kt); kg.translate(cw / 2, 0, 0);
    this.onKapak = new T.Mesh(kg, [bez, bez, bez, bez, yuz, ic]);
    this.arkaKapak = new T.Mesh(kg, [bez, bez, bez, bez, ic, bez]);
    this.sirt = new T.Mesh(new T.BoxGeometry(kt, ch, 1), bez);
    const kenar = new T.MeshLambertMaterial({ map: k.dokuKenar }), yan = kenar;
    const bg = new T.BoxGeometry(pw, ph, 1); bg.translate(pw / 2, 0, -.5);
    const duz = new T.MeshLambertMaterial({ color: '#efe6cf' });
    this.sagBlok = new T.Mesh(bg, [yan, yan, kenar, kenar, duz, duz]);
    this.solBlok = new T.Mesh(bg, [yan, yan, kenar, kenar, duz, duz]); this.solBlok.position.x = -pw;
    // masaya düşen gölge
    if (!this.golgeDoku) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.filter = 'blur(11px)'; x.fillStyle = '#000'; x.fillRect(26, 26, 76, 76); this.golgeDoku = new T.CanvasTexture(c);
    }
    const gm = () => new T.MeshBasicMaterial({ map: this.golgeDoku, transparent: true, opacity: .6, depthWrite: false });
    const gg = new T.PlaneGeometry(cw * 1.68, ch * 1.68);
    this.golgeSag = new T.Mesh(gg, gm()); this.golgeSol = new T.Mesh(gg, gm()); this.golgeSag.renderOrder = this.golgeSol.renderOrder = -1;
    this.kt = kt; this.cw = cw; this.ch = ch;
    this.kitap3b.add(this.golgeSag, this.golgeSol, this.arkaKapak, this.sirt, this.sagBlok, this.solBlok, this.onKapak, this.sag, this.sol, ...this.yapraklar);
  }

  // ---- her karede konum ve gölge ----
  #yerlestir() {
    const { pw, k } = this, a = this.kapakAci, n = Math.max(1, this.sonYaprak());
    const oran = kis(this.yaprak / n, 0, 1), sagK = Math.max(1.5, this.kalin * (1 - oran * .92)), solK = Math.max(1.5, this.kalin * oran * .92);
    this.sagBlok.scale.z = sagK; this.sagBlok.position.z = -.6;
    this.solBlok.scale.z = solK; this.solBlok.position.z = -.6;
    const ac = a / Math.PI, taban = -sagK - this.kt * .5 - .8;
    this.arkaKapak.position.z = taban;
    this.onKapak.rotation.y = -a; this.onKapak.position.set(-this.kt * .3 * ac, 0, kar(this.kt * .5 + 1.2, -solK - this.kt * .5 - 1, yumus(.35, 1, ac)));
    const ust = kar(this.kt + 1, -1.5, yumus(0, .7, ac)), sirtB = Math.max(1, ust - taban + this.kt * .5);
    this.sirt.scale.z = sirtB; this.sirt.position.set(-this.kt * .45, 0, taban - this.kt * .5 + sirtB / 2);
    this.solBlok.visible = ac > .97 && solK > 1.6;
    this.sol.visible = ac > .97 && this.solYaprak() >= 0;
    this.golgeSag.position.set(pw * .5 + pw * .03, -this.ch * .025, taban - this.kt - 6);
    this.golgeSol.position.set(-pw * .5 * Math.sin(kis(ac, 0, 1) * Math.PI / 2) + pw * .5 * (1 - ac), -this.ch * .025, taban - this.kt - 7); this.golgeSol.material.opacity = .6 * ac;
    // dönen yapraklar
    const ds = this.donus;
    this.yapraklar.forEach((m, i) => {
      const d = ds[i]; m.visible = !!d; if (!d) return;
      const u = m.material.uniforms; this.#kivir(u, d); u.uKivrik.value = true; u.uSira.value = ds.length - i; u.uGolge.value = d.g;
    });
    const son = ds[ds.length - 1], ilk = ds[0], us = this.sag.material.uniforms, ul = this.sol.material.uniforms;
    us.uGolge.value = ul.uGolge.value = 0;
    if (son) { this.#kivir(us, son); us.uGolge.value = son.g; }
    if (ilk) { this.#kivir(ul, ilk); ul.uGolge.value = ilk.g; }
    for (const u of [us, ul]) u.uB.value.set(pw, this.ph);
  }
  #kivir(u, d) {
    const { pw, ph } = this, t = kis(d.t, 0, 1), f = pw * (1 - t);
    const r = pw * d.kal * yumus(0, .16, t) * yumus(1, .72, t) + .01;
    const ust = Math.atan(.92 * f / (ph / 2)); // cilde bağlı kenar kopmasın
    u.uFold.value = t <= 0 ? pw * 2 : f; u.uR.value = r; u.uA.value = kis(d.egim * yumus(0, .12, t) * yumus(1, .35, t), -ust, ust); u.uB.value.set(pw, ph);
    d.g = yumus(0, .1, t) * yumus(1, .85, t);
  }
  #kenarX(t, kal) { const r = this.pw * kal * yumus(0, .16, t) * yumus(1, .72, t), f = this.pw * (1 - t); return Math.min(this.pw, 2 * f - this.pw + Math.PI * r); }
  #tBul(x, kal) { let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; this.#kenarX(m, kal) > x ? a = m : b = m; } return (a + b) / 2; }

  // Şu an sağda/solda görünen durağan yapraklar. this.yaprak = tüm ileri dönüşler bittiğindeki sağ yaprak
  solYaprak() { return this.donus.length ? this.donus[0].n - 1 : this.yaprak - 1; }

  guncelle() { // hangi sayfa hangi yüzeyde
    if (!this.k || !this.sag) return;
    const ds = this.donus, sagN = ds.length ? ds[ds.length - 1].n + 1 : this.yaprak, solN = this.solYaprak();
    this.#giydir(this.sag, sagN, false); this.#giydir(this.sol, solN, true);
    this.yapraklar.forEach((m, i) => { if (ds[i]) this.#giydir(m, ds[i].n, false, ds[i].dolgu); });
    this.sag.visible = sagN <= this.sonYaprak();
    const m = this.yaprak; for (const n of [m, m + 1, m - 1, m + 2, m - 2]) { this.sayfaYukle(this.on(n)); if (this.cift) this.sayfaYukle(this.arka(n)); }
    this.#ayikla(); this.ciz();
  }
  #giydir(mesh, n, solMu, dolgu) {
    const u = mesh.material.uniforms; let on = this.kaplama.get(this.on(n))?.doku, ar = this.kaplama.get(this.arka(n))?.doku;
    if (dolgu && !on) { const v = [...this.kaplama.values()].filter(e => e.doku); if (v.length) { on = v[Math.abs(n) % v.length].doku; ar = v[Math.abs(n + 1) % v.length].doku; } } // hızla akan yapraklarda eldeki sayfalar
    u.uSol.value = solMu; u.uHayalet.value = !this.cift;
    u.uOn.value = on || this.bos; u.uOnVar.value = !!on; u.uArka.value = ar || this.bos; u.uArkaVar.value = !!ar;
    const is = !dolgu && (solMu ? this.cift && this.isaretler.get(this.arka(n)) : this.isaretler.get(this.on(n)));
    u.uIsaret.value = is || this.bos; u.uIsaretVar.value = !!is; u.uIsaretT.value = this.isaretT ?? 1;
  }

  // ---- sayfa görselleri ----
  sayfaYukle(s) {
    if (!this.k || s < 0 || s >= this.k.sayfa) return Promise.resolve();
    const v = this.kaplama.get(s); if (v) return v.soz;
    const k = this.k, e = { doku: null };
    e.soz = (async () => {
      const b = await (await fetch(`kitaplik/${k.id}/${s + 1}.webp`)).blob();
      const im = await createImageBitmap(b, { imageOrientation: 'flipY' });
      if (this.kaplama.get(s) !== e) { im.close(); return; }
      const t = new T.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true;
      this.r.initTexture(t); e.doku = t; this.guncelle();
    })().catch(() => this.kaplama.delete(s));
    this.kaplama.set(s, e); return e.soz;
  }
  #ayikla() {
    const m = this.sayfaNo(), gerek = new Set(); this.donus.forEach(d => { gerek.add(this.on(d.n)); gerek.add(this.arka(d.n)); });
    const uz = this.cift ? 5 : 2;
    for (const [s, e] of this.kaplama) if (Math.abs(s - m) > uz && !gerek.has(s)) { e.doku?.image?.close?.(); e.doku?.dispose(); this.kaplama.delete(s); }
  }

  // Aranan metni sayfaya fosforlu kalemle işaretle
  async isaretle(yerler) {
    this.isaretler.forEach(t => t.dispose()); this.isaretler.clear();
    const k = this.k; this.isaretT = 1;
    await Promise.all(yerler.map(async y => {
      const kutu = await (await fetch(`kitaplik/${k.id}/${y.si + 1}.json`)).json(); if (this.k !== k) return;
      const W = 512, H = Math.round(W / k.oran), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
      const satir = []; // yan yana kelimeleri tek şerit yap
      for (const i of y.isaret) { const b = kutu[i]; if (!b) continue; const s = satir[satir.length - 1];
        if (s && Math.abs(s[1] - b[1]) < 6 && b[0] - s[2] < 22 && b[0] >= s[0] && i - s[4] <= 1) { s[2] = Math.max(s[2], b[2]); s[3] = Math.max(s[3], b[3]); s[4] = i; } else satir.push([b[0], b[1], b[2], b[3], i]); }
      satir.forEach((s, i) => {
        const x0 = s[0] / 1000 * W - 3, x1 = s[2] / 1000 * W + 3, y0 = s[1] / 1000 * H - 1.5, y1 = s[3] / 1000 * H + 1.5, g = x.createLinearGradient(x0, 0, x1, 0), n = satir.length;
        g.addColorStop(0, `rgb(255,${i / n * 235 | 0},0)`); g.addColorStop(1, `rgb(255,${(i + 1) / n * 235 | 0},0)`);
        x.fillStyle = g; x.beginPath(); x.roundRect ? x.roundRect(x0, y0, x1 - x0, y1 - y0, 3) : x.rect(x0, y0, x1 - x0, y1 - y0); x.fill();
      });
      const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; this.isaretler.set(y.si, t);
    }));
    this.guncelle();
  }
  isaretCiz() { this.isaretT = 0; this.guncelle(); return this.anim(900, u => { this.isaretT = u; for (const m of [this.sag, this.sol, ...this.yapraklar]) m.material.uniforms.uIsaretT.value = u; }); }

  // ---- açılış: listedeki yerinden kalkar, kapak açılır, sayfalar akar, ekrana yaklaşır ----
  #durus() { return { x: this.cift ? 0 : -this.pw / 2, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }; }
  #koy(p) { const g = this.kitap3b; g.position.set(p.x, p.y, p.z); g.rotation.set(p.rx, p.ry, p.rz); g.scale.setScalar(p.s); }
  #ara(a, b, t) { const r = {}; for (const i in a) r[i] = kar(a[i], b[i], t); return r; }
  #yer(rect) { const s = rect.width / this.cw; return { x: rect.left - this.vw / 2, y: this.vh / 2 - rect.top - rect.height / 2, z: 0, rx: 0, ry: 0, rz: 0, s }; }

  async ac(k, sayfa, rect) {
    this.acik = true; this.mesgul = true; this.hizli = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.k = k; this.pw = 0; this.cift = undefined; this.donus = []; this.yaprak = 0; this.kapakAci = 0;
    this.boyutla(); this.yaprak = this.yaprakNo(sayfa);
    const bas = this.#yer(rect), son = this.#durus(), yk = Math.min(1, this.vh * .62 / this.ph, this.vw * .8 / this.pw);
    const orta = { x: -this.pw * yk * .5, y: -this.vh * .01, z: 0, rx: -.5, ry: .16, rz: -.05, s: yk };
    const as = Math.min(yk, this.vw * .47 / this.pw) , acikken = { x: 0, y: this.vh * .02, z: 0, rx: -.62, ry: 0, rz: -.03, s: as };
    this.#koy(bas); this.guncelle();
    const hedefYuk = this.sayfaYukle(this.on(this.yaprak));
    cal('bookPlace1', { guc: .5 });
    await this.anim(520, t => this.#koy(this.#ara(bas, orta, io2(t))));
    cal('bookOpen', { guc: 1 }); titre(12);
    // kapak
    const kapakP = this.anim(880, t => { this.kapakAci = Math.PI * io2(t); this.#koy(this.#ara(orta, acikken, io(t))); });
    await this.anim(430, () => {});
    // sayfa akışı
    const adet = this.hizli ? 0 : 6; const hedef = this.yaprak;
    const akis = [], eg = .12 + Math.random() * .16;
    for (let i = 0; i < adet; i++) {
      const d = { n: hedef - adet + i, t: 0, egim: eg, kal: .22, dolgu: true, g: 0 };
      this.donus.push(d); this.guncelle();
      if (i % 2 === 0 || i > 3) sayfaSesi({ guc: .42 + i * .05, hiz: 1.15 });
      akis.push(this.anim(620 + i * 30, t => { d.t = io2(t); }));
      await this.anim(95 + i * 9, () => {});
    }
    await Promise.all([kapakP, hedefYuk]);
    const yak = this.anim(1050, t => this.#koy(this.#ara(acikken, son, io(t))));
    await Promise.all(akis); this.donus = []; this.guncelle();
    await yak; this.kapakAci = Math.PI; this.#koy(son); this.mesgul = false; this.guncelle();
    this.olay.sayfa(this.sayfaNo());
    if (this.isaretler.size) this.isaretCiz();
  }

  async kapat(rect) {
    if (this.mesgul) return; this.mesgul = true; this.donus = []; this.guncelle();
    if (this.gor.s !== 1) { const g = { ...this.gor }; await this.anim(180, t => { this.gor = { s: kar(g.s, 1, t), x: g.x * (1 - t), y: g.y * (1 - t) }; this.#kamera(); }); }
    const bas = this.#durus(), as = Math.min(.8, this.vw * .47 / this.pw), ara = { x: 0, y: this.vh * .02, z: 0, rx: -.55, ry: 0, rz: -.03, s: as };
    const son = this.#yer(rect);
    await this.anim(420, t => this.#koy(this.#ara(bas, ara, io2(t))));
    const y0 = this.yaprak, r0 = this.kapakAci; this.sol.visible = false;
    setTimeout(() => { cal('bookClose', { guc: 1 }); titre(18); }, 330);
    await this.anim(620, t => { const e = io2(t); this.kapakAci = r0 * (1 - e); this.#koy(this.#ara(ara, son, e)); });
    this.yaprak = y0; this.acik = false; this.mesgul = false;
    for (const e of this.kaplama.values()) { e.doku?.image?.close?.(); e.doku?.dispose(); } this.kaplama.clear();
    this.isaretler.forEach(t => t.dispose()); this.isaretler.clear();
    this.k = null; this.r.clear();
  }

  // ---- sayfa çevirme ----
  #bitir() { for (const a of [...this.animler]) if (a.cevir) { a.f(1); this.animler.delete(a); a.bitti?.(); } this.donus = this.donus.filter(d => d.elde); }
  cevir(yon, hizli = 1) {
    if (this.mesgul || !this.k) return false;
    if (this.donus.some(d => d.yon !== yon) || this.donus.length >= KUYRUK - 1) this.#bitir();
    if (yon > 0 ? this.yaprak >= this.sonYaprak() : this.yaprak <= 0) { this.#zipla(yon); return false; }
    const d = { n: yon > 0 ? this.yaprak : this.yaprak - 1, t: yon > 0 ? 0 : 1, yon, egim: .16 + Math.random() * .2, kal: .17, g: 0 };
    yon > 0 ? this.donus.push(d) : this.donus.unshift(d); this.yaprak += yon;
    this.guncelle(); this.#sur(d, yon > 0 ? 1 : 0, 640 / hizli); sayfaSesi({ guc: .8, yon: yon * .25, hiz: hizli }); titre(8);
    this.olay.sayfa(this.sayfaNo()); return true;
  }
  #sur(d, hedef, sure) {
    const t0 = d.t; d.elde = false;
    const a = { cevir: true, sure: Math.max(140, sure * Math.max(.35, Math.abs(hedef - t0))), f: u => { d.t = kar(t0, hedef, t0 === 0 || t0 === 1 ? io2(u) : cik(u)); },
      bitti: () => { this.donus = this.donus.filter(x => x !== d); this.guncelle(); } };
    this.animler.add(a); this.ciz();
  }
  #zipla(yon) { const s = this.#durus(); titre(20); this.anim(260, t => this.#koy({ ...s, x: s.x - yon * Math.sin(t * Math.PI) * 14 })); }

  async git(sayfa) { // uzak sayfaya: birkaç yaprak hızla akar
    const h = this.yaprakNo(kis(sayfa, 0, this.k.sayfa - 1)); if (this.mesgul) return; this.#bitir();
    const f = h - this.yaprak; if (!f) return; if (this.gor.s > 1) this.#zoomSifir();
    if (Math.abs(f) === 1) return this.cevir(f);
    const yon = Math.sign(f), adet = Math.min(5, Math.abs(f)); this.mesgul = true;
    await this.sayfaYukle(this.on(h)); const eski = this.yaprak, isler = [], eg = .1 + Math.random() * .16;
    this.yaprak = h;
    for (let i = 0; i < adet; i++) {
      const n = yon > 0 ? (i === 0 ? eski : h - adet + i) : (i === adet - 1 ? h : eski - 1 - i);
      const d = { n, t: yon > 0 ? 0 : 1, yon, egim: eg, kal: .19, dolgu: i > 0 && i < adet - 1, g: 0 };
      yon > 0 ? this.donus.push(d) : this.donus.unshift(d);
      this.guncelle(); if (i % 2 === 0) sayfaSesi({ guc: .6, hiz: 1.2, yon: yon * .2 });
      isler.push(this.anim(520, t => { d.t = yon > 0 ? io2(t) : 1 - io2(t); })); if (i < adet - 1) await this.anim(75, () => {});
    }
    titre(10); this.olay.sayfa(this.sayfaNo());
    await Promise.all(isler); this.donus = []; this.mesgul = false; this.guncelle();
  }

  // ---- dokunma: tut-çevir, yakınlaştır, kaydır ----
  #kamera() {
    const v = this.gor, s = v.s, pw = this.cift ? this.pw * 2 : this.pw;
    const mx = Math.max(0, (pw - this.vw / s) / 2), my = Math.max(0, (this.ph - this.vh / s) / 2);
    v.x = kis(v.x, -mx, mx); v.y = kis(v.y, -my, my);
    this.kam.zoom = s; this.kam.position.x = v.x; this.kam.position.y = v.y; this.kam.updateProjectionMatrix(); this.ciz();
  }
  #zoomSifir() { this.#zoomla(1, 0, 0); }
  #zoomla(s, x, y) { const g = { ...this.gor }; this.anim(260, t => { const e = cik(t); this.gor = { s: kar(g.s, s, e), x: kar(g.x, x, e), y: kar(g.y, y, e) }; this.#kamera(); }); }
  #dokunus() {
    const p = new Map(), el = this.tuval; let bas, tut, kis2, sonDok = 0, bekle, hareket;
    const dunya = (x, y) => ({ x: this.gor.x + (x - this.vw / 2) / this.gor.s, y: this.gor.y - (y - this.vh / 2) / this.gor.s });
    const yerelX = x => x - this.vw / 2 - (this.cift ? 0 : -this.pw / 2);
    el.addEventListener('pointerdown', e => {
      if (!this.k || this.mesgul) return; el.setPointerCapture(e.pointerId); p.set(e.pointerId, e);
      if (p.size === 1) { bas = { x: e.clientX, y: e.clientY, t: e.timeStamp, g: { ...this.gor } }; hareket = false; }
      if (p.size === 2) {
        if (tut) { this.#sur(tut, tut.yon > 0 ? 0 : 1, 300); this.yaprak -= tut.yon; tut = null; }
        const [a, b] = [...p.values()]; hareket = true;
        kis2 = { u: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), s: this.gor.s, d: dunya((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) };
      }
    });
    el.addEventListener('pointermove', e => {
      if (!p.has(e.pointerId)) return; p.set(e.pointerId, e);
      if (p.size === 2 && kis2) {
        const [a, b] = [...p.values()], ox = (a.clientX + b.clientX) / 2, oy = (a.clientY + b.clientY) / 2;
        const s = kis(kis2.s * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / kis2.u, 1, 5);
        this.gor = { s, x: kis2.d.x - (ox - this.vw / 2) / s, y: kis2.d.y + (oy - this.vh / 2) / s }; this.#kamera(); return;
      }
      if (!bas || p.size !== 1 || kis2) return;
      const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
      if (!hareket && Math.hypot(dx, dy) > 8) {
        hareket = true;
        if (this.gor.s <= 1.01 && Math.abs(dx) > Math.abs(dy) * .8) {
          const yon = dx < 0 ? 1 : -1; this.#bitir();
          if (yon > 0 ? this.yaprak < this.sonYaprak() : this.yaprak > 0) {
            const ry = kis((bas.y - this.vh / 2) / (this.ph / 2), -1, 1); // tutulan köşe önce kalkar
            tut = { n: yon > 0 ? this.yaprak : this.yaprak - 1, t: yon > 0 ? 0 : 1, yon, egim: ry * .55, kal: .13, g: 0, elde: true, kay: 0, sx: e.clientX, st: e.timeStamp, v: 0 };
            this.donus.push(tut); this.yaprak += yon; this.guncelle(); sayfaSesi({ guc: .3, hiz: .85 });
          } else this.#zipla(yon);
        }
      }
      if (tut) {
        const dt = Math.max(1, e.timeStamp - tut.st); tut.v = tut.v * .6 + .4 * (e.clientX - tut.sx) / dt; tut.sx = e.clientX; tut.st = e.timeStamp;
        // Parmak mesafesini sayfanın bütün yoluna yay ki tek elle rahat çevrilsin
        const yol = this.cift ? 1 : 1.75;
        const x = tut.yon > 0 ? this.pw + dx * yol : -this.pw + dx * yol; tut.t = this.#tBul(kis(x, -this.pw, this.pw), tut.kal); this.ciz();
      } else if (this.gor.s > 1.01) { this.gor = { s: bas.g.s, x: bas.g.x - dx / bas.g.s, y: bas.g.y + dy / bas.g.s }; this.#kamera(); }
    });
    const bitir = e => {
      if (!p.has(e.pointerId)) return; p.delete(e.pointerId);
      if (kis2) { if (!p.size) { kis2 = null; if (this.gor.s < 1.08) this.#zoomSifir(); } return; }
      if (tut) {
        const tam = tut.yon > 0 ? (tut.v < -.25 || (tut.t > .38 && tut.v < .25)) : (tut.v > .25 || (tut.t < .62 && tut.v > -.25));
        const d = tut; tut = null;
        if (tam) { this.#sur(d, d.yon > 0 ? 1 : 0, 520); sayfaSesi({ guc: .75, yon: d.yon * .25 }); titre(8); }
        else { this.yaprak -= d.yon; this.#sur(d, d.yon > 0 ? 0 : 1, 420); }
        this.olay.sayfa(this.sayfaNo()); return;
      }
      if (!hareket && e.type === 'pointerup' && e.timeStamp - bas.t < 400) {
        const x = e.clientX / this.vw, simdi = e.timeStamp;
        if (this.gor.s <= 1.01 && x > .76) return void this.cevir(1);
        if (this.gor.s <= 1.01 && x < .24) return void this.cevir(-1);
        if (simdi - sonDok < 280) { clearTimeout(bekle); sonDok = 0; if (this.gor.s > 1.01) this.#zoomSifir(); else { const d = dunya(e.clientX, e.clientY), s = 2.3; this.#zoomla(s, d.x * (1 - 1 / s) , d.y * (1 - 1 / s)); } }
        else { sonDok = simdi; bekle = setTimeout(() => this.olay.dokun(), 285); }
      }
    };
    el.addEventListener('pointerup', bitir); el.addEventListener('pointercancel', bitir);
  }
}
