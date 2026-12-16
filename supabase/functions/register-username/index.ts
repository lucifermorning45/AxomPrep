import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "Method not allowed." }), { status: 405, headers: cors });

  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const fullName = String(body.full_name ?? "").trim();
    const preferredExam = String(body.preferred_exam ?? "");
    const preferredLanguage = String(body.preferred_language ?? "english");
    const phone = body.phone == null || String(body.phone).trim() === "" ? null : String(body.phone).trim();

    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      return new Response(JSON.stringify({ ok: false, error: "Username must be 3–24 characters and use letters, numbers, dots, underscores or hyphens." }), { status: 400, headers: cors });
    }
    if (password.length < 8 || password.length > 72) {
      return new Response(JSON.stringify({ ok: false, error: "Password must be between 8 and 72 characters." }), { status: 400, headers: cors });
    }
    if (fullName.length < 1 || fullName.length > 80) {
      return new Response(JSON.stringify({ ok: false, error: "Please enter a name of 1–80 characters." }), { status: 400, headers: cors });
    }
    if (!["adre3","adre4","assam-police","apsc","assam-tet","other"].includes(preferredExam) ||
        !["english","assamese","hindi"].includes(preferredLanguage) ||
        (phone && phone.length > 20)) {
      return new Response(JSON.stringify({ ok: false, error: "Please check your exam, language and phone details." }), { status: 400, headers: cors });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server authentication is not configured.");
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

    const { data, error } = await admin.auth.admin.createUser({
      email: username + "@login.axomprep.invalid",
      password,
      email_confirm: true,
      user_metadata: {
        username,
        full_name: fullName,
        preferred_exam: preferredExam,
        preferred_language: preferredLanguage,
        phone,
      },
    });
    if (error || !data.user) {
      // Keep account-existence details private to reduce username enumeration.
      return new Response(JSON.stringify({ ok: false, error: "Could not create this account. The username may already be taken." }), { status: 409, headers: cors });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 201, headers: cors });
  } catch (_error) {
    return new Response(JSON.stringify({ ok: false, error: "Account service is temporarily unavailable. Please try again later." }), { status: 500, headers: cors });
  }
});
