# ZenFlow

ZenFlow offers guided breathing, grounding, journaling, and mantra practice. Crisis Mode provides calming exercises and opens your device’s dialer for saved contacts.

## Run locally

Use Node.js 20.19 or later and npm.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open [localhost:3000](http://localhost:3000). Select **Try the demo** to use ZenFlow with browser-local data. You can configure the cloud integrations independently.

## Cloud configuration

| Integration | Local configuration | Used for |
| --- | --- | --- |
| Firebase Authentication and Firestore | Copy your Firebase web app settings into the matching `VITE_FIREBASE_*` variables. Set `VITE_FIREBASE_DATABASE_ID` if the app uses a named database. | Account sign-in, profile, diary, exposure activity, and fallback practice history |
| MongoDB | Set `MONGODB_URI` to a database connection string. The database user needs read and write access and permission to create indexes. | Syncing mantra practice history across devices |
| Google Gemini | Set the server-side `GEMINI_API_KEY`. Override `GEMINI_MODEL` or `GEMINI_REQUESTS_PER_MINUTE` if needed. | ZenBot and mantra guidance, with local fallback guidance when unavailable |

Enable the Firebase sign-in providers you use and add the application’s hostnames to the Firebase Authentication authorized domains. The API verifies Firebase ID tokens against `VITE_FIREBASE_PROJECT_ID`. It does not need a shared JWT secret or a Firebase service account for verification.

Deploy the included owner-only Firestore rules to the same database the client uses. For the default database, run `firebase deploy --only firestore:rules --project <project-id>`. For a named database, configure the Firestore entry in `firebase.json` as an array with the database ID and rules file, then deploy to that database. [Firebase guidance for multiple databases](https://firebase.google.com/docs/firestore/manage-databases#deploy_rules)

The Firebase web API key is part of the client configuration. Keep the Gemini key and MongoDB connection string in `.env` or the deployment’s secret store.

## Build and verify

```sh
npm run lint
npm test
npm run build
npm start
```

The Express server serves the built browser assets from `dist/client` and the API under `/api`. `PORT` defaults to `3000`. The development and production servers use the same API handlers.

## Project layout

- `server.ts` starts Express and serves Vite in development or the browser build in production.
- `src/backend` implements the Gemini proxy, Firebase ID-token verification, and MongoDB session API.
- `src/context` manages authentication and account-scoped UI state.
- `src/services` handles Firebase profile data, offline mantra history, emergency contacts, and audio playback.
- `src/hooks/useMantraSession.ts` manages the mantra timer and playback lifecycle.
- `src/screens` contains the wellness flows.

## API and saved activity

`POST /api/gemini/chat` accepts `{ "input": "…" }`. `POST /api/gemini/mantra-guidance` accepts a mantra title in `selectedMantra.title` and a `duration` in seconds, with optional mood and intent.

All `/api/mantra/sessions` routes require a Firebase ID token in the bearer authorization header. The API supports listing, creating, reading, and updating the signed-in account’s sessions. Supply the same `sessionId` when retrying a create request to avoid duplicate sessions.

ZenFlow saves mantra practices locally before syncing. Unsent practices retry on sign-in or when the browser reconnects. Earlier browser-wide records remain on the device and require an explicit ownership decision before they can be moved into an account. Previously synced cloud records are still available through their original account. Daily vitals, demo records, and SOS contacts are saved in the browser. Messages sent to ZenBot and details requested for AI guidance may be processed by Google Gemini.

ZenFlow is a wellness tool. In an emergency, call your local emergency services.
