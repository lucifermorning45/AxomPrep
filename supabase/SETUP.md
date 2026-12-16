# AxomPrep username/password account setup

1. Create a Supabase project.
2. Run the complete contents of \`supabase/schema.sql\` in the Supabase SQL Editor.
3. In Supabase Authentication → Providers, enable Email/password authentication. The student is not asked for an email address; the backend uses a private, deterministic internal login identifier only because Supabase Auth's password API requires an email or phone identifier.
4. Deploy the Edge Function in \`supabase/functions/register-username/index.ts\` as \`register-username\`. It uses the server-side \`SUPABASE_SERVICE_ROLE_KEY\` environment secret and must never expose that key to the browser.
5. Copy \`supabase-config.example.js\` to \`supabase-config.js\` and add your Supabase project URL and public anon/publishable key.
6. Test registration, duplicate usernames, login, profile editing, sign-out, row-level security and desktop/mobile layouts.

Usernames are unique and normalized to lowercase. Allowed characters: letters, numbers, dots, underscores and hyphens (3–24 characters). Passwords must be at least 8 characters. Name, preferred exam and language are required; phone is optional.

Important: because students do not provide an email address, there is no email verification or self-service password-reset email. A lost password cannot currently be recovered by the student. Add a verified recovery method (for example, phone OTP) or a carefully designed support process before public launch. Do not collect or store passwords in the profiles table.

The existing quiz engine remains independent; anonymous visitors can still practise. Quiz progress remains device-local in this first release.
