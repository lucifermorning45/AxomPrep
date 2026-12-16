# AxomPrep account setup

1. Create a Supabase project.
2. In Authentication → URL Configuration, add your deployed GitHub Pages URL to the allowed redirect URLs.
3. Run the complete contents of \`supabase/schema.sql\` in the Supabase SQL Editor.
4. Copy \`supabase-config.example.js\` to \`supabase-config.js\` in the repository root.
5. Replace its URL and anon/publishable key with the values from Supabase Project Settings → API. Never use a service-role key in browser code.
6. Enable Email in Authentication → Providers. Keep email confirmation enabled. Configure SMTP for reliable production delivery.
7. Test registration, email verification, login, profile editing, password reset and sign-out on desktop and mobile. Test with two accounts and confirm they cannot access each other's profiles.

This first release adds secure email/password accounts and student profile storage. Name, preferred exam and language are required; phone is optional. Anonymous visitors can still use the existing quiz system. Quiz statistics remain local to the browser for now; cross-device progress sync is a separate phase. Do not merge until the Supabase project is configured and these tests pass.
