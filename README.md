# TraceAR

Trace any photo onto real paper with your iPhone. Pick or take a photo, turn it into clean lines, then see it as a see-through overlay on the live camera, positioned over your sheet of paper, while you draw.

Built with **Expo SDK 58 + React Native + TypeScript**, Expo Router, React Native Skia, Gesture Handler, Reanimated, Expo Camera / ImagePicker / SQLite / FileSystem, and a **custom native ARKit module** for world-anchored tracing.

---

## Two positioning modes

| | **Free mode** | **Anchored AR mode** |
|---|---|---|
| How it works | Image is drawn on top of the live camera feed, fixed to the **screen** | ARKit detects the paper (plane detection + world tracking) and pins the image to it **in 3D** |
| Stays aligned when the phone moves? | No. Put the phone on a stand and keep it still | Yes. The image stays on the paper |
| Runs in **Expo Go** | ✅ | ❌ (needs the development build) |
| Gestures | Drag, pinch, two-finger rotate | Tap paper to place, drag/pinch/rotate on the paper |

The drawing screen always shows which mode you are in (orange **FREE** or green **ANCHORED** badge).

---

## Quick start A: Expo Go (Free mode, no Mac needed)

You need: a computer (Windows, Mac or Linux) with [Node.js 20+](https://nodejs.org) and your iPhone on the **same Wi-Fi**.

1. Install **Expo Go** on the iPhone from the App Store.
2. On the computer:
   ```bash
   git clone https://github.com/<your-account>/TraceAR.git
   cd TraceAR
   npm install
   npm start
   ```
3. A QR code appears in the terminal. Open the iPhone **Camera** app, point it at the QR code and tap the banner. TraceAR opens inside Expo Go.

> `npm start` runs `expo start --go`, so the QR code opens in Expo Go.
> If the phone can't connect, try `npx expo start --go --tunnel`.

Everything works in Expo Go except **Anchored AR**, which shows a message explaining that it needs the development build.

## Quick start B: Development build (full ARKit Anchored mode)

Expo Go can't load custom native code, so ARKit needs your own build of the app. The easiest route is **EAS Build** (Expo's cloud build service, no Mac required). It needs an **Apple Developer Program** membership ($99/year) to install on a real iPhone.

```bash
npm install -g eas-cli
eas login                      # free Expo account
eas device:create              # registers your iPhone (open the link on the phone)
npm run build:dev              # = eas build --profile development --platform ios
```

When the build finishes, open the link EAS gives you **on the iPhone** and install TraceAR. Then on the computer run:

```bash
npm run start:dev              # = expo start --dev-client
```

and scan the QR code with the iPhone camera. TraceAR opens with Anchored AR enabled.

**Have a Mac with Xcode?** You can skip EAS: plug in the iPhone and run `npx expo run:ios --device`. A free Apple ID works for this (the app then needs re-installing every 7 days).

**Stand-alone app (no computer needed after install):** `npm run build:preview` makes an internal build that runs on its own. For the App Store / TestFlight use `eas build --profile production` then `eas submit`.

---

## Use it without your laptop (EAS Update + GitHub Actions)

This works the same way as the WebSkin project. `.github/workflows/eas-update.yml` runs the type check and tests, then publishes the app to Expo's servers as an **EAS Update** every time you push to `main`. Expo Go on your iPhone can then open it with your laptop switched off.

### One-time setup (on your computer, in the repo folder)

1. Log in and link the project. `init` writes `extra.eas.projectId` into `app.json`; `update:configure` writes `updates.url`.
   ```bash
   npx eas-cli login
   ```
   ```bash
   npx eas-cli init
   ```
   ```bash
   npx eas-cli update:configure
   ```
2. Commit and push the updated `app.json`.
3. On GitHub, go to **repo Settings → Secrets and variables → Actions → New repository secret**, name it `EXPO_API_KEY_ARKADEEP` and paste an access token from [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens). You can use the same token as WebSkin.
4. Push to `main`, or run **Actions → Publish EAS Update → Run workflow**.

### Opening it on your phone

Sign in to **Expo Go** with the same Expo account (`strawhat98`). Open the project on expo.dev → **Updates**, pick the latest update on branch `main` and scan its QR code, or find TraceAR under your account in Expo Go.

### Building an installable app (Anchored AR mode)

`.github/workflows/eas-build.yml` builds a real iOS app in Expo's cloud. Start it from **Actions → Build iOS app (EAS Build) → Run workflow** and pick a profile:

| Profile | What you get |
|---|---|
| `development` | Dev build with the ARKit module. Pair it with `npm run start:dev`. |
| `preview` | Stand-alone app that also receives the EAS Updates from `main`. |
| `production` | App Store / TestFlight build. |

The run summary links to the build page. Open it on your iPhone and tap **Install**. This needs a paid Apple Developer account. The very first iOS build has to be started once from your computer (`npx eas-cli build --profile development --platform ios`) so EAS can save your Apple signing credentials and register your iPhone. After that the GitHub button works on its own.

---

## Using the app

1. **New tracing** → choose from **Photos** or **Take photo**. Check the preview; you can choose another or retake.
2. **Prepare for tracing**:
   - **Crop**: freeform or 1:1, 4:3, 3:4, 16:9, 9:16, A4. Drag the box and its corners, then *Apply crop*.
   - **Rotate**: 90° left/right and a fine slider (±45°).
   - **Flip**: horizontal / vertical.
   - **Light**: brightness and contrast.
   - **Lines**: grayscale, edge detection (outlines), threshold (black & white line art), invert, plus one-tap presets (*Sketch*, *Ink lines*, *High contrast*…).
   - **Opacity**: how see-through the picture starts.
   - **Zoom**: pinch or double-tap the preview to inspect details.
   - *Hold to compare* shows the original. Undo and Reset are in the top bar.
3. **Start AR drawing**.
   - **Free mode**: put the phone on a stand (a glass, a stack of books, a phone tripod) 20–40 cm above the paper, camera facing down. Drag, pinch and twist the picture until it covers the paper, then press **Lock**.
   - **Anchored mode**: move the phone slowly over the paper until a blue surface appears, tap the paper (or *Place on paper*), adjust size/rotation, then **Lock**. Choose *Table* or *Wall / easel* if detection picks the wrong surface.
4. Trace with your pencil while watching the screen.

Floating controls: **Opacity** slider · **Zoom +/−** · **Lock** · **Grid** · **Mirror** · **Light** (flashlight) · **Reset** · **Shot** (saves a screenshot to Photos) · **Hide UI** (eye icon; tap the small eye to bring it back). The screen stays awake while drawing (can be turned off in Settings).

Projects save automatically: the original photo, the edited tracing image, adjustments, position, opacity/scale, mode and session history. Everything stays on the phone (SQLite + app files). Long-press a project to rename, duplicate or delete it.

**Tips for good AR tracking:** use bright, even light; put the paper on a table with some texture or pattern (plain white paper on a plain white table is hard for ARKit); move slowly at first.

---

## Project structure

```
TraceAR/
├── app/                    # Expo Router screens
│   ├── _layout.tsx         # navigation stack, gesture root
│   ├── index.tsx           # home
│   ├── image-picker.tsx    # import from Photos / camera + preview
│   ├── editor.tsx          # crop, rotate, flip, filters, opacity, zoom
│   ├── ar-drawing.tsx      # tracing screen (Free + Anchored modes)
│   ├── projects.tsx        # saved projects
│   └── settings.tsx
├── components/
│   ├── CameraView.tsx      # live camera background (expo-camera)
│   ├── ImageOverlay.tsx    # transparent overlay + alignment grid
│   ├── OpacitySlider.tsx   # labelled slider
│   ├── DrawingControls.tsx # floating tracing controls
│   ├── ImageEditor.tsx     # Skia preview, zoom/pan, crop box
│   ├── GestureHandler.tsx  # pan + pinch + rotate on the UI thread
│   └── theme.ts
├── modules/
│   ├── imageProcessing/    # SkSL shader (brightness, contrast, grayscale,
│   │                       # Sobel edges, threshold, invert), export, screenshots
│   ├── camera/             # permission helpers
│   ├── ar/                 # LOCAL EXPO MODULE: ARKit (Swift) + JS bindings
│   │   ├── ios/TraceARModule.swift, TraceARView.swift, TraceARKit.podspec
│   │   ├── expo-module.config.json
│   │   └── index.ts
│   ├── storage/            # SQLite database, key-value settings, file paths
│   └── projects/           # project model <-> database rows
├── hooks/                  # useCamera, useImageEditor, useARSession, useSettings
├── services/               # imageService (import/edit/export), projectService (CRUD)
├── types/                  # shared TypeScript types
├── plugins/withARKit.js    # config plugin (Info.plist for ARKit)
├── __tests__/              # Jest tests
├── .github/workflows/      # eas-update.yml (publish on push), eas-build.yml (cloud iOS build)
├── assets/
├── app.json                # Expo config + permissions
└── eas.json                # EAS Build profiles (development / preview / production)
```

### How Anchored mode works
`modules/ar/ios/TraceARView.swift` runs an `ARWorldTrackingConfiguration` with horizontal + vertical plane detection inside an `ARSCNView`. When you tap the paper it ray-casts onto the detected plane, creates an `ARAnchor` oriented so the image's top edge points to the top of your screen, and attaches a SceneKit plane textured with your tracing image (constant lighting, adjustable transparency). ARKit keeps refining the anchor so the image stays glued to the paper as the phone moves. Pinch / rotate / drag gestures move the image along the plane; Lock disables them. The JS side (`modules/ar/index.ts`) loads the module with `requireOptionalNativeModule`, so the same code runs safely in Expo Go.

## Scripts

| Command | What it does |
|---|---|
| `npm start` / `npm run start:go` | Dev server for **Expo Go** |
| `npm test` | Jest unit tests |
| `npm run start:dev` | Dev server for the **development build** |
| `npm run ios` | Build & run on a connected iPhone (Mac + Xcode) |
| `npm run build:dev` | EAS cloud development build (iOS) |
| `npm run build:preview` | EAS stand-alone internal build (iOS) |
| `npm run typecheck` | TypeScript check |

## Requirements
- iOS 16.4+ (Expo SDK 58 minimum)
- Anchored mode: iPhone with ARKit world tracking (A9 chip or newer: iPhone 6s and later)
