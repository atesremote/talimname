#!/usr/bin/env python3
"""kaynak/ içindeki PDF'leri uygulama kitaplığına (web/kitaplik) çevirir.

Kullanım: python3 araclar/kitaplik_olustur.py
Gerekenler: poppler-utils, tesseract-ocr-tur, Pillow
Yeni kitap: PDF'i kaynak/ içine koy, kaynak/kitaplar.json'a bir satır ekle.
Sayfasında gizlilik derecesi (HİZMETE ÖZEL, GİZLİ...) yazan belge kitaplığa alınmaz.
"""
import io, json, re, shutil, subprocess, sys, tempfile, html
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops

KOK = Path(__file__).resolve().parent.parent
KAYNAK, HEDEF = KOK / "kaynak", KOK / "web" / "kitaplik"
GEN = 1600  # sayfa görselinin kısa kenarı

def damgali(kelimeler):
    d = " ".join(kelimeler).replace("İ", "i").replace("I", "ı").lower().replace("ı", "i")
    # Damga ya büyük harfli başlık/altlık ya da OCR'da bozulmuş hâlidir
    return bool(re.search(r"hi[zi]mete [oö]zel", d)) or bool(
        re.search(r"(^|\s)(ÇOK GİZLİ|GİZLİ|ÖZEL)$", " ".join(kelimeler).strip()))

def muhafazali(kelimeler):  # "Yayım ve Muhafaza Talimatı": yetkisiz kişilere verilemeyecek yayın
    d = " ".join(kelimeler).lower()
    return "kilitli dolaplarda" in d or bool(re.search(r"(kuvvetleri haricinde kullanılamaz|ast\s+kademelere\s+yayımlanmayacak)", d))

def metin_katmani(pdf):
    out = subprocess.run(["pdftotext", "-bbox", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
    sayfalar = []
    for m in re.finditer(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', out, re.S):
        w, h = float(m[1]), float(m[2])
        ks = []
        for k in re.finditer(r'<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">(.*?)</word>', m[3], re.S):
            t = re.sub(r"\s+", "", html.unescape(k[5]))
            if t:
                b = [float(k[1]) / w, float(k[2]) / h, float(k[3]) / w, float(k[4]) / h]
                ks.append((t, [round(v * 1000, 1) for v in b]))
        sayfalar.append((w, h, ks))
    return sayfalar

def ocr(png):
    out = subprocess.run(["tesseract", str(png), "-", "-l", "tur", "tsv"], capture_output=True, text=True).stdout
    w, h = Image.open(png).size
    ks = []
    for s in out.splitlines()[1:]:
        a = s.split("\t")
        if len(a) == 12 and a[11].strip() and float(a[10]) > 35:
            x, y, ww, hh = map(int, a[6:10])
            ks.append((a[11].strip(), [round(x / w * 1000), round(y / h * 1000), round((x + ww) / w * 1000), round((y + hh) / h * 1000)]))
    return ks

def isle(k, tmp):
    pdf = KAYNAK / k["dosya"]
    if not pdf.exists() or pdf.stat().st_size == 0:
        return None, "dosya yok ya da boş (0 bayt)"
    katman = metin_katmani(pdf)
    d = tmp / k["id"]; d.mkdir()
    # Ortak içerik alanı: boş kenarlar kırpılır, telefonda yazı büyür
    subprocess.run(["pdftoppm", "-gray", "-r", "36", str(pdf), str(d / "k")], check=True)
    kut = []
    for f in sorted(d.glob("k*.pgm")):
        im = Image.open(f).point(lambda v: 255 if v < 215 else 0); b = im.getbbox()
        if b: kut.append((b[0] / im.width, b[1] / im.height, b[2] / im.width, b[3] / im.height))
    x0, y0, x1, y1 = (min(k_[0] for k_ in kut), min(k_[1] for k_ in kut), max(k_[2] for k_ in kut), max(k_[3] for k_ in kut)) if kut else (0, 0, 1, 1)
    w0, h0 = katman[0][0], katman[0][1]; pay = .045
    x0, x1 = max(0, x0 - pay), min(1, x1 + pay); y0, y1 = max(0, y0 - pay * w0 / h0), min(1, y1 + pay * w0 / h0)
    if w0 <= h0:  # içerik dar bir şeritse sayfa kitap oranında kalsın
        eksik = max(0, .66 * (y1 - y0) * h0 / w0 - (x1 - x0))
        x0 = max(0, x0 - eksik / 2); x1 = min(1, x0 + max(x1 - x0, .66 * (y1 - y0) * h0 / w0))
    kisa = min((x1 - x0) * w0, (y1 - y0) * h0); dpi = GEN / kisa * 72; o = dpi / 72
    subprocess.run(["pdftoppm", "-png", "-r", f"{dpi:.3f}", "-x", str(int(x0 * w0 * o)), "-y", str(int(y0 * h0 * o)),
                    "-W", str(int((x1 - x0) * w0 * o)), "-H", str(int((y1 - y0) * h0 * o)), str(pdf), str(d / "s")], check=True)
    def cevir(b):
        return [max(0, min(1000, round((v / 1000 - a) / (z - a) * 1000))) for v, a, z in ((b[0], x0, x1), (b[1], y0, y1), (b[2], x0, x1), (b[3], y0, y1))]
    pngler = sorted(d.glob("s*.png"))
    if k.get("sayfalar"):
        pngler = [pngler[i - 1] for i in k["sayfalar"]]; katman = [katman[i - 1] for i in k["sayfalar"]]
    def bir(i):
        ks = [(t, cevir(b)) for t, b in katman[i][2] if x0 <= (b[0] + b[2]) / 2000 <= x1 and y0 <= (b[1] + b[3]) / 2000 <= y1]
        if sum(len(t) for t, _ in ks) < 25:
            ks = ocr(pngler[i])
            yan = pngler[i].with_suffix(".yan.tif")  # yan taranmış sayfadaki damgayı da yakala
            for aci in (90, 270):
                Image.open(pngler[i]).convert("L").rotate(aci, expand=True).save(yan)
                if damgali([t for t, _ in ocr(yan)]): ks.append(("HİZMETE", [0, 0, 1, 1])); ks.append(("ÖZEL", [0, 0, 1, 1]))
        if k.get("unlem_i"):  # bu PDF'in yazı tipinde "i" harfi "!" olarak kodlanmış
            ks = [(re.sub(r"!", "i", t) if re.search(r"\w", t) else t, b) for t, b in ks]
        return ks
    with ThreadPoolExecutor() as ex:
        kelimeler = list(ex.map(bir, range(len(pngler))))
    n = sum(damgali([t for t, _ in ks]) for ks in kelimeler)
    if n:
        return None, f"{n} sayfasında gizlilik derecesi var, alınmadı"
    if any(muhafazali([t for t, _ in ks]) for ks in kelimeler):
        return None, "yayım ve muhafaza talimatı dağıtımı sınırlıyor, alınmadı"
    cik = HEDEF / k["id"]; cik.mkdir(parents=True)
    def yaz(i):
        im = Image.open(pngler[i]).convert("RGB")
        yol = cik / f"{i+1}.webp"
        # Renksiz sayfa: 16 gri ton, kayıpsız (keskin ve küçük). Renkli ya da taranmış sayfa: kayıplı
        r, g, b = im.resize((im.width // 4, im.height // 4)).split()
        renk = max(ImageChops.difference(r, g).getextrema()[1], ImageChops.difference(g, b).getextrema()[1])
        im.save(yol, quality=66, method=5)
        if renk < 12:
            t = io.BytesIO(); im.convert("L").point(lambda v: round(v / 17) * 17).convert("RGB").save(t, "WEBP", lossless=True, method=4)
            if t.tell() < yol.stat().st_size: yol.write_bytes(t.getvalue())
        (cik / f"{i+1}.json").write_text(json.dumps([b for _, b in kelimeler[i]], separators=(",", ":")))
        return im.size
    with ThreadPoolExecutor() as ex:
        boy = list(ex.map(yaz, range(len(pngler))))
    return {"id": k["id"], "ad": k["ad"], "kod": k.get("kod", ""), "diger": k.get("diger", ""), "renk": k["renk"], **({"soru": True} if k.get("soru") else {}),
            "oran": round(boy[0][0] / boy[0][1], 4), "sayfa": len(pngler),
            "metin": [" ".join(t for t, _ in ks) for ks in kelimeler]}, f"{len(pngler)} sayfa"

def main():
    liste = json.loads((KAYNAK / "kitaplar.json").read_text(encoding="utf-8"))
    yalniz = set(sys.argv[1:])  # kitap adı verilirse yalnızca onlar yenilenir
    eski = {k["id"]: k for k in json.loads((HEDEF / "kitaplik.json").read_text(encoding="utf-8"))} if yalniz else {}
    if yalniz:
        for x in yalniz & {k["id"] for k in liste}: shutil.rmtree(HEDEF / x, ignore_errors=True)
    else: shutil.rmtree(HEDEF, ignore_errors=True)
    HEDEF.mkdir(parents=True, exist_ok=True)
    sonuc = []
    with tempfile.TemporaryDirectory() as t:
        for k in liste:
            if yalniz and k["id"] not in yalniz:
                sonuc.append(eski[k["id"]]); continue
            kitap, not_ = isle(k, Path(t))
            print(("+ " if kitap else "- ") + k["ad"] + ": " + not_)
            if kitap: sonuc.append(kitap)
    (HEDEF / "kitaplik.json").write_text(json.dumps(sonuc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return 0 if sonuc else 1

if __name__ == "__main__":
    sys.exit(main())
