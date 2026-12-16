# AxomPrep

AxomPrep is a static GitHub Pages practice site for Assam-focused exam preparation.

## Student accounts (Supabase)

The student registration and login UI is implemented, but it will remain disconnected until you connect your own Supabase project.

### Registration fields
- Full name (required)
- Username (required and unique, case-insensitive)
- Email address (required for Supabase email/password verification and account recovery)
- Phone number (optional)
- Target exam (required)
- Password and confirmation (required)

Login currently uses email + password. Username is a unique student profile name; it is not a login identifier. Supporting username-based login safely needs a trusted server-side Edge Function and should not expose student email addresses through a public lookup endpoint.

### Connect your Supabase project
1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings -> API** and copy the Project URL and the public anon/publishable key.
3. Put those two public values in `supabase-config.js`. Do not put a service-role or secret key in this file.
4. Open **SQL Editor** in Supabase and run the complete `schema.sql` file.
5. In **Authentication -> URL Configuration**, set the Site URL to your GitHub Pages URL: `https://lucifermorning45.github.io/AxomPrep/`.
6. Add the same URL (and any local development URL you use) to the allowed Redirect URLs.
7. For real signups, keep email confirmation enabled and configure an SMTP provider in Supabase Auth for reliable delivery. Test signup, confirmation, login, logout, duplicate usernames and password reset before announcing accounts are live.

The schema creates a profile row automatically on signup and enforces unique usernames. Row Level Security limits profile reads to the signed-in owner. Browser code uses only the public key; database policies are the security boundary.

## Current limitations
- Email is required for email/password authentication; phone is optional.
- Password reset UI, profile editing, cloud-synced quiz attempts and username-based login are not included yet.
- Existing practice progress remains in local browser storage; account login does not yet sync it.
- Do not describe the account feature as live until your Supabase URL/key are configured and the full email confirmation flow has been tested.
- The question bank remains model practice content, not official exam questions.
