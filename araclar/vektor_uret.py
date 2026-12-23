"""Kitap parçalarının anlam vektörleri. Kullanım: vektor_uret.py model.litertlm parcalar.json cikti.bin [sorular.json sorular.npy]
Biçim: N x 256, int8, birim uzunluk x 127."""
import json, sys
import numpy as np
from litert_lm import EmbeddingEngine
from litert_lm.embedding_engine import EmbeddingOptions
BELGE, SORU = "task: search result | text: ", "task: search query | text: "
def vek(E, L, on, boy=256):
    r = []
    for i in range(0, len(L), 16):
        r += [x.embedding for x in E.compute_embedding_batch([on + s.strip() for s in L[i:i + 16]], EmbeddingOptions(output_size=boy, normalize=True))]
        if i % 800 == 0: print(i, flush=True)
    v = np.array(r, dtype=np.float32); return v / np.linalg.norm(v, axis=1, keepdims=True)
if __name__ == "__main__":
    with EmbeddingEngine(sys.argv[1]) as E:
        v = vek(E, json.load(open(sys.argv[2])), BELGE); np.round(v * 127).astype(np.int8).tofile(sys.argv[3]); print(v.shape)
