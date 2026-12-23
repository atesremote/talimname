#!/usr/bin/env bash
# APK üretir. Gerekenler (Ubuntu 24.04): apt install aapt apksigner zipalign libandroid-23-java dalvik-exchange default-jdk-headless
# İmza: ANAHTAR (keystore yolu) ve ANAHTAR_SIFRE ortam değişkenleri
set -euo pipefail
cd "$(dirname "$0")"
SURUM=$(node -p "require('./package.json').version")
IFS=. read -r a b c <<<"$SURUM"; KOD=$((a*10000+b*100+c))
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
: "${ANAHTAR:?ANAHTAR gerekli}" "${ANAHTAR_SIFRE:?ANAHTAR_SIFRE gerekli}"
sed -i "s/^export const SURUM = .*/export const SURUM = '$SURUM';/" src/hesap.js
npm run -s build
rm -rf cikti && mkdir -p cikti/{sinif,gen}
aapt package -f -m -J cikti/gen -M android/AndroidManifest.xml -S android/res -I "$JAR"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d cikti/sinif $(find android/src cikti/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=cikti/classes.dex cikti/sinif
aapt package -f -M android/AndroidManifest.xml -S android/res -A web -I "$JAR" --version-code "$KOD" --version-name "$SURUM" -0 webp -0 ogg -0 woff2 -F cikti/ham.apk
(cd cikti && aapt add ham.apk classes.dex >/dev/null)
zipalign -f -p 4 cikti/ham.apk cikti/hizali.apk
apksigner sign --ks "$ANAHTAR" --ks-pass env:ANAHTAR_SIFRE --min-sdk-version 24 --out "cikti/talimname-$SURUM.apk" cikti/hizali.apk
rm -f cikti/ham.apk cikti/hizali.apk cikti/*.idsig
echo "cikti/talimname-$SURUM.apk"
