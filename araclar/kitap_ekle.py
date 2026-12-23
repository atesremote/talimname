#!/usr/bin/env python3
"""yeni-kitaplar/ içindeki PDF'leri kitaplığa ekler, sürümü yükseltir.
Kullanım: kitap_ekle.py [--sil "Kitap Adı"]   Kitabın adı PDF'in dosya adıdır; aynı adlı kitap yenilenir."""
import json, os, re, shutil, subprocess, sys, unicodedata
from pathlib import Path
KOK = Path(__file__).resolve().parent.parent
YENI, KAYNAK, HEDEF = KOK / "yeni-kitaplar", KOK / "kaynak", KOK / "web" / "kitaplik"
RENK = ["#46502b", "#3b2a4d", "#5a2a22", "#23405a", "#3f4a5a", "#5b4a1f", "#1f4d46", "#4a2338"]
oku = lambda y: json.loads(y.read_text(encoding="utf-8"))
def kimlik(ad):
    t = unicodedata.normalize("NFC", ad).replace("I", "ı").replace("İ", "i").lower().translate(str.maketrans("çğıöşüâîû", "cgiosuaiu"))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60]
def yaz_liste(l): (KAYNAK / "kitaplar.json").write_text(json.dumps(l, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
def rapor(s):
    print(s)
    if os.environ.get("GITHUB_STEP_SUMMARY"): open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(s + "\n\n")

def main():
    sil = sys.argv[2].strip() if len(sys.argv) > 2 and sys.argv[1] == "--sil" else ""
    liste, degisen = oku(KAYNAK / "kitaplar.json"), []
    if sil:
        k = next((k for k in liste if kimlik(k["ad"]) == kimlik(sil) or k["id"] == kimlik(sil)), None)
        if not k: rapor(f"❌ \"{sil}\" adında kitap yok. Kitaplar: " + ", ".join(x["ad"] for x in liste)); return 1
        liste.remove(k); yaz_liste(liste); shutil.rmtree(HEDEF / k["id"], ignore_errors=True); (KAYNAK / k["dosya"]).unlink(missing_ok=True)
        y = HEDEF / "kitaplik.json"; y.write_text(json.dumps([x for x in oku(y) if x["id"] != k["id"]], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        degisen.append(f"Kaldırıldı: {k['ad']}"); rapor(f"✅ {k['ad']} kaldırıldı")
    else:
        for pdf in sorted(p for p in YENI.iterdir() if p.suffix.lower() == ".pdf"):
            ad = re.sub(r"[\s_]+", " ", unicodedata.normalize("NFC", pdf.stem)).strip(); no = kimlik(ad)
            eski = next((k for k in liste if k["id"] == no or kimlik(k["ad"]) == no), None)
            deneme = {**(eski or {"id": no, "ad": ad, "renk": RENK[len(liste) % len(RENK)]}), "dosya": f"{no}-yeni.pdf"}
            deneme.pop("sayfalar", None); deneme.pop("unlem_i", None)
            yeni_liste = [deneme if k is eski else k for k in liste] if eski else liste + [deneme]
            hedef = KAYNAK / deneme["dosya"]; ilk = (HEDEF / "kitaplik.json").read_bytes(); yedek = KOK / ".yedek"
            if (HEDEF / deneme["id"]).exists(): shutil.copytree(HEDEF / deneme["id"], yedek)
            shutil.move(pdf, hedef); yaz_liste(yeni_liste)
            r = subprocess.run([sys.executable, str(KOK / "araclar" / "kitaplik_olustur.py"), deneme["id"]], capture_output=True, text=True)
            satir = next((s for s in r.stdout.splitlines() if s[:2] in ("+ ", "- ")), "")
            if r.returncode == 0 and satir.startswith("+ "):
                if eski and eski["dosya"] != deneme["dosya"]: (KAYNAK / eski["dosya"]).unlink(missing_ok=True)
                liste = yeni_liste; degisen.append(("Yenilendi: " if eski else "Yeni kitap: ") + deneme["ad"]); rapor(f"✅ {satir[2:]}")
            else:  # eski hâline dön
                hedef.unlink(missing_ok=True); yaz_liste(liste); (HEDEF / "kitaplik.json").write_bytes(ilk); shutil.rmtree(HEDEF / deneme["id"], ignore_errors=True)
                if yedek.exists(): shutil.move(yedek, HEDEF / deneme["id"])
                if not satir: print(r.stderr[-1500:])
                rapor(f"❌ {ad}: " + (satir.split(": ", 1)[-1] if satir else "PDF açılamadı ya da bozuk"))
            shutil.rmtree(yedek, ignore_errors=True)
    if degisen:
        s = [int(x) for x in oku(KOK / "package.json")["version"].split(".")]
        try: y = [int(x) for x in os.environ.get("SON_SURUM", "").lstrip("v").split(".")]; s = max(s, y) if len(y) == 3 else s
        except ValueError: pass
        s = [s[0], s[1], s[2] + 1] if s[2] < 99 else [s[0], s[1] + 1, 0]; v = ".".join(map(str, s))
        for f in ("package.json", "package-lock.json"):
            p = KOK / f; d = oku(p); d["version"] = v
            if "packages" in d: d["packages"][""]["version"] = v
            p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (KOK / "YENILIKLER.md").write_text("".join(f"- {x}\n" for x in degisen), encoding="utf-8"); rapor(f"Yeni sürüm: {v}")
    if os.environ.get("GITHUB_OUTPUT"): open(os.environ["GITHUB_OUTPUT"], "a").write(f"degisti={int(bool(degisen))}\n")
    return 0
if __name__ == "__main__": sys.exit(main())
