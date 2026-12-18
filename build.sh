#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
bt=${BT:-${ANDROID_HOME:-}/build-tools/35.0.0}
jar=${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}
mkdir -p build
if [ -n "${ECJ:-}" ]; then
 java -jar "$ECJ" -1.8 -cp "$jar" -d build Main.java
else
 javac -source 8 -target 8 -classpath "$jar" -d build Main.java
fi
"$bt/d8" --min-api 26 --output build build/game/fieldcam/range/Main.class
mkdir -p build/web
python3 pack.py
cp assets/*.js assets/*.css assets/index.html build/web/
cp -r assets/cast build/web/
"$bt/aapt" package -f -M AndroidManifest.xml -I "$jar" -A build/web -F build/base.apk
(cd build && zip -q base.apk classes.dex)
"$bt/zipalign" -f 4 build/base.apk build/aligned.apk
if [ ! -f build/debug.jks ]; then
 keytool -genkeypair -keystore build/debug.jks -storepass android -keypass android -alias debug -dname CN=FieldCam -keyalg RSA -validity 10000
fi
"$bt/apksigner" sign --ks build/debug.jks --ks-pass pass:android --out build/FieldCam.apk build/aligned.apk
"$bt/apksigner" verify build/FieldCam.apk
