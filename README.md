# EAR — Baptism Records

A member-facing lookup for baptism certificates (by permanent access code, e.g. `EAR-1234`)
plus an admin panel to create, edit, archive, and PDF-export records. Built with React, Tailwind
CSS, lucide-react, Firebase (Auth + Firestore + Cloud Functions), and jsPDF.

## How it works

- **Members** never search or log in. They enter their permanent code on the home page and see
  (and can download as PDF) only that one record.
- **Admin** (you) signs in at `/admin` with Firebase Auth (email/password) and can create new
  records (auto-generating a unique code), edit existing ones, mark records as archived, and
  export any certificate as a PDF.
- **Firestore security rules block all direct client reads/writes.** Every read or write goes
  through a Cloud Function, which is the only thing allowed to touch the `baptismRecords`
  collection. This is what makes the code-only access model actually secure.
- **Rate limiting**: the public lookup function tracks attempts per IP in a `rateLimits`
  collection and blocks further attempts after 5 failures in 15 minutes, to prevent brute-forcing
  the 10,000 possible `EAR-0000`–`EAR-9999` codes.

## 1. Create the Firebase project

1. Go to the [Firebase console](https://console.firebase.google.com) and create a **new** project
   (separate from the main church website's project, as planned).
2. Enable **Firestore** (production mode).
3. Enable **Authentication** → **Email/Password** sign-in method.
4. Create your one admin user under Authentication → Users (this is the only account that should
   ever exist here — there's no self-signup).
5. Copy that user's **UID** — you'll need it below.

## 2. Configure the frontend

```bash
npm install
cp .env.example .env
```

Fill in `.env` with your new project's config values (Project settings → General → Your apps →
Web app → SDK setup and configuration).

## 3. Configure and deploy Cloud Functions

```bash
npm install -g firebase-tools   # if you don't have it
firebase login
firebase use --add              # select your new project

cd functions
npm install
cd ..

firebase functions:config:set admin.uid="PASTE_YOUR_ADMIN_UID_HERE"

firebase deploy --only functions,firestore:rules
```

## 4. Run locally

```bash
npm run dev
```

- Member lookup: `http://localhost:5173/`
- Admin panel: `http://localhost:5173/admin`

## 5. Deploy the site

```bash
npm run build
firebase deploy --only hosting
```

## Notes

- **Codes never change.** The UI intentionally disables regenerating a code once a record has
  been created — that's the whole point of a permanent code.
- **Lost codes**: there's no self-service recovery by design (that would reopen the
  brute-force/impersonation risk). Point members to contact the church office in person; you can
  look their record up in the admin panel and share the code with them after verifying identity.
- **PDF export** works from both the member's certificate view and the admin table, using the
  same certificate layout (`src/utils/pdfExport.js`).
