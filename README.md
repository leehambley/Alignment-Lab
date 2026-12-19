# Alignment Lab

A cross-platform Expo/React Native prototype for using a phone and a printed bracket to estimate wheel toe and camber on compatible vehicles. The measurements are estimates and must be verified before suspension or steering work.

![Perspective 3D render of an original flat-pin bracket and phone on a wheel rim](assets/bracket-overview-3d.png)

*Original illustrative geometry. The support-free printable concept in [printables/support-free-bracket](printables/support-free-bracket/) still requires slicer and physical print/fit validation.*

## Use the app

1. Install the Android APK from [GitHub Releases](https://github.com/leehambley/Alignment-Lab/releases) when one is available. Android may ask you to allow installation from your browser or file manager.
2. Use a phone with both an accelerometer and a gyroscope. Prepare the bracket and wedge, and make sure the phone sits flat in its case.
3. Park on level, firm ground with the engine off, steering centred, and wheel chocks in place.
4. Open Alignment Lab and complete the ground-rest step. Then choose a toe lap or camber pass and keep the bracket still until the reading is captured.
5. Save a session if you want to keep it. Google sign-in is optional and only syncs saved sessions; raw sensor streams stay on the device.

> These are estimates, not a professional alignment measurement. Have a qualified alignment shop verify the vehicle before making suspension or steering adjustments.

## Developer setup

Use a Node version supported by Expo SDK 58 (22.13+, 24.3+, or 26+).

```sh
npm install
npm run android
```

You can also run `npx expo start` for local development. A phone with both a gyroscope and an accelerometer is required. Google sign-in uses native code, so use a development build or a locally built APK rather than Expo Go for the cloud features.

## Android releases

The GitHub Actions workflow in `.github/workflows/release-android.yml` builds a release APK when a GitHub Release is published and attaches it to that release for sideloading. Before the first release, repository maintainers must add these Actions secrets:

- `GOOGLE_SERVICES_JSON`: the Firebase Android configuration for `com.anonymous.alignmentlab`.
- `ENV_LOCAL`: the Expo public Firebase web configuration and Google web OAuth client ID.

The prototype workflow uses the Android debug signing key so APKs can be sideloaded. A production release should use a dedicated release signing key.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npx expo-doctor
npx expo export --platform android
```

The unit tests cover angle wrapping, quaternion integration, gyro bias removal, shared-origin drift correction, incomplete/invalid laps, and camber repeatability.

## Measurement flow

1. **Ground rest:** hold the bracket flat and still for ten seconds. The app averages the gyroscope to estimate bias and uses gravity to establish a relative starting orientation.
2. **Toe lap:** capture rear left, rear right, rear left, rear right, front right, front left, front right, front left. Hold the bracket flat on each wheel, screen up, FRONT toward the car's front, with both prongs on the rim lip. Lift it off between repeat visits.
3. **Drift check:** repeated visits estimate gyroscope drift. All visits use one shared time origin so front and rear comparisons do not acquire a false offset. Poor closure suppresses the adjustment numbers.
4. **Camber pass:** capture each wheel twice with the bracket upright. An optional wall zero and sign flip are available, but the sign still needs a known-wheel check.

The toe calculation uses quaternion integration of gyroscope samples with accelerometer tilt correction. Camber uses the accelerometer's upright gravity vector. No magnetometer/compass heading is used.

## Firebase sessions (optional)

Sessions are saved on the device first. The Saved sessions screen can optionally sign in with Google and sync saved sessions through Cloud Firestore; raw sensor streams are not uploaded.

1. Create a Firebase project, register a web app, enable Google sign-in, and create a Cloud Firestore database.
2. Register the Android app with package name `com.anonymous.alignmentlab` and add the SHA-1 fingerprint from `android/gradlew signingReport`.
3. Download `google-services.json` into the project root and set `android.googleServicesFile` to `./google-services.json` in `app.json`.
4. Copy `.env.example` to `.env.local` and fill in the Firebase web config and Google **web** OAuth client ID. `.env.local` is ignored by git; these public client values are embedded in the app bundle and must not contain private keys.
5. Review and deploy `firestore.rules` separately. The rules restrict each session collection to its signed-in owner. Deploying rules or creating cloud resources is not performed by the app.

## Prototype limitations

- This is not a validated commercial alignment system or a professional alignment machine.
- The full wall-based bracket calibration, floor-slope correction, factory specification lookup, caster, steer-ahead, and thrust-angle measurement are not implemented.
- Toe results are relative to the lap's starting direction; camber sign and zero need physical validation.
- Physical sensor, bracket, and cloud-sync validation on the Pixel and a test vehicle are still required. Test on the phone and car before relying on any reading.
- Have a qualified alignment shop verify the car before highway driving or carrying heavy loads.
