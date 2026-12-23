"""Gerçek modele Türkçe soru sorar. Kullanım: model_testi.py model.litertlm istemler.json cikti.md"""
import json, re, sys, time
import litert_lm
from litert_lm import SamplerConfig
m, giris, cikis = sys.argv[1:]
import os; os.makedirs("/tmp/lmcache", exist_ok=True)
E = litert_lm.Engine(m, max_num_tokens=4096, cache_dir="/tmp/lmcache")
def metin(r):
    if isinstance(r, dict): c = r.get("content", r)
    else: c = getattr(r, "contents", r); c = getattr(c, "contents", c)
    if isinstance(c, str): return c
    return "".join(x.get("text", "") if isinstance(x, dict) else getattr(x, "text", str(x)) for x in c) if isinstance(c, (list, tuple)) else str(c)
ok = 0; S = json.load(open(giris)); out = []; ham = []
with E:
    for i in S:
        t = time.time()
        with E.create_conversation(messages=[{"role": "system", "content": i["yonerge"]}], sampler_config=SamplerConfig(top_k=1, top_p=1.0, temperature=0.0, seed=0), max_output_tokens=400) as c:
            y = metin(c.send_message(i["istem"]))
        iyi = bool(re.search(i["bekle"], y, re.I)); ok += iyi; ham.append({"soru": i["soru"], "cevap": y, "pasaj": i["pasaj"]})
        out.append(f"{'OK' if iyi else 'XX'} ({time.time()-t:.0f}s) {i['soru']}\n   kaynak: {', '.join(i['kaynak'])}\n   → {y}\n"); print(out[-1], flush=True)
out.append(f"{ok}/{len(S)}")
open(cikis, "w").write("\n".join(out)); json.dump(ham, open(cikis + ".json", "w"), ensure_ascii=False)
