# HisaabKitab: AI Build Guide (single source of truth)

Read this whole file before writing any code. Last updated: 2026-10-26.
Any AI assistant (Claude Code, Cursor, Copilot, etc.) working in this folder must follow it.

## 0. Rules for the AI (anti-hallucination)

1. **Use only what is written here.** Table names, column names, screen names, action names, colors and error codes below are final. Do not invent new ones. If something is missing, **stop and ask the owner (Aditya)**; do not guess.
2. **Never invent a package, function, CLI flag or API.** Before using a library, check it exists in `package.json` or in its official docs (docs.expo.dev, developers.google.com/apps-script, reactnative.dev). If you cannot verify it, say "unverified" and ask.
3. **Do not state version numbers from memory.** Read them from the installed project (`package.json`, `npx expo --version`). Versions change.
4. **Do not add features** that are not in section 4 (Scope). Ideas go in section 12 as suggestions, not code.
5. **Money is sensitive.** Never use floating point for money. Follow section 6 exactly.
6. **Run it, do not assume it.** After a change, run the app or the script and report what actually happened. Never claim "tested" or "works" without running it.
7. **Mark guesses.** If you must assume something, write `ASSUMPTION:` next to it and tell the owner.
8. **Do not store or print real passwords, tokens or the Apps Script URL** in code, logs or commits. Use the config file in section 8.
9. If this file conflicts with an older file (`HisaabKitab_Database.md`), **this file wins**. The older file describes a SQL design; the real backend is Google Sheets (section 5).

## 1. What the app is

A simple lending ledger for one purpose: a user records money **received** from lenders and money **returned** to them, and sees how much is **still to return**.

- Not a full expense tracker. No categories, budgets, accounts or charts.
- Currency: INR (₹) only.
- Language: English only (v1).
- Platform: Android (APK). iOS is out of scope.

## 2. Glossary (use these exact meanings)

| Term | Meaning |
|---|---|
| User | A person who logs in. Accounts are created by the **admin**. |
| Admin | The owner (Aditya). Edits the Google Sheet by hand: creates users and sets passwords. There is **no admin screen** in the app. |
| Lender | A person the user borrowed money from. Only `name` is required. |
| Entry | One money event with one lender: `received` or `returned`. |
| Received | The user got money from the lender. Increases what is owed. |
| Returned | The user paid money back. Decreases what is owed. |
| Pending | `sum(received) − sum(returned)`. Always calculated, never stored. |
| Settled | A lender whose pending is exactly 0. |

## 3. Tech decisions (final unless the owner changes them)

| Area | Decision | Notes |
|---|---|---|
| App framework | Expo (React Native), TypeScript | Create with the current official template: `npx create-expo-app@latest`. |
| Navigation | `expo-router` | Official file-based routing. Verify in docs before use. |
| Build | `eas build --local` on **WSL2 (Ubuntu)** | Avoids the cloud build limit. Needs Node, `eas-cli`, JDK and Android command-line tools (no Android Studio). Check docs.expo.dev for the current required JDK version. |
| Day-to-day testing | Expo Go on the phone | Does not use any build quota. |
| Backend | Google Sheets + Google Apps Script web app | Details in section 5. |
| Login | Phone + password, set by the admin | **No OTP, no sign-up screen.** |
| Token storage on phone | `expo-secure-store` | Never AsyncStorage for the token. |
| Data fetching | Plain `fetch` to one Apps Script URL | No other backend. |

**Not allowed without asking:** Firebase, Supabase, Redux, any ORM, any UI kit that changes the look in section 7.

## 4. Scope (v1)

In scope, exactly these 6 screens:

| # | Screen | Design file (source) | Route (proposed) |
|---|---|---|---|
| 1 | Log in | `design/source/Login.dc.html` | `/login` |
| 2 | Home (lenders + totals) | `design/source/Main.dc.html` | `/` |
| 3 | Add lender | `design/source/AddLender.dc.html` | `/add-lender` |
| 4 | Lender ledger | `design/source/Ledger.dc.html` | `/lender/[id]` |
| 5 | Add entry | `design/source/AddEntry.dc.html` | `/lender/[id]/add-entry` |
| 6 | Profile | `design/source/Profile.dc.html` | `/profile` |

Preview of all screens: `design/HisaabKitab_Screens.html`. The `.dc.html` files only open on the design canvas; use them as a visual and text reference, not as code to copy.

**Out of scope for v1 (do not build):** sign-up, OTP, forgot-password flow, change-password, edit or delete entry, edit or delete lender, search, export/PDF, notifications, multi-currency, dark mode, iOS.

## 5. Backend: Google Sheets + Apps Script

### 5.1 Sheet tabs and columns (exact)

**`users`** (admin edits by hand)

| Column | Type | Notes |
|---|---|---|
| `id` | text | UUID. Admin may leave blank; the script fills it on first login. |
| `name` | text | required |
| `phone` | text | required, unique, 10 digits, **format the column as Plain text** (Sheets drops leading zeros and may convert to a number). |
| `email` | text | optional |
| `password_plain` | text | admin types a temporary password here |
| `password_hash` | text | filled by the script |
| `salt` | text | filled by the script |
| `active` | boolean | `TRUE` to allow login. Anything else blocks login. |
| `created_at` | text | ISO 8601 |

**`lenders`**: `id`, `user_id`, `name` (required), `contact` (optional), `created_at`

**`entries`**: `id`, `lender_id`, `user_id`, `type` (`received` or `returned`), `amount_paise` (integer), `entry_date` (`YYYY-MM-DD`), `remarks` (optional), `created_at`

**`sessions`**: `token`, `user_id`, `expires_at` (ISO 8601)

Note: `entries` has `user_id` here (the older SQL file did not). It makes the ownership check one lookup. Every read/write must verify `user_id` matches the logged-in user.

### 5.2 Apps Script rules

- Deploy as a Web app. Execute as: **Me**. Who has access: **Anyone** (the app cannot sign in to Google). Because of this, **all security is the token check in the script.**
- The app sends `POST` with a JSON body as text (`Content-Type: text/plain`). Read it with `JSON.parse(e.postData.contents)`. Return JSON with `ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)`.
- Wrap every write in `LockService.getScriptLock()` (`waitLock`) so two requests cannot collide.
- IDs: `Utilities.getUuid()`. Hash: `Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + password)`, then Base64 or hex. This is weaker than bcrypt but bcrypt is not available in Apps Script. Say so if asked.
- Apps Script has quotas and is slow (roughly seconds per call). Do not loop calls from the app; fetch lists in one call.
- **Unverified here, check the official docs before relying on them:** exact quota numbers, redirect behavior of the `/exec` URL in React Native `fetch`, and whether the response needs special CORS handling (only relevant if a web build is ever made).

### 5.3 API contract (one endpoint, `action` field)

Request: `{ "action": "<name>", "token": "<string, except login>", ...params }`
Success: `{ "ok": true, "data": ... }`
Failure: `{ "ok": false, "error": { "code": "<CODE>", "message": "<text>" } }`

| action | params | returns (`data`) |
|---|---|---|
| `login` | `phone`, `password` | `{ token, user: { id, name, phone, email } }` |
| `me` | none | `{ user, totals: { received_paise, returned_paise, pending_paise }, lender_count }` |
| `listLenders` | none | `[ { id, name, contact, received_paise, returned_paise, pending_paise, last_entry: { type, amount_paise, entry_date } or null } ]` |
| `addLender` | `name`, `contact?` | the new lender object |
| `listEntries` | `lender_id` | `{ lender, totals, entries: [ { id, type, amount_paise, entry_date, remarks, created_at } ] }` newest first |
| `addEntry` | `lender_id`, `type`, `amount_paise`, `entry_date`, `remarks?` | the new entry object |

Error codes (only these): `BAD_REQUEST`, `INVALID_LOGIN`, `ACCOUNT_DISABLED`, `UNAUTHORIZED` (missing, expired or unknown token), `NOT_FOUND`, `FORBIDDEN` (lender belongs to another user), `SERVER_ERROR`.

Rules:
- Login failure always returns `INVALID_LOGIN` with the same message, whether the phone or the password was wrong.
- Token: random UUID, valid 30 days (`ASSUMPTION:` owner can change this), stored in `sessions`.
- On `login`, if `password_plain` is not empty: compute salt and hash, save them, **clear `password_plain`**, then continue.
- Reads and writes must filter by the logged-in `user_id`. Never trust a `user_id` sent by the app.

## 6. Money and validation rules

- Store and calculate money as **integer paise** (`₹1 = 100 paise`). The sheet has no decimal type and floating point causes rounding errors. Convert to rupees only for display.
- Display format: Indian grouping, `₹11,000` (use `toLocaleString('en-IN')`). Show decimals only if paise is not a multiple of 100.
- `amount_paise` must be an integer greater than 0.
- `type` must be exactly `received` or `returned`.
- `entry_date` must be a valid `YYYY-MM-DD`; default today; future dates allowed? `ASSUMPTION:` not allowed. Ask the owner.
- `name` required, trimmed, 1 to 100 characters. `contact` optional, 10 digits if present.
- Pending is always calculated from entries. Never store it.
- If a `returned` entry would make pending go below 0, `ASSUMPTION:` allow it but show a warning "You are returning more than you owe". Ask the owner to confirm.

## 7. Design rules (match the screens)

Fonts (Google Fonts): **Bricolage Grotesque** (headings, big numbers), **Manrope** (body). Use `expo-font` / `@expo-google-fonts/*` packages; verify the package names in the docs.

| Token | Value | Use |
|---|---|---|
| Background | `#F4F5F1` | screen background |
| Surface | `#FFFFFF` | cards, inputs |
| Ink | `#14201B` | main text |
| Muted | `#5B6761` | secondary text |
| Line | `#E1E5DF` | borders, dividers |
| Input border | `#8C968F` | field borders |
| Primary | `#0E3B2E` | hero card, main buttons |
| Accent | `#CFE86A` | "Add lender" button, progress bar |
| Received | `#1B4FBF` (bg `#E6EDFB`) | received amounts and icons |
| Returned | `#A8480A` (bg `#FBEBDD`) | returned amounts and icons |
| Settled | `#1D5A44` (bg `#E4EFE9`) | settled chip, info notes |

- Frame size: designed at 390 × 844. Touch targets at least 44 px. Buttons are 56 px tall, fully rounded.
- Received uses a plus sign, blue and a down-left arrow. Returned uses a minus sign, orange and an up-right arrow. Never rely on color alone.
- No emoji. Icons are simple stroke icons (use `lucide-react-native` or `@expo/vector-icons`; verify installed).
- Copy text: use the wording in the design files. Do not rewrite it.

## 8. Configuration and secrets

- Put the Apps Script URL in `app.config.ts` `extra` or an `.env` file read by Expo (`EXPO_PUBLIC_API_URL`). Verify the current Expo env-variable convention in the docs.
- `.env` is in `.gitignore`. Never commit it.
- The Google Sheet is private (only the owner). The Apps Script URL is the only public door, protected by the token check.

## 9. Suggested folder structure

```
HisaabKitab/
  CLAUDE.md                  <- this file
  HisaabKitab_Database.md    <- old SQL design (reference only)
  design/                    <- screens (preview + source)
  backend/Code.gs            <- Apps Script (copy-pasted into the script editor)
  app/                       <- Expo app (expo-router screens)
    src/api.ts               <- the ONLY file that calls fetch
    src/money.ts             <- paise <-> rupees, formatting
    src/theme.ts             <- tokens from section 7
```

Keep every network call in `src/api.ts` so the backend can be swapped later (for example to Supabase) without touching screens.

## 10. Build and run (Windows + WSL2)

1. Install WSL2 with Ubuntu. Work **inside the Linux filesystem** (for example `~/hisaabkitab`), not under `/mnt/d`, to avoid slow, broken builds.
2. In Ubuntu: install Node (LTS), JDK (version from the Expo docs), the Android command-line tools, and set `ANDROID_HOME`. Install `eas-cli`.
3. Daily development: `npx expo start`, open in Expo Go on a real phone.
4. APK: `eas build --platform android --profile preview --local`, with this in `eas.json`:
   `"preview": { "android": { "buildType": "apk" } }`
5. Copy the APK to the phone and install it.

Unverified here: exact tool versions, whether `--local` still needs `eas login`, and how signing credentials are handled locally. Check docs.expo.dev/build and report what you find.

## 11. Definition of done (test checklist)

Run these with the real app against the real script and report pass/fail for each:

1. Admin adds a user row with `active=TRUE` and a `password_plain`. Login works. After login, `password_plain` is empty and `password_hash` and `salt` are filled.
2. Wrong password and unknown phone give the **same** `INVALID_LOGIN` message.
3. `active=FALSE` blocks login with `ACCOUNT_DISABLED`.
4. Add a lender with only a name. Add one with a contact.
5. Add received ₹10,000, received ₹5,000, returned ₹4,000 on one lender. Pending shows ₹11,000.
6. Add received ₹2,000 and returned ₹2,000 on another lender. It shows "Settled".
7. Home totals: received ₹17,000, returned ₹6,000, pending ₹11,000, "35% returned".
8. Log in as a second user. They see none of the first user's lenders. Calling `listEntries` with the first user's `lender_id` returns `FORBIDDEN`.
9. A request with no token or an expired token returns `UNAUTHORIZED` and the app goes to the Log in screen.
10. Amount `0`, negative, or text is rejected before saving.
11. Two quick saves do not lose or duplicate a row.
12. Log out clears the stored token.

## 12. Open questions for the owner (do not decide silently)

- Final app name and Android package id (for example `com.atreya.hisaabkitab`)? `UNDECIDED`
- Are future-dated entries allowed? `UNDECIDED`
- Can a user return more than they owe? `UNDECIDED`
- Session length (30 days assumed)? `UNDECIDED`
- Do users need edit/delete for mistakes in v1? Currently **no**, so a wrong entry must be fixed by the admin in the sheet. `UNDECIDED`
- Will the app go to the Play Store or be shared as an APK only? `UNDECIDED`

## 13. Skills and tools that help (Claude only)

These exist in the owner's Claude setup. Other AI tools will not have them.

| Task | Use |
|---|---|
| Change or add screens | Design canvas (artifact "HisaabKitab App Screens"), `frontend-design` |
| Review architecture choices | `engineering:system-design`, `engineering:architecture` |
| Review code before merging | `engineering:code-review` |
| Fix an error | `engineering:debug` |
| Plan tests | `engineering:testing-strategy` |
| Pre-release check | `engineering:deploy-checklist` |
| README and docs | `engineering:documentation` |
| Test a web build in the browser | `claude-in-chrome` or the built-in browser |
| App icon and store graphics | Canva tools |

## 14. How to answer the owner

- Say what you ran and what the real output was.
- List anything you could not verify.
- Keep explanations short and in plain English. The owner is comfortable with Python and AWS but is new to mobile builds.
- When unsure, ask one specific question instead of guessing.
