# Android release

## Prerequisites

- Node.js 24 or newer
- Android Studio with Android SDK Platform 37, Android Build Tools, and JDK 17 or newer
- A Google Play Console developer account

## Create the Android project

```powershell
npm install
npm run build
npx cap add android
npm run android:assets
npx cap sync android
npx cap open android
```

In Android Studio's SDK Manager, install Android SDK Platform 37, Android SDK Build-Tools, and Android SDK Platform-Tools. In **Settings > Build Tools > Gradle**, choose Android Studio's bundled JDK (17 or newer). For command-line builds, set `JAVA_HOME` to that JDK before opening a new terminal.

Generate a private upload key (the command prompts for passwords and certificate details):

```powershell
keytool -genkeypair -v -keystore release-key.jks -alias headsup -keyalg RSA -keysize 2048 -validity 10000
Copy-Item android\keystore.properties.example android\keystore.properties
```

Edit `android/keystore.properties` with the passwords and alias used above. Its example key path is `../release-key.jks`, relative to the Android project directory. The real properties file and keystore are ignored by Git. Back them up securely; do not commit or share them.

Build a signed Android App Bundle for Google Play, or a debug APK for device testing:

```powershell
npm run android:debug
npm run android:bundle
```

The debug APK is written under `android/app/build/outputs/apk/debug/`. The signed Play Store bundle is written under `android/app/build/outputs/bundle/release/` when the local signing properties are configured.

Before the first Play release, replace `com.headsup.coinflip` in `capacitor.config.json` with a reverse-domain application ID you control. Application IDs cannot be changed after publishing. Increment Android `versionCode` for each uploaded release. Play Console also requires a store listing, screenshots, content rating, data-safety answers, and any applicable privacy policy and testing-track requirements. New Play Store apps must target API 36 or newer; this Capacitor project currently targets API 37.

This machine currently has no Android SDK/ADB and Gradle is running on Java 8, so it cannot produce the APK or AAB yet. Install Android Studio, its bundled JDK 17+ and SDK Platform 37, accept the SDK licenses, then reopen the project and run the commands above.
