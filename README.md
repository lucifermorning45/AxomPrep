# AxomPrep

AxomPrep is a static GitHub Pages practice site for Assam-focused exam preparation.

## Student accounts (Supabase)

Student accounts use **username + password**. Full name and target exam are required; email and phone are optional. An optional email is stored as contact information only; it is not used for login or password recovery.

### Important Supabase authentication setting
This implementation creates an internal, non-deliverable email alias from each username because Supabase's built-in password provider expects an email identifier. In Supabase Dashboard, open **Authentication -> Providers -> Email** and turn **Confirm email OFF**. If confirmation remains enabled, users cannot receive a confirmation message at the generated alias and sign-in will not complete. Students without a real email address cannot use email-based password recovery.

### Connect your Supabase project
1. Open https://supabase.com/dashboard and select your project.
2. Go to **Project Settings -> API** and copy the Project URL and public anon/publishable key.
3. Add those values to `supabase-config.js`. Never add a service_role or secret key.
4. Run the complete `schema.sql` in **SQL Editor**. Re-running it safely adds the optional contact email column and refreshes the signup trigger.
5. In **Authentication -> URL Configuration**, set the Site URL to `https://lucifermorning45.github.io/AxomPrep/` and add it to allowed Redirect URLs.

The database trigger creates each profile and stores the optional contact email. A unique case-insensitive index protects usernames. Row Level Security restricts profile reads to the signed-in owner. Browser code uses only the public key; database policies are the security boundary.

## Limitations
- Username/password authentication does not verify the student's identity by email.
- No password reset UI, profile editing, or cloud-synced quiz attempts yet.
- Existing practice progress remains in local browser storage and does not sync to the account.
- Do not announce accounts as live until the actual Supabase URL/key are configured and registration, login and logout have been tested.
- Practice questions are independent model questions, not official exam questions.
