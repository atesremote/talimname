import json, sys, numpy as np
from vektor_uret import vek
from litert_lm import EmbeddingEngine
m, p, s, d = sys.argv[1:]; P = json.load(open(p)); S = json.load(open(s))
with EmbeddingEngine(m) as E:
    for ad, b, q in (("yeni", "task: search result | text: ", "task: search query | text: "), ("eski", "title: none | text: ", "task: search result | query: ")):
        np.save(f"{d}/p-{ad}.npy", vek(E, P, b, 768).astype(np.float16)); np.save(f"{d}/s-{ad}.npy", vek(E, S, q, 768).astype(np.float32))
