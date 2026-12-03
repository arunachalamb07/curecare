# CureCare — Smart Healthcare Appointment & Queue Management System

CureCare is a 24-hour hackathon MVP built for India (`asia-south1` / Mumbai Firebase region) with **Hospital Admin**, **Doctor**, and **Platform Admin** portals, strict deterministic queue/ETA scheduling, private medical license verification, and DPDP Act 2023-aligned consent and audit logging.

> **Privacy & Mock Data Notice:** All pre-seeded hospitals, doctors, license numbers, patient profiles, and prescriptions use synthetic demo data with zero real PII.

---

## 1. Project Structure

```text
curecare/
├── firebase.json              # Hosting, Firestore, Storage, Functions (asia-south1) & Emulators
├── firestore.rules            # Role-based access control & DPDP privacy rules
├── firestore.indexes.json     # Composite Firestore indexes
├── storage.rules              # Public doctorPhotos vs private licenses & records
├── functions/                 # Node.js 20 Firebase Cloud Functions (asia-south1)
│   ├── index.js
│   ├── src/
│   │   ├── queueEngine.js     # Deterministic token, ETA & cancel-promotion engine
│   │   ├── authFunctions.js   # createDoctorAccount with custom claims
│   │   ├── verificationFunctions.js
│   │   ├── queueFunctions.js  # Transactional queue mutations & FCM trigger hook
│   │   ├── recordFunctions.js # Consent-checked history & prescriptions
│   │   └── auditLogger.js
│   └── test/
│       └── queueEngine.test.js
└── web/                       # React + Vite + Tailwind CSS portal
    ├── .env.example
    └── src/
        ├── config/firebase.js
        ├── shared/queueEngine.js
        ├── services/          # Mock Backend (localStorage) + Live Firebase Backend adapter
        └── pages/
            ├── hospital/      # Profile + Geohash, Doctors + Licenses, Sessions & Live Queues
            ├── doctor/        # Start Session, DONE, Skip, Delay Note, Consent Gate & Rx Composer
            └── admin/         # Pending License Verifications & Read-only Audit Logs
```

---

## 2. Quick Start (Instant Demo Mode — No Firebase Keys Needed)

Demo Mode is enabled by default (`VITE_USE_MOCK_BACKEND=true` or when Firebase `.env` keys are unset), using a `localStorage`-persisted transactional simulator that mirrors the exact Firestore & Cloud Functions queue logic.

```bash
cd web
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in your browser.

### Demo Credentials (Password: `password123`)
| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **Hospital Admin** (`hospital_admin`) | `admin@hospital.demo` | Hospital profile + geohash, doctor + private license onboarding, doctor login creation, session scheduling, read-only live queues |
| **Doctor** (`doctor`) | `doctor@curecare.demo` | Start Session, **DONE**, **Skip** (2nd skip → `no_show`), Delay Note, consent-gated patient history, prescription + attachment composer |
| **Platform Admin** (`super_admin`) | `super@platform.demo` | Inspect private license docs, **Approve** / **Reject** (requires `reviewNote`), view read-only `auditLogs` |

*(You can also use the **1-Click Hackathon Demo Roles** buttons on the login screen.)*

---

## 3. Connecting Live Firebase (`asia-south1`)

1. Create a Firebase project in **Mumbai (`asia-south1`)** with Auth (Email/Password), Firestore, Cloud Storage, and Cloud Functions enabled.
2. Copy `web/.env.example` to `web/.env`, fill in your Firebase Web config, and set:
   ```env
   VITE_USE_MOCK_BACKEND=false
   VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
   ```
3. Install & deploy backend rules and Cloud Functions:
   ```bash
   cd functions
   npm install
   cd ..
   firebase deploy --only firestore:rules,firestore:indexes,storage,functions
   ```
4. For local emulator testing (`Auth: 9099`, `Functions: 5001`, `Firestore: 8080`, `Storage: 9199`):
   - Set `VITE_USE_FIREBASE_EMULATORS=true` in `web/.env`
   - Run `firebase emulators:start` from the `curecare/` root.

---

## 4. Queue & ETA Algorithm Rules

- **Confirmed vs Estimated Slots:** Tokens `1..15` (`confirmedLimit`) are `confirmed`; tokens `16..40` (`maxPerSession`) are `estimated` with UI rough-timing indicators.
- **ETA Formula:**
  - `patientsAhead` = count of appointments in the same `sessionId` with status in `["booked", "checked_in", "in_consultation"]` and `queueOrder < current.queueOrder`
  - `startPoint = max(now, session.startTime)`
  - `etaTime = startPoint + (patientsAhead * session.avgMinutes)`
- **Queue Transitions:**
  - **Start Session:** Moves first waiting patient to `in_consultation`.
  - **DONE:** Marks current patient `done`, advances next waiting patient, updates `currentToken`, recalculates all `patientsAhead` and `etaTime`.
  - **Skip:** 1st skip moves absent patient to end of queue (`queueOrder = maxOrder + 1`); 2nd skip marks `no_show`.
  - **Cancel:** Frees slot and promotes the first active `estimated` patient to `confirmed` if a `confirmed` slot opens up.

---

## 5. Running Unit Tests

```bash
node --test functions/test/queueEngine.test.js
```

---

## 6. 5-Minute Hackathon Demo Walkthrough

1. **Hospital Admin (`admin@hospital.demo`):**
   - Inspect **Hospital Profile** (auto-generated `geohash`).
   - Go to **Doctors & Licenses** → click **Add Doctor & License**, fill details + license info, and submit (`pending`, `isActive: false`).
2. **Platform Admin (`super@platform.demo`):**
   - Open **License Verifications**, inspect the pending license number, council, and private file path.
   - Try clicking **Reject** without a note (blocked by validation), then click **Approve & Activate**.
3. **Hospital Admin (`admin@hospital.demo`):**
   - Return to **Doctors & Licenses**, click **Create Doctor Login** on the newly approved doctor, and schedule a session under **Sessions & Queues**.
4. **Doctor (`doctor@curecare.demo`):**
   - Open **Today Queue** (pre-loaded with 17 tokens: 15 Confirmed + 2 Estimated).
   - Click **Start Session** → Token `#1` enters `in_consultation`.
   - Open **Clinical / Rx** on Token `#1` (`consentShareHistory: true`) to view past history & save a prescription; open **Record / Rx** on Token `#2` (`consentShareHistory: false`) to see the **"Patient has not allowed history sharing"** gate.
   - Click **Skip** on Token `#1` (moves to end of queue `#18`), then click **DONE** on Token `#2` to watch `currentToken`, `patientsAhead`, and `etaTime` recalculate live.
   - Cancel a `confirmed` token to watch Token `#16` auto-promote from **Estimated** to **Confirmed**.
5. **Platform Admin (`super@platform.demo`):**
   - Open **Audit Logs** to verify the immutable trail of approvals, record views, and prescription uploads.
