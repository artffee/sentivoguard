set -eu
export LD_LIBRARY_PATH="$PWD/android-15/lib64"
android-15/aapt2 compile --dir ../res -o res.zip
android-15/aapt2 link -I android.jar --manifest ../AndroidManifest.xml -A assets -o unsigned.apk res.zip
zip -q -u unsigned.apk classes.dex
android-15/zipalign -f 4 unsigned.apk aligned.apk
export SIGNPASS=$(openssl rand -hex 18)
keytool -genkeypair -keystore test.p12 -alias test -storepass:env SIGNPASS -keyalg RSA -keysize 3072 -validity 365 -dname "CN=SentivoGuard Local Beta" >/dev/null 2>&1
java -jar android-15/lib/apksigner.jar sign --ks test.p12 --ks-pass env:SIGNPASS --out SentivoGuard-Android-beta.apk aligned.apk
rm test.p12
java -jar android-15/lib/apksigner.jar verify --verbose SentivoGuard-Android-beta.apk
android-15/aapt2 dump badging SentivoGuard-Android-beta.apk |head -15
