# Alignment Lab

A cross-platform Expo/React Native prototype for using a phone and a printed bracket to estimate wheel toe and camber on compatible vehicles. The measurements are estimates and must be verified before suspension or steering work.

![Perspective 3D render of an original bracket and phone hooked over a wheel rim](assets/bracket-overview-3d.png)

*Original illustrative geometry. The support-free printable concept in [printables/support-free-bracket](printables/support-free-bracket/) still requires slicer and physical print/fit validation.*

## Run

Use a Node version supported by Expo SDK 58 (22.13+, 24.3+, or 26+).

```sh
npm install
npm run android
```

You can also run `npx expo start` for local development. A phone with both a gyroscope and an accelerometer is required. Google sign-in uses native code, so use a development build or a locally built APK rather than Expo Go for the cloud features.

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
