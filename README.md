# AxomPrep 2.0 — Assam Exam Preparation Website

A responsive static website starter for Assam-focused competitive exam preparation. Built with HTML, CSS and vanilla JavaScript; suitable for GitHub Pages.

## Included
- English, Assamese and Hindi interface translations for key navigation, hero, test and plan headings.
- Mock test series for ADRE, Assam Police, Forest, TET, APSC and other objective exams.
- Assam-focused sample questions covering geography, history, culture, polity and environment, plus general aptitude.
- Timed quizzes, answer selection, score calculation and answer explanations.
- Free and Pro-labelled test access flow.
- Prototype admin dashboard to create tests, add questions, delete tests, export and restore JSON backups.
- Responsive layout for desktop and mobile.

## Run locally
Open `index.html` in a browser. For best results, use a local static server (for example, VS Code Live Server).

## Publish with GitHub Pages
1. Create a GitHub repository (for example `axomprep`).
2. Upload `index.html`, `style.css`, `app.js` and this README.
3. In the repository, open **Settings → Pages**.
4. Choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the site.

## Admin panel
Click **Admin** in the header.
- Create a test under **Add test**.
- Add MCQs and explanations under **Question banks**.
- Delete tests from **Overview**.
- Export/restore all tests as JSON under **Backup**.

The prototype saves admin changes in the current browser using `localStorage`. These changes are not automatically shared with other visitors or devices. Anyone who opens the static site can inspect its JavaScript and use the admin controls; this is **not secure authentication**.

## Important production requirements
This version is a front-end prototype, not a complete paid exam platform:
- **Payments:** the Pro button is a demo. Connect a provider such as Razorpay or Stripe on a trusted server and verify payment before granting access. Never unlock paid content based only on a browser-side flag.
- **Student accounts:** add a backend authentication service (for example Supabase or Firebase).
- **Shared question management:** store tests and questions in a database with server-side admin roles and access rules.
- **Paid content security:** serve premium questions only after server-side entitlement checks. In a static site, users can inspect client-side question data.
- **Language coverage:** the interface has starter translations. The current sample MCQs are primarily in English. Add reviewed Assamese and Hindi translations for every question, option and explanation before launching multilingual tests.
- **Content quality:** sample questions are starter examples, not official papers. Verify facts, syllabus alignment, answer keys and current affairs against authoritative sources before publishing.

## Suggested next step
Deploy the static preview first. For a real launch with secure admin login, shared question banks, student progress and payments, add a backend (Supabase/Firebase or a custom API) and a payment gateway.
