# Talimname

Android için talimname kitaplığı. Arama cihazda çalışır, internet yalnızca giriş ve güncelleme denetimi için gerekir.

## 1. Kullanıcı listesi (Gist)

1. `atesremote` hesabıyla https://gist.github.com adresini aç.
2. Dosya adına tam olarak `kullanicilar.txt` yaz.
3. Her satıra bir kullanıcı ekle: `kullanıcı: şifre`. `#` ile başlayan satırlar okunmaz.
4. **Create public gist** ile kaydet. Uygulama gizli gisti kendi bulamaz.

Herkese açık gisti isteyen herkes okuyabilir. Bu yüzden şifreyi düz yazma: `araclar/sifre-olustur.html` dosyasını tarayıcıda aç, çıkan satırı gist'e yapıştır. Kullanıcı şifresini aynı şekilde girer.

Bir satırı siler ya da şifresini değiştirirsen o kullanıcının oturumu bir sonraki açılışta kapanır. İnternet yoksa son onaydan sonra 7 gün daha açılır (`web/config.json`, `cevrimdisiGun`).

## 2. Depo ve güncelleme

1. `atesremote/talimname` adında **public** depo aç, bu klasörün içeriğini `main` dalına yükle.
2. Settings > Secrets and variables > Actions bölümüne iki gizli değer ekle:
   - `ANAHTAR_B64`: `base64 -w0 talimname.keystore` çıktısı
   - `ANAHTAR_SIFRE`: `sifre.txt` içeriği
3. Yeni sürüm için `package.json` içindeki `version` değerini yükselt (`1.0.1` gibi), `YENILIKLER.md` dosyasını yaz, gönder. APK derlenip Releases'a eklenir. Telefonlardaki uygulama açılışta görür ve güncelleme önerir.

Elle yapmak istersen: Releases > Draft a new release, etiket `v1.0.1`, APK'yı ekle, yayınla.

`talimname.keystore` kaybolursa eski kurulumlar güncellenemez. Yedekle, depoya yükleme.

## 3. Kitap ekleme

PDF'i `kaynak/` içine koy, `kaynak/kitaplar.json` dosyasına bir satır ekle, `python3 araclar/kitaplik_olustur.py` çalıştır. Taranmış sayfalar OCR ile aranabilir olur. Sayfalarında gizlilik derecesi (HİZMETE ÖZEL vb.) bulunan belgeler alınmaz.

## Komutlar

Arama çubuğuna `çıkış` yazınca oturum kapatma, `sürüm` yazınca güncelleme denetimi çıkar.

## Kaynaklar

Sesler: Kenney, RPG Audio (CC0). Yazı tipi: Sofia Sans (OFL). 3B: three.js (MIT).
