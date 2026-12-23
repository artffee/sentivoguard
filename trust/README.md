# Before You Trust

Run npm ci --ignore-scripts in trust/build. From the desktop project root run npm run prepare:trust with Python 3 and Node 24. This creates assets/trust.html for the desktop build and trust/build/assets/index.html for Android or standalone use. Do this before npm start or packaging.

For browser tests install Playwright, PyMuPDF and python-docx, set CHROMIUM to a Chromium browser executable and run python3 verify.py from trust. The tests use synthetic messages, numbers, QR images and documents.

Android needs SDK 35 android.jar, Android build tools 35 and Java 17+ with javac. From trust/build place android.jar here and the extracted Linux build tools in android-15. Run the following in a disposable build directory with the layout shown above.

    mkdir -p classes
    javac -source 8 -target 8 -bootclasspath android.jar -d classes ../MainActivity.java
    java -cp android-15/lib/d8.jar com.android.tools.r8.D8 --min-api 28 --lib android.jar --output . $(find classes -name '*.class')
    bash apk.sh

The APK uses a disposable test signing key. Never publish this as a release or expect updates to install over earlier test signatures. Android 9+ with a current WebView is required. No Android permissions are requested. File selection uses the system picker.
