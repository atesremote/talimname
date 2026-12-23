"""Sanal telefonda uçtan uca deneme: açılış, model indirme, soru cevaplama, fotoğraftan yazı okuma."""
import json, os, subprocess, sys, time, urllib.request
import websocket
D = sys.argv[1]; os.makedirs(D, exist_ok=True); L = open(f"{D}/emulator.txt", "w"); P = "com.atesremote.talimname"
def yaz(*a): print(*a, flush=True); print(*a, file=L, flush=True)
def adb(*a, **k): return subprocess.run(["adb", *a], capture_output=True, timeout=300, **k)
def ekran(ad): open(f"{D}/{ad}.png", "wb").write(adb("exec-out", "screencap", "-p").stdout)
def baglan():
    for _ in range(60):
        pid = adb("shell", "pidof", P).stdout.decode().strip()
        if pid:
            adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid}")
            try:
                s = [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=5)) if "index.html" in x["url"]]
                if s: return websocket.create_connection(s[0]["webSocketDebuggerUrl"], suppress_origin=True, timeout=120)
            except Exception: pass
        time.sleep(2)
    raise SystemExit("WebView'e bağlanılamadı")
n = 0
def js(k):
    global n; n += 1
    W.send(json.dumps({"id": n, "method": "Runtime.evaluate", "params": {"expression": k, "returnByValue": True, "awaitPromise": True}}))
    while True:
        r = json.loads(W.recv())
        if r.get("id") == n:
            if "error" in r or "exceptionDetails" in r["result"]: yaz("JS:", k[:90], json.dumps(r, ensure_ascii=False)[:600]); return None
            return r["result"]["result"].get("value")
def bekle(k, sn, ara=1):
    t = time.time()
    while time.time() - t < sn:
        if js(k): return round(time.time() - t)
        time.sleep(ara)
    return None
try:
    adb("shell", "am", "start", "-n", f"{P}/.AnaEkran"); W = baglan()
    yaz("açılış sn", bekle("window.__uyg&&document.body.dataset.ekran=='giris'", 120)); time.sleep(2); ekran("1-giris")
    js("__uyg.anaEkran()"); time.sleep(2); ekran("2-ana"); yaz("durum", js("Yerel.zekaDurum()"))
    adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1"); r = json.loads(js("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2,devicePixelRatio])(document.querySelector('#ara').getBoundingClientRect()))"))
    adb("shell", "input", "tap", str(int(r[0] * r[2])), str(int(r[1] * r[2]))); time.sleep(4); ekran("2b-klavye"); yaz("klavye", js("document.body.className+' '+getComputedStyle(document.querySelector('#zekaAlt')).visibility+' '+getComputedStyle(document.documentElement).getPropertyValue('--alt')")); adb("shell", "input", "keyevent", "4"); time.sleep(2); ekran("2c-kapali")
    # kamera: yazı okuma
    adb("push", sys.argv[2], "/data/local/tmp/foto.jpg"); adb("shell", "chmod 644 /data/local/tmp/foto.jpg")
    yaz("kopya", adb("shell", f"run-as {P} sh -c 'cat /data/local/tmp/foto.jpg > cache/foto.jpg; ls -la cache/foto.jpg'").stdout.decode())
    js("__uyg.kirpAc()"); time.sleep(3); ekran("3-kirp"); js("document.querySelector('#kirpOku').click()")
    yaz("okuma sn", bekle("!document.querySelector('#metinAdim').hidden", 60)); yaz("OCR:\n" + str(js("document.querySelector('#fotoYazi').value"))); time.sleep(1); ekran("4-metin")
    js("document.querySelector('#metinGeri').click();document.querySelector('#kirpVazgec').click()")
    js("document.querySelector('#kamera').click()"); time.sleep(6); ekran("5-kamera"); yaz("öndeki", adb("shell", "dumpsys activity activities | grep -m1 -i topResumed").stdout.decode().strip())
    adb("shell", "input", "keyevent", "4"); time.sleep(2); adb("shell", "am", "start", "-n", f"{P}/.AnaEkran"); time.sleep(2)
    # model
    js("Yerel.zekaIndir(true);zekaDurum()"); time.sleep(20); ekran("6-iniyor"); js("document.querySelector('#zekaAlt').click()"); time.sleep(2); ekran("7-pencere"); js("document.querySelector('#zekaKapat').click()")
    t = time.time(); son = None
    while time.time() - t < 1500:
        d = json.loads(js("Yerel.zekaDurum()")); o = (d["durum"], int((d.get("inen", 0) or 0) / 2.6e8))
        if o != son: yaz(round(time.time() - t), "sn", {k: d.get(k) for k in ("durum", "inen", "yuzde", "hata", "wifi")}); son = o
        if d["durum"] in ("hazir", "yok"): break
        time.sleep(3)
    js("zekaDurum()"); time.sleep(2); ekran("8-hazir")
    for i, q in enumerate(["amir kime denir", "kolu kopan arkadaşıma ne yapmalıyım"]):
        js(f"(()=>{{const g=document.querySelector('#ara');g.value={json.dumps(q)};g.dispatchEvent(new Event('input'))}})()"); time.sleep(2)
        if i == 0: ekran("9-sor")
        js("document.querySelector('#araForm').requestSubmit()")
        yaz(q, "→ sn", bekle("__uyg.cevap&&__uyg.cevap.bitti", 420, 3)); yaz(js("document.querySelector('.cevapKart')?.innerText")); time.sleep(1); ekran(f"cevap-{i}")
    if not js("!!(__uyg.cevap&&__uyg.cevap.bitti)"):
        adb('root'); time.sleep(4); pid = adb('shell', 'pidof', P).stdout.decode().strip(); adb('shell', 'debuggerd', '-b', pid); yaz(adb('shell', f'debuggerd -b {pid} | grep -A22 -iE "pool-|litert" | head -120').stdout.decode()); raise SystemExit('cevap gelmedi')
    js("window.fotoMetin('7) Astının ve maiyetinin üstünde emretmek\\nsalahiyetini haiz kimseye ne denir?\\nA) Üst\\nB) Ast\\nC) Amir\\nD) Kıta');document.querySelector('#metinTamam').click()")
    yaz("şıklı → sn", bekle("__uyg.cevap&&__uyg.cevap.bitti", 420, 3)); yaz(js("document.querySelector('.cevapKart')?.innerText")); time.sleep(1); ekran("cevap-foto")
    js("document.querySelector('.kaynakS').click()"); yaz("kitap", bekle("!document.querySelector('#tuval').hidden&&!__uyg.okur.mesgul", 200)); time.sleep(3); ekran("kitap")
except BaseException:
    import traceback; yaz(traceback.format_exc()); ekran('hata'); raise
finally:
    lg = adb("logcat", "-d").stdout.decode(errors="replace").splitlines()
    open(f"{D}/logcat.txt", "w").write("\n".join([x for x in lg if any(k in x for k in ("AndroidRuntime", "FATAL", "litert", "LiteRt", "chromium", "Talimname"))][-400:])); L.close()
