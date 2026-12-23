package com.atesremote.talimname;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.provider.MediaStore;
import com.google.android.gms.tasks.OnFailureListener;
import com.google.android.gms.tasks.OnSuccessListener;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONObject;

/** Sorunun fotoğrafı: telefonun kamera uygulamasıyla çekilir, cihazda metne çevrilir. */
class Kamera {
    static final int KOD = 41;
    private final Activity a;
    private final Zeka.Bildir b;
    private TextRecognizer okuyucu;

    Kamera(Activity a, Zeka.Bildir b) { this.a = a; this.b = b; }
    static File ham(Activity a) { return new File(a.getCacheDir(), "foto-ham.jpg"); }
    static File foto(Activity a) { return new File(a.getCacheDir(), "foto.jpg"); }

    void cek() {
        ham(a).delete();
        Uri u = Uri.parse("content://" + ApkSaglayici.YETKI + "/foto");
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u);
        i.setClipData(ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { a.startActivityForResult(i, KOD); }
        catch (ActivityNotFoundException e) { b.js("fotoHata('Telefonda kamera uygulaması bulunamadı.')"); }
    }

    /** Fotoğrafı düzelt, küçült, kırpma ekranına ver. */
    void geldi(final boolean tamam) {
        if (!tamam || ham(a).length() == 0) return;
        new Thread(new Runnable() { @Override public void run() {
            try {
                String y = ham(a).getPath();
                BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeFile(y, o);
                int k = 1; while (Math.max(o.outWidth, o.outHeight) / (k * 2) >= 2000) k *= 2;
                o = new BitmapFactory.Options(); o.inSampleSize = k;
                Bitmap r = BitmapFactory.decodeFile(y, o);
                int e = new ExifInterface(y).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
                int d = e == 6 ? 90 : e == 3 ? 180 : e == 8 ? 270 : 0;
                float s = Math.min(1f, 2400f / Math.max(r.getWidth(), r.getHeight()));
                Matrix m = new Matrix(); m.postScale(s, s); m.postRotate(d);
                Bitmap son = Bitmap.createBitmap(r, 0, 0, r.getWidth(), r.getHeight(), m, true);
                FileOutputStream f = new FileOutputStream(foto(a));
                try { son.compress(Bitmap.CompressFormat.JPEG, 90, f); } finally { f.close(); }
                ham(a).delete();
                a.getSharedPreferences("foto", 0).edit().putBoolean("bekliyor", true).commit();
                b.js("window.fotoGeldi&&fotoGeldi()");
            } catch (Throwable t) { b.js("fotoHata('Fotoğraf açılamadı. Yeniden çek.')"); }
        } }).start();
    }

    /** Seçilen alanı metne çevirir. Koordinatlar 0..1. */
    void oku(double x0, double y0, double x1, double y1) {
        Bitmap k;
        try {
            Bitmap r = BitmapFactory.decodeFile(foto(a).getPath());
            int x = (int) (x0 * r.getWidth()), y = (int) (y0 * r.getHeight());
            int w = Math.max(32, (int) ((x1 - x0) * r.getWidth())), h = Math.max(32, (int) ((y1 - y0) * r.getHeight()));
            x = Math.max(0, Math.min(x, r.getWidth() - 32)); y = Math.max(0, Math.min(y, r.getHeight() - 32));
            k = Bitmap.createBitmap(r, x, y, Math.min(w, r.getWidth() - x), Math.min(h, r.getHeight() - y));
            if (okuyucu == null) okuyucu = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        } catch (Throwable t) { b.js("fotoHata('Fotoğraf açılamadı. Yeniden çek.')"); return; }
        okuyucu.process(InputImage.fromBitmap(k, 0)).addOnSuccessListener(new OnSuccessListener<Text>() {
            @Override public void onSuccess(Text t) { b.js("fotoMetin(" + JSONObject.quote(sirala(t)) + ")"); }
        }).addOnFailureListener(new OnFailureListener() {
            @Override public void onFailure(Exception e) { b.js("fotoHata('Yazı okunamadı. Daha yakından ve aydınlıkta çek.')"); }
        });
    }
    /** Satırları yukarıdan aşağıya, aynı hizadakileri soldan sağa dizer. */
    private static String sirala(Text t) {
        List<Text.Line> l = new ArrayList<Text.Line>();
        for (Text.TextBlock k : t.getTextBlocks()) for (Text.Line x : k.getLines()) if (x.getBoundingBox() != null) l.add(x);
        Collections.sort(l, new Comparator<Text.Line>() { @Override public int compare(Text.Line p, Text.Line q) { return p.getBoundingBox().centerY() - q.getBoundingBox().centerY(); } });
        StringBuilder s = new StringBuilder(); List<Text.Line> satir = new ArrayList<Text.Line>();
        for (int i = 0; i <= l.size(); i++) {
            if (i < l.size() && (satir.isEmpty() || l.get(i).getBoundingBox().centerY() - satir.get(0).getBoundingBox().centerY() < satir.get(0).getBoundingBox().height() * .55)) { satir.add(l.get(i)); continue; }
            Collections.sort(satir, new Comparator<Text.Line>() { @Override public int compare(Text.Line p, Text.Line q) { return p.getBoundingBox().left - q.getBoundingBox().left; } });
            for (Text.Line x : satir) s.append(x.getText()).append(' ');
            s.append('\n'); satir.clear(); if (i < l.size()) satir.add(l.get(i));
        }
        return s.toString().trim();
    }
}
