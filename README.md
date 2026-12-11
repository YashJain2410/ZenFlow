# ZenFlow

ZenFlow offers breathing and grounding for difficult moments, a private wellness journal, exposure planning, and guided practice. Crisis Mode is available without signing in. In an emergency, call your local emergency services.

See the [blueprint audit](docs/blueprint-coverage.md) for what changed, how each feature works, and what still needs device or clinical verification.
The [episode forecast model report](docs/episode-forecast.md) covers the research preview, its training data, evaluation, and reproduction steps.

## Run locally

Use Node.js 20.19 or later and Python 3.9 or later.

```sh
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
npm run dev
```

Open [localhost:3000](http://localhost:3000). Select **Try the demo** for local use. The launch script starts the web server and a loopback-only FastAPI process. For a deployment that manages the processes separately, set `PANICANCHOR_API_URL` and run `npm run api` separately or point the web process to the internal FastAPI service.

## Build and verify

```sh
npm run lint
npm test
python -m pip install -r requirements-test.txt
python -m unittest discover -s tests -p 'test_*.py'
npm run build
npm start
```

The production build serves a web app manifest and a versioned service worker. Open the production app over HTTPS or localhost once online and wait for the offline readiness message. The installed app offers a direct Crisis Mode shortcut. Clearing site data removes the cache and device-local entries.

## Optional cloud services

| Integration | Configuration | Use |
| --- | --- | --- |
| Firebase | Match the Firebase web app settings to `VITE_FIREBASE_*`. Enable the desired sign-in providers and authorize your application host. Deploy the included owner-only Firestore rules to the intended database. | Sign-in, profile, earlier synced ZenFlow records, and mantra fallback history |
| MongoDB | Set `MONGODB_URI`. The database user needs permission to read, write and create indexes. | The existing verified Firebase mantra API and cross-device history |
| Gemini | Set `GEMINI_API_KEY` in the deployment’s secret store or ignored `.env`. Set `GEMINI_MODEL` or `GEMINI_REQUESTS_PER_MINUTE` if needed. | Conversation and mantra guidance. Device guidance remains available when Gemini is unavailable. |
| Community and shared suggestions | FastAPI stores its queue and practice aggregate in `.data/panicanchor.sqlite3` by default. Put `PANICANCHOR_DB` on a private persistent volume in production. | Anonymous community queue and optional group suggestions |

New wellness journals, recordings, exposure plans, check-ins, and recovery logs stay in the browser. Earlier cloud records remain accessible in their original account. Gemini can process sent messages and recent chat turns. Open-Meteo receives rounded coordinates only when someone selects the approximate location lookup. Safe Space deliberately shares submitted text after moderator review. Practice recommendations share one randomized preference only after explicit opt-in and submission.

## Safe Space moderation

Assign moderators before opening Safe Space to real users. Moderators run the following from a trusted shell with the same `PANICANCHOR_DB` as the FastAPI process.

```sh
python -m panicanchor_api.moderation queue
python -m panicanchor_api.moderation approve 1
python -m panicanchor_api.moderation reject 2
python -m panicanchor_api.moderation hide 3
```

The queue shows pending messages and reported approved messages. Approve publishes a pending message. Reject keeps it private. Hide removes an approved message from public views. The FastAPI process needs no public ingress when served behind the same-origin gateway.

## Wearables

Import an unzipped Apple Health XML export, a ZenFlow companion JSON file, or a CSV file containing the fields `date`, `sleepHours`, `restingBpm`, and `hrvMs`. The import uses local dates in `YYYY-MM-DD` format and preserves manually entered values. Apple Health reports HRV as SDNN, and Android Health Connect reports RMSSD. Treat measurements from the same source as a trend.

- **iOS**. With an Apple signing team and full Xcode, run `xcodegen generate` in `mobile/ios`. Open the generated project, select the team, enable HealthKit for the app identifier, and run on an iPhone. The app exports a file to Files when the user grants read access.
- **Android**. Open `mobile/android` in Android Studio with JDK 17, Gradle 8.13, and Android SDK 36. Test on a compatible device with Health Connect enabled. The app reads the permitted metrics and saves a user-selected JSON file.

The browser consumes the exported file without uploading it. Native exporters require device and signing verification before release.

## API boundaries

- `server.ts` serves React and forwards `/api/anchor` to FastAPI.
- `panicanchor_api/` provides the anonymous moderation queue and optional aggregate practice learning.
- `/api/gemini` and `/api/mantra/sessions` keep their prior Express handlers. Mantra endpoints require a verified Firebase ID token.
- `src/wellness/` contains device storage, crisis tools, check-ins, recovery, and guided reset tools.


### Local sign-in

For Google sign-in on `http://localhost:3000`, the Firebase project must enable Google and list `localhost` under Authentication → Settings → Authorized domains. Open the app using the hostname you authorized. Enable Email/Password under Authentication → Sign-in method for password sign-in and password reset. After editing local Firebase web settings, restart the development server.

To test with Firebase’s local emulator, run `npm run auth:emulator` in one terminal. When it is ready, activate the Python virtual environment and run `npm run dev:auth` in a second terminal. Open `http://localhost:3002` on the Mac, or use its Wi-Fi IP with port `3002` on a phone on the same network. Signup creates disposable accounts for the `demo-zenflow` project. Use only test credentials, especially on the Wi-Fi preview. The emulator keeps test accounts under the ignored `.data/zenflow-auth` directory on a clean shutdown. Use the printed emulator reset link to exercise password changes.

The Wi-Fi app forwards sign-in requests to the loopback emulator. Production builds use the configured Firebase project and keep normal token verification. The local emulator disables cloud profile and mantra sync.

With the emulator running, `npm run auth:seed` creates or verifies the public developer fixtures `qa-alex@zenflow.test`, `qa-jordan@zenflow.test`, and `qa-sam@zenflow.test`. Each uses the password `ZenFlow-QA-Only-2026!`. Use them on the test app at port `3002`. Each account has its own local wellness data.
