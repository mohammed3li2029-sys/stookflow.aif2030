import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const baseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const clientId = Deno.env.get("GOOGLE_DRIVE_CLIENT_ID") || "";
const clientSecret = Deno.env.get("GOOGLE_DRIVE_CLIENT_SECRET") || "";
const callbackUrl = baseUrl + "/functions/v1/drive-auth";
const appOrigin = "https://mohammed3li2029-sys.github.io";
const admin = createClient(baseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const cors = {
  "Access-Control-Allow-Origin": appOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store"
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...cors, "Content-Type": "application/json" }
  });
}

async function hash(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

async function encrypt(text: string) {
  const keyBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clientSecret));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...iv, ...new Uint8Array(encrypted)));
}

async function isRoot(email: string) {
  const { data, error } = await admin.from("root_admins").select("email").eq("email", email).maybeSingle();
  if (error) throw new Error("Could not check administrator access");
  return !!data;
}

function callbackResponse(success: boolean) {
  const status = success ? "connected" : "error";
  // Redirect to the app instead of rendering HTML on an Edge Function domain.
  return new Response(null, {
    status: 303,
    headers: { Location: appOrigin + "/stookflow.aif2030/?drive_connection=" + status, "Cache-Control": "no-store" }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = new URL(req.url);
  try {
    if (req.method === "GET" && (url.searchParams.has("code") || url.searchParams.has("error"))) {
      const state = url.searchParams.get("state");
      if (!state) return callbackResponse(false);
      const { data: pending, error } = await admin.from("drive_oauth_states")
        .delete().eq("state_hash", await hash(state))
        .gt("expires_at", new Date().toISOString()).select().maybeSingle();
      if (error || !pending || !(await isRoot(pending.email))) return callbackResponse(false);
      if (url.searchParams.has("error")) return callbackResponse(false);
      const exchange = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        body: new URLSearchParams({
          code: url.searchParams.get("code")!,
          client_id: clientId, client_secret: clientSecret,
          redirect_uri: callbackUrl, grant_type: "authorization_code",
          code_verifier: pending.verifier
        })
      });
      const tokens = await exchange.json();
      if (!exchange.ok || !tokens.refresh_token || !tokens.access_token) return callbackResponse(false);
      if (!String(tokens.scope || "").split(" ").includes("https://www.googleapis.com/auth/drive.file")) {
        return callbackResponse(false);
      }
      const accountResponse = await fetch("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)", {
        headers: { Authorization: "Bearer " + tokens.access_token }
      });
      if (!accountResponse.ok) return callbackResponse(false);
      const account = await accountResponse.json();
      const { error: saveError } = await admin.from("drive_connection").upsert({
        id: "factory", refresh_token_encrypted: await encrypt(tokens.refresh_token),
        account_email: account.user.emailAddress, connected_by: pending.email,
        connected_at: new Date().toISOString()
      });
      if (saveError) return callbackResponse(false);
      return callbackResponse(true);
    }

    if (req.method !== "POST") return json({ error: "Authentication required" }, 401);
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer /i, "");
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user?.email) return json({ error: "Sign in required" }, 401);
    const email = auth.user.email.toLowerCase();
    if (!(await isRoot(email))) return json({ error: "System administrator required" }, 403);
    const body = await req.json();
    if (body.action === "status") {
      const { data, error } = await admin.from("drive_connection")
        .select("account_email,connected_at").eq("id", "factory").maybeSingle();
      if (error) throw new Error("Could not read connection");
      return json({ configured: !!clientId && !!clientSecret, connected: !!data, account: data });
    }
    if (body.action !== "connect") return json({ error: "Unknown action" }, 400);
    if (!clientId || !clientSecret) return json({ error: "Google credentials are missing" }, 503);
    const state = crypto.randomUUID() + crypto.randomUUID();
    const verifier = crypto.randomUUID() + crypto.randomUUID();
    const challengeBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(challengeBytes)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await admin.from("drive_oauth_states").delete().lt("expires_at", new Date().toISOString());
    const { error } = await admin.from("drive_oauth_states").insert({
      state_hash: await hash(state), verifier, email,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    });
    if (error) throw new Error("Could not start authorization");
    const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    google.search = new URLSearchParams({
      client_id: clientId, redirect_uri: callbackUrl, response_type: "code",
      scope: "https://www.googleapis.com/auth/drive.file", access_type: "offline",
      prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256"
    }).toString();
    return json({ url: google.toString() });
  } catch {
    return req.method === "GET" ? callbackResponse(false) : json({ error: "Drive connection could not be completed" }, 500);
  }
});

