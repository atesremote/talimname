"""Gerçek modele sorar. Kullanım: model_testi.py model.litertlm girdi.json cikti.json [rapor.md] [dusun]"""
import json, os, re, sys, time
import litert_lm
from litert_lm import SamplerConfig
m, giris, cikis = sys.argv[1:4]; rapor = sys.argv[4] if len(sys.argv) > 4 else None; dusun = "dusun" in sys.argv[5:]
os.makedirs("/tmp/lmcache", exist_ok=True)
def metin(r):
    c = r.get("content", r) if isinstance(r, dict) else getattr(r, "contents", r); c = getattr(c, "contents", c)
    if isinstance(c, str): return c
    return "".join(x.get("text", "") if isinstance(x, dict) else getattr(x, "text", str(x)) for x in c) if isinstance(c, (list, tuple)) else str(c)
S = json.load(open(giris)); out = []; ham = []; ok = 0
with litert_lm.Engine(m, max_num_tokens=8192, cache_dir="/tmp/lmcache") as E:
    for i in S:
        t = time.time(); ek = {}
        if i.get('ek'): ham.append({'soru': i['soru'], 'cevap': 'BULUNAMADI', 'pasaj': []}); ok += 1; out.append(f"OK (uygulama) {i['soru']}\n"); continue  # uygulama modele sormadan 'geçmiyor' der
        if dusun: ek["thinking_config"] = litert_lm.ThinkingConfig(True, 400)
        with E.create_conversation(messages=[{"role": "system", "content": i["yonerge"]}], sampler_config=SamplerConfig(top_k=1, top_p=1.0, temperature=0.0, seed=0), max_output_tokens=900 if dusun else 450, **ek) as c:
            y = metin(c.send_message(i["istem"]))
        ham.append({"soru": i["soru"], "cevap": y, "pasaj": i.get("pasaj", [])})
        if "bekle" in i:
            iyi = bool(re.search(i["bekle"], y, re.I)); ok += iyi
            out.append(f"{'OK' if iyi else 'XX'} ({time.time()-t:.0f}s) {i['soru']}\n   ara: {' | '.join(i['ek'])}\n   kaynak: {', '.join(i['kaynak'])}\n   → {y}\n"); print(out[-1], flush=True)
json.dump(ham, open(cikis, "w"), ensure_ascii=False)
if rapor: open(rapor, "w").write("\n".join(out + [f"{ok}/{len(S)}\n"]))
