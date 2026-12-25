# Solstice — Mobile & Desktop Apps

Solstice runs as a web app, an installable PWA (desktop + mobile), a native **Desktop app (Electron)**, and a native **Mobile app (Capacitor)**.

## 1. Installable App (PWA — zero extra build)
- **Android / Desktop Chrome & Edge:** Open the deployed Solstice site and click **Install App** on the title screen (or the browser install icon in the address bar).
- **iOS Safari:** Tap **Share → Add to Home Screen** for full-screen landscape play with offline caching.

## 2. Desktop App (Electron)
Files: `electron/main.cjs`, `electron/preload.cjs`

Install Electron once as a dev dependency:
```bash
npm install -D electron electron-builder
```

Run Solstice in a native desktop window (press `F11` for fullscreen):
```bash
npm run build
npm run desktop:start
```

Build an installer (`.exe` / `.dmg` / `.AppImage`):
```bash
npx electron-builder --config.appId=com.solstice.game --config.productName=SOLSTICE
```

## 3. Mobile App (Capacitor — Android & iOS)
Config: `capacitor.config.json`

Install Capacitor once:
```bash
npm install @capacitor/core
npm install -D @capacitor/cli @capacitor/android @capacitor/ios
```

Build & open the native project:
```bash
npm run build
npx cap add android   # or: npx cap add ios
npx cap sync
npx cap open android  # opens Android Studio to build APK/AAB
```

## 4. Controller Support
Plug in or pair any Xbox, PlayStation (DualShock/DualSense), Switch Pro, or standard USB/Bluetooth controller:
- **Left Stick / D-Pad:** Move & aim dash
- **A / Cross:** Jump (hold/release for variable jump height; leaps cleanly out of water)
- **B / Circle / X / Square / RB / RT:** Phase Shift
- **LB / LT:** Air Dash
- **Y / Triangle / Select:** Instant Retry
- **Start / Options:** Pause
