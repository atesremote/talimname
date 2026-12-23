package com.atesremote.talimname;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** İndirilen güncellemeyi sistem kurucusuna okutan, kamera uygulamasına da fotoğrafı yazdıran sağlayıcı. */
public class ApkSaglayici extends ContentProvider {
    static final String YETKI = "com.atesremote.talimname.apk";
    static final String TUR = "application/vnd.android.package-archive";
    private File dosya() { return new File(getContext().getCacheDir(), "guncelleme.apk"); }
    private static boolean foto(Uri u) { return "/foto".equals(u.getPath()); }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return foto(u) ? "image/jpeg" : TUR; }
    @Override public ParcelFileDescriptor openFile(Uri u, String m) throws FileNotFoundException {
        if (foto(u)) return ParcelFileDescriptor.open(new File(getContext().getCacheDir(), "foto-ham.jpg"), ParcelFileDescriptor.parseMode(m));
        return ParcelFileDescriptor.open(dosya(), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        c.addRow(new Object[]{"talimname.apk", dosya().length()});
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
