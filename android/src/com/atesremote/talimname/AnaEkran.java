package com.atesremote.talimname;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public class AnaEkran extends Activity {
    private static final String KOK = "https://appassets.androidplatform.net/";
    /** Güncelleme yalnızca bu depodan indirilir. */
    private static final String DEPO = "https://github.com/atesremote/talimname/releases/download/";
    private WebView web;
    private boolean kurulumBekliyor, indiriliyor;
    private int ust, alt;
    private Zeka zeka;
    private Kamera kamera;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        if (Build.VERSION.SDK_INT >= 28) try { // kamera çentiğinin altına da çiz
            WindowManager.LayoutParams p = getWindow().getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            getWindow().setAttributes(p);
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 29) try {
            getWindow().getClass().getMethod("setNavigationBarContrastEnforced", boolean.class).invoke(getWindow(), false);
        } catch (Exception ignored) { }

        Zeka.Bildir bildir = new Zeka.Bildir() { @Override public void js(String k) { AnaEkran.this.js(k); } };
        zeka = new Zeka(getApplicationContext(), bildir);
        kamera = new Kamera(this, bildir);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(0x3a, 0x07, 0x11));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        WebSettings a = web.getSettings();
        a.setJavaScriptEnabled(true);
        a.setDomStorageEnabled(true);
        a.setMediaPlaybackRequiresUserGesture(false);
        a.setAllowFileAccess(false);
        a.setAllowContentAccess(false);
        a.setTextZoom(100);
        web.addJavascriptInterface(new Kopru(), "Yerel");
        web.setWebViewClient(new Istemci());
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets w) {
                float d = getResources().getDisplayMetrics().density;
                ust = Math.round(w.getSystemWindowInsetTop() / d);
                alt = Math.round(w.getSystemWindowInsetBottom() / d); // klavye dahil
                kenarBildir();
                return w.consumeSystemWindowInsets();
            }
        });
        setContentView(web);
        web.loadUrl(KOK + "index.html");
    }

    private void kenarBildir() { js("window.kenar&&kenar(" + ust + "," + alt + ")"); }
    private void js(final String s) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(s, null); } });
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.geriBas?geriBas():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String s) { if (!"true".equals(s)) moveTaskToBack(true); }
        });
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() {
        super.onResume(); web.onResume();
        if (kurulumBekliyor && kurabilir()) { kurulumBekliyor = false; kur(); }
    }
    @Override protected void onDestroy() { WebView w = web; web = null; w.destroy(); zeka.belleBosalt(); super.onDestroy(); }
    @Override public void onTrimMemory(int s) { super.onTrimMemory(s); if (s >= TRIM_MEMORY_BACKGROUND && zeka != null) zeka.belleBosalt(); }
    @Override protected void onActivityResult(int kod, int sonuc, Intent i) { if (kod == Kamera.KOD) kamera.geldi(sonuc == RESULT_OK); else super.onActivityResult(kod, sonuc, i); }

    /** Uygulama dosyalarını APK içinden sunar. */
    private class Istemci extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (!u.startsWith(KOK)) return null;
            String yol = r.getUrl().getPath().substring(1);
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            try {
                InputStream in = yol.equals("foto.jpg") ? new java.io.FileInputStream(Kamera.foto(AnaEkran.this)) : getAssets().open(yol);
                return new WebResourceResponse(tur(yol), metin(yol) ? "utf-8" : null, 200, "OK", h, in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Yok", Collections.<String, String>emptyMap(), null);
            }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return !u.startsWith(KOK); }
        @Override public void onPageFinished(WebView v, String u) { kenarBildir(); }
    }
    private static boolean metin(String y) { return y.endsWith(".html") || y.endsWith(".js") || y.endsWith(".css") || y.endsWith(".json"); }
    private static String tur(String y) {
        if (y.endsWith(".html")) return "text/html";
        if (y.endsWith(".js")) return "text/javascript";
        if (y.endsWith(".css")) return "text/css";
        if (y.endsWith(".json")) return "application/json";
        if (y.endsWith(".webp")) return "image/webp";
        if (y.endsWith(".jpg")) return "image/jpeg";
        if (y.endsWith(".png")) return "image/png";
        if (y.endsWith(".woff2")) return "font/woff2";
        if (y.endsWith(".ogg")) return "audio/ogg";
        return "application/octet-stream";
    }

    public class Kopru {
        @JavascriptInterface public void titre(int ms) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) v.vibrate(Math.max(1, Math.min(ms, 60)));
        }
        @JavascriptInterface public String zekaDurum() { return zeka.durum(); }
        @JavascriptInterface public void zekaIndir(boolean mobil) { zeka.indir(mobil); }
        @JavascriptInterface public void zekaIptal() { zeka.iptal(); }
        @JavascriptInterface public void zekaSil() { zeka.sil(); }
        @JavascriptInterface public void zekaSor(int no, String yonerge, String istem) { zeka.sor(no, yonerge, istem); }
        @JavascriptInterface public void zekaDurdur() { zeka.durdur(); }
        @JavascriptInterface public void fotoCek() { runOnUiThread(new Runnable() { @Override public void run() { kamera.cek(); } }); }
        @JavascriptInterface public void fotoOku(double x0, double y0, double x1, double y1) { kamera.oku(x0, y0, x1, y1); }
        /** Kamera açıkken sistem uygulamayı kapattıysa bekleyen fotoğrafı bir kez bildirir. */
        @JavascriptInterface public boolean fotoBekliyor() {
            boolean v = getSharedPreferences("foto", 0).getBoolean("bekliyor", false);
            if (v) getSharedPreferences("foto", 0).edit().putBoolean("bekliyor", false).apply();
            return v;
        }
        @JavascriptInterface public void guncelle(final String adres) {
            if (indiriliyor) return;
            if (!adres.startsWith(DEPO)) { bitti("Güncelleme adresi tanınmadı."); return; }
            indiriliyor = true;
            new Thread(new Runnable() { @Override public void run() { indir(adres); indiriliyor = false; } }).start();
        }
    }
    private void bitti(String hata) { js("indirmeBitti(" + (hata == null ? "null" : "'" + hata + "'") + ")"); }

    private void indir(String adres) {
        File gecici = new File(getCacheDir(), "guncelleme.tmp"), son = new File(getCacheDir(), "guncelleme.apk");
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(adres).openConnection();
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) throw new IOException();
            long boy = c.getContentLength(), top = 0; int once = -1;
            InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(gecici);
            try {
                byte[] t = new byte[65536]; int n;
                while ((n = in.read(t)) > 0) {
                    out.write(t, 0, n); top += n;
                    int y = boy > 0 ? (int) (top * 100 / boy) : 0;
                    if (y != once) { once = y; js("indirme(" + y + ")"); }
                }
            } finally { out.close(); in.close(); }
            if (boy > 0 && top != boy) throw new IOException();
        } catch (Exception e) { bitti("İndirme tamamlanamadı. Bağlantını kontrol edip yeniden dene."); return; }
        PackageInfo yeni = getPackageManager().getPackageArchiveInfo(gecici.getPath(), 0);
        try {
            if (yeni == null || !getPackageName().equals(yeni.packageName)
                    || yeni.versionCode <= getPackageManager().getPackageInfo(getPackageName(), 0).versionCode) {
                gecici.delete(); bitti("İndirilen dosya bu uygulamanın yeni sürümü değil."); return;
            }
        } catch (Exception e) { bitti("Güncelleme okunamadı."); return; }
        son.delete();
        if (!gecici.renameTo(son)) { bitti("Güncelleme kaydedilemedi."); return; }
        bitti(null);
        runOnUiThread(new Runnable() { @Override public void run() {
            if (kurabilir()) { kur(); return; }
            kurulumBekliyor = true; // izin verilip dönülünce onResume kurar
            startActivity(new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + getPackageName())));
        } });
    }
    private boolean kurabilir() {
        if (Build.VERSION.SDK_INT < 26) return true;
        try { return (Boolean) getPackageManager().getClass().getMethod("canRequestPackageInstalls").invoke(getPackageManager()); }
        catch (Exception e) { return true; }
    }
    private void kur() {
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(Uri.parse("content://com.atesremote.talimname.apk/guncelleme.apk"), ApkSaglayici.TUR);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
    }
}
