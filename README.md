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

**Kolay yol:** `atesremote/talimname` adında **public** depo aç. Releases > Create a new release, etiket olarak `v1.0.1` yaz, APK'yı sürükle, yayınla. Telefonlardaki daha eski sürümler açılışta görür ve güncelleme önerir. Kaynak kodu yüklemen gerekmez.

**Otomatik yol:** Bu klasörü GitHub Desktop ile `main` dalına gönder (tarayıcıdan yükleme bu kadar dosyayı kabul etmez). Settings > Secrets and variables > Actions bölümüne `ANAHTAR_B64` (`base64 -w0 talimname.keystore` çıktısı) ve `ANAHTAR_SIFRE` (`sifre.txt` içeriği) ekle. Sonrasında `package.json` ve `package-lock.json` içindeki `version` yükseltilip gönderilince APK derlenir ve yayınlanır.

`talimname.keystore` kaybolursa eski kurulumlar güncellenemez. Yedekle, depoya yükleme.

## 3. Kitap ekleme

PDF'i `kaynak/` içine koy, `kaynak/kitaplar.json` dosyasına bir satır ekle, `python3 araclar/kitaplik_olustur.py` çalıştır. Taranmış sayfalar OCR ile aranabilir olur. Sayfalarında gizlilik derecesi (HİZMETE ÖZEL vb.) ya da dağıtımı sınırlayan "Yayım ve Muhafaza Talimatı" bulunan belgeler alınmaz.

## Yapay zekâ ve kamera

Model: Gemma 4 E2B (Apache 2.0), Hugging Face'ten uygulama içinden iner ve SHA-256 ile doğrulanır. LiteRT-LM ile cihazda çalışır, ekran kartı desteklenmezse işlemciye geçer. Fotoğraftaki yazıyı ML Kit cihazda okur. `src/zeka.js` ilgili sayfaları seçer ve cevabı denetler.

`main` dışındaki bir dala gönderilen kod `deneme.yml` ile derlenir, gerçek modele sorulur ve sanal telefonda denenir. Sonuçlar `deneme-sonuc` dalına yazılır.

## Komutlar

Arama çubuğuna `çıkış` yazınca oturum kapatma, `sürüm` yazınca güncelleme denetimi çıkar.

## Kaynaklar

Sesler: Kenney, RPG Audio (CC0). Yazı tipi: Sofia Sans (OFL). 3B: three.js (MIT).
