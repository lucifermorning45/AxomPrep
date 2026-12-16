# AxomPrep — GitHub Pages upload package

This package is a static, GitHub Pages-ready AxomPrep starter. It includes a working, mobile-responsive practice interface and 100 independently authored English model questions for ADRE-oriented general practice.

## What works immediately
- Free practice; no account, payment or backend is required.
- Mixed or subject-filtered practice.
- 50-, 75- and 100-question set sizes. A selected subject can contain fewer than the requested size; the UI uses all available questions in that subject.
- Untimed practice by default, with a separate 60-minute timed mode.
- Four-option questions, instant answer feedback and explanations, final review.
- Local device statistics stored in the browser (not synced across devices).
- Mobile-responsive layout.

## Upload to GitHub Pages
1. Download and extract this ZIP.
2. Open your GitHub repository (or create one).
3. Upload **the contents of this folder** to the repository root. `index.html` must be at the root, alongside `app.js`, `style.css` and the `question-bank/` folder.
4. Commit the files to the `main` branch.
5. In GitHub, open **Settings → Pages**. Select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to finish publishing. Open the Pages URL shown in Settings → Pages.

Do not upload only the ZIP file; extract it and upload the files/folders inside it.

## Important content and exam-pattern note
The supplied SLRC-2024 Paper III sample shows a 150-question, 150-mark, three-hour paper with 0.25 negative marking. The supplied Paper IV sample shows 150 questions and 175 marks: Q1–125 carry 1 mark each and Q126–150 carry 2 marks each, with corresponding 0.25/0.5 negative marking. These are sample-paper details, not a guarantee of the current ADRE/DHS/SSC/NTPC/SI pattern. Check the current official recruitment notification before relying on exam duration, syllabus, marks or negative marking. This starter does not claim to reproduce any official paper.

The 100 questions in `question-bank/adre-model-100-en.json` are newly written model practice questions. Uploaded commercial textbooks and previous-year papers were used only as broad topic/format references; their question wording and answer selections have not been copied. Please fact-check the bank and have a subject expert review it before presenting it as an authoritative paid product.

## Student accounts (Supabase setup required)
This branch adds username/password registration and sign-in, profile editing and a student profile table protected by row-level security. Students do not enter an email address. Supabase Auth still requires an internal identifier, which is generated server-side and never shown as a student email address. Phone is optional.

Deploy the `register-username` Edge Function, run `supabase/schema.sql`, configure the browser's public anon/publishable key and follow `supabase/SETUP.md`. A no-email account cannot use email verification or email password recovery; configure an alternative recovery method before public launch.

Never put the Supabase service-role key in browser code. The existing quiz engine remains separate, anonymous practice is preserved, and quiz statistics remain device-local in this first account release.

## Supported exam direction
The starter question bank is ADRE-oriented and includes Assam history, geography and culture, Indian polity/history/geography, general science, mathematics, reasoning and English. DHS, SSC, RRB NTPC and Assam Police SI are shown as future target profiles only; the current 100-question bank is not a complete syllabus-specific bank for those exams yet.

## Files
- `index.html` — page structure
- `style.css` — responsive design
- `app.js` — practice and scoring logic
- `question-bank/adre-model-100-en.json` — original 100-question English bank
- `supabase/schema.sql` — student profile schema and row-level security
- `supabase/functions/register-username/index.ts` — server-side username registration
- `supabase/SETUP.md` — account setup and testing guide
- `supabase-config.example.js` — public browser configuration template
