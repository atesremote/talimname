package com.atesremote.talimname;

import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.StatFs;
import android.util.Log;
import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.Message;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;
import com.google.ai.edge.litertlm.ToolProvider;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Cihazda çalışan yapay zekâ: modelin indirilmesi, doğrulanması ve cevap üretmesi. */
class Zeka {
    static final long BOYUT = 2588147712L;
    private static final String OZET = "181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c";
    private static final String ADRES = "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/"
            + "6e5c4f1e395deb959c494953478fa5cec4b8008f/gemma-4-E2B-it.litertlm?download=true";
    private static final int EN_AZ_RAM_MB = 5200; // "6 GB" telefonların gerçekte bildirdiği alt sınır

    interface Bildir { void js(String kod); }

    private final Context c;
    private final Bildir b;
    private final SharedPreferences p;
    private final DownloadManager dm;
    private final ExecutorService is = Executors.newSingleThreadExecutor();
    private Engine motor;
    private volatile Conversation sohbet;
    private volatile int sira;
    private volatile int dogrulama = -1;
    private boolean ekranKarti;

    Zeka(Context c, Bildir b) {
        this.c = c; this.b = b;
        p = c.getSharedPreferences("zeka", Context.MODE_PRIVATE);
        dm = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
    }

    private File klasor() { return c.getExternalFilesDir("model"); }
    private File inen() { return new File(klasor(), "gemma-4-e2b.indiriliyor"); }
    private File model() { return new File(klasor(), "gemma-4-e2b.litertlm"); }
    private boolean hazir() { return klasor() != null && p.getBoolean("dogrulandi", false) && model().length() == BOYUT; }

    private long ram() {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
        return m.totalMem / 1048576;
    }

    /** Arayüzün saniyede bir okuduğu durum. */
    String durum() {
        JSONObject j = new JSONObject();
        try {
            long ram = ram();
            j.put("toplam", BOYUT);
            j.put("ram", ram);
            j.put("uygun", Build.SUPPORTED_64_BIT_ABIS.length > 0 && ram >= EN_AZ_RAM_MB && klasor() != null);
            j.put("bos", klasor() == null ? 0 : new StatFs(klasor().getPath()).getAvailableBytes());
            j.put("mobil", ((ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered());
            if (hazir()) { j.put("durum", "hazir"); return j.toString(); }
            if (dogrulama >= 0) { j.put("durum", "dogrulama"); j.put("yuzde", dogrulama); return j.toString(); }
            long id = p.getLong("is", -1);
            if (id < 0) { j.put("durum", "yok"); j.put("hata", p.getString("hata", "")); return j.toString(); }
            Cursor k = dm.query(new DownloadManager.Query().setFilterById(id));
            try {
                if (k == null || !k.moveToFirst()) { bitir(""); j.put("durum", "yok"); return j.toString(); }
                int d = k.getInt(k.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                int neden = k.getInt(k.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                j.put("inen", k.getLong(k.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
                if (d == DownloadManager.STATUS_SUCCESSFUL) { dogrula(); j.put("durum", "dogrulama"); j.put("yuzde", 0); }
                else if (d == DownloadManager.STATUS_FAILED) {
                    dm.remove(id);
                    String h = neden == DownloadManager.ERROR_INSUFFICIENT_SPACE ? "Telefonda yeterli boş alan yok." : "İndirme tamamlanamadı (" + neden + "). Yeniden dene.";
                    bitir(h); j.put("durum", "yok"); j.put("hata", h);
                } else if (d == DownloadManager.STATUS_PAUSED) {
                    j.put("durum", "bekliyor"); j.put("wifi", neden == DownloadManager.PAUSED_QUEUED_FOR_WIFI);
                } else j.put("durum", "iniyor");
            } finally { if (k != null) k.close(); }
        } catch (Exception e) { try { j.put("durum", "yok"); j.put("hata", "Durum okunamadı."); } catch (Exception ignored) { } }
        return j.toString();
    }
    private void bitir(String hata) { p.edit().remove("is").putString("hata", hata).apply(); }

    synchronized void indir(boolean mobil) {
        if (hazir() || p.getLong("is", -1) >= 0 || klasor() == null) return;
        inen().delete(); model().delete();
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(ADRES))
                .setTitle("Talimname yapay zekâsı").setDescription("Gemma 4 E2B")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setAllowedOverMetered(mobil).setAllowedOverRoaming(false)
                .setDestinationUri(Uri.fromFile(inen()));
        p.edit().putLong("is", dm.enqueue(r)).putBoolean("dogrulandi", false).putString("hata", "").apply();
    }
    synchronized void iptal() {
        long id = p.getLong("is", -1);
        if (id >= 0) dm.remove(id);
        inen().delete(); bitir("");
    }
    void sil() {
        durdur();
        is.execute(new Runnable() { @Override public void run() {
            kapat(); p.edit().putBoolean("dogrulandi", false).remove("is").putString("hata", "").apply();
            model().delete(); inen().delete(); b.js("window.zekaDurum&&zekaDurum()");
        } });
    }

    /** İndirilen dosyanın özeti beklenenle aynı değilse model kullanılmaz. */
    private synchronized void dogrula() {
        if (dogrulama >= 0) return;
        dogrulama = 0;
        is.execute(new Runnable() { @Override public void run() {
            String hata = "İndirilen dosya bozuk çıktı. Yeniden indir.";
            try {
                if (inen().length() == BOYUT) {
                    MessageDigest d = MessageDigest.getInstance("SHA-256"); byte[] t = new byte[1 << 20]; long top = 0; int n;
                    InputStream in = new FileInputStream(inen());
                    try { while ((n = in.read(t)) > 0) { d.update(t, 0, n); top += n; dogrulama = (int) (top * 100 / BOYUT); } } finally { in.close(); }
                    StringBuilder s = new StringBuilder();
                    for (byte x : d.digest()) s.append(String.format("%02x", x));
                    if (OZET.contentEquals(s) && inen().renameTo(model())) hata = "";
                }
            } catch (Exception ignored) { }
            // Kayıt önce silinmez: dm.remove() dosyayı da siler; adı değiştiği için artık güvenli
            long id = p.getLong("is", -1);
            if (!hata.isEmpty()) inen().delete();
            p.edit().putBoolean("dogrulandi", hata.isEmpty()).remove("is").putString("hata", hata).apply();
            if (id >= 0) dm.remove(id);
            dogrulama = -1;
            b.js("window.zekaDurum&&zekaDurum()");
        } });
    }

    /** Modeli önce ekran kartında, olmazsa işlemcide açar. Ekran kartı uygulamayı çökertirse sonraki açılışta işlemciye geçer. */
    private void ac() throws Exception {
        if (motor != null) return;
        if (p.getBoolean("gpuDeneniyor", false)) p.edit().putBoolean("gpuYok", true).putBoolean("gpuDeneniyor", false).commit();
        if (!p.getBoolean("gpuYok", false) && openclVar()) {
            p.edit().putBoolean("gpuDeneniyor", true).commit();
            Engine e = null;
            try { e = new Engine(ayar(new Backend.GPU())); e.initialize(); motor = e; ekranKarti = true; Log.i("Talimname", "Yapay zekâ ekran kartıyla açıldı"); return; }
            catch (Throwable t) { kapatSessiz(e); p.edit().putBoolean("gpuYok", true).putBoolean("gpuDeneniyor", false).commit(); }
        }
        Engine e = new Engine(ayar(new Backend.CPU(null, null)));
        e.initialize(); motor = e; ekranKarti = false; Log.i("Talimname", "Yapay zekâ işlemciyle açıldı");
    }
    /** Kütüphane ekran kartını OpenCL ile kullanır; yoksa motor açılır ama cevap üretemez ve kapanırken kilitlenir. */
    private static boolean openclVar() {
        for (String y : new String[]{"/vendor/lib64/libOpenCL.so", "/system/vendor/lib64/libOpenCL.so", "/system/lib64/libOpenCL.so", "/odm/lib64/libOpenCL.so",
                "/vendor/lib64/libOpenCL-pixel.so", "/vendor/lib64/egl/libGLES_mali.so", "/vendor/lib64/libPVROCL.so"})
            if (new File(y).exists()) return true;
        return false;
    }
    /** Bozulan motoru ayrı iş parçacığında kapatır; kapanış takılsa bile yeni motor açılabilir. */
    private void birak() {
        final Engine m = motor; motor = null; ekranKarti = false;
        Thread t = new Thread(new Runnable() { @Override public void run() { kapatSessiz(m); } }); t.setDaemon(true); t.start();
    }
    private EngineConfig ayar(Backend a) { return new EngineConfig(model().getPath(), a, null, null, ram() > 11000 ? 8192 : 4096, null, c.getCacheDir().getPath()); }
    private static void kapatSessiz(AutoCloseable x) { try { if (x != null) x.close(); } catch (Throwable ignored) { } }
    private void kapat() { Conversation s = sohbet; sohbet = null; kapatSessiz(s); kapatSessiz(motor); motor = null; }

    void durdur() {
        sira++;
        Conversation s = sohbet;
        try { if (s != null) s.cancelProcess(); } catch (Throwable ignored) { }
    }

    void sor(final int no, final String yonerge, final String istem) {
        durdur();
        final int benim = sira;
        is.execute(new Runnable() { @Override public void run() {
            if (benim != sira) return;
            if (!hazir()) { bitti(no, "Yapay zekâ bu telefonda hazır değil."); return; }
            for (int deneme = 0; deneme < 2; deneme++) {
                final Object kilit = new Object(); final boolean[] son = {false}, basladi = {false}; final Throwable[] hata = {null};
                Conversation s = null;
                try {
                    ac();
                    if (benim != sira) return;
                    s = motor.createConversation(new ConversationConfig(Contents.Companion.of(yonerge), Collections.<Message>emptyList(),
                            Collections.<ToolProvider>emptyList(), new SamplerConfig(1, 1.0, 0.0, 0)));
                    sohbet = s;
                    s.sendMessageAsync(istem, new MessageCallback() {
                        @Override public void onMessage(Message m) {
                            if (!basladi[0]) { basladi[0] = true; p.edit().putBoolean("gpuDeneniyor", false).apply(); }
                            if (benim == sira) b.js("zekaParca(" + no + "," + JSONObject.quote(m.toString()) + ")");
                        }
                        @Override public void onDone() { synchronized (kilit) { son[0] = true; kilit.notifyAll(); } }
                        @Override public void onError(Throwable t) { synchronized (kilit) { hata[0] = t; son[0] = true; kilit.notifyAll(); } }
                    });
                    synchronized (kilit) { while (!son[0]) kilit.wait(); }
                } catch (Throwable t) { hata[0] = t; }
                finally { if (sohbet == s) sohbet = null; kapatSessiz(s); }
                if (hata[0] != null) Log.w("Talimname", "Cevap üretilemedi, ekran kartı: " + ekranKarti, hata[0]);
                if (benim != sira) return;
                if (hata[0] == null) { bitti(no, null); return; }
                if (!basladi[0] && ekranKarti) { // sürücü modeli açtı ama çalıştıramadı: işlemciyle baştan dene
                    p.edit().putBoolean("gpuYok", true).putBoolean("gpuDeneniyor", false).commit(); birak(); continue;
                }
                birak();
                bitti(no, basladi[0] ? "Cevap yarıda kaldı. Yeniden dene." : "Yapay zekâ başlatılamadı. Diğer uygulamaları kapatıp yeniden dene.");
                return;
            }
        } });
    }
    private void bitti(int no, String hata) { b.js("zekaBitti(" + no + "," + (hata == null ? "null" : JSONObject.quote(hata)) + ")"); }

    /** Uygulama arka plandayken 2 GB'a yakın belleği geri ver. */
    void belleBosalt() { durdur(); is.execute(new Runnable() { @Override public void run() { kapat(); } }); }
}
