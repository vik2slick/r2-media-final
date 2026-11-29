// CMS login, step 1 (GET /api/auth): send the editor to GitHub to sign in.
// Needs GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET (a GitHub OAuth App; see README "Content editor").
export async function onRequestGet({ request, env }) {
  if (!env.GITHUB_CLIENT_ID) return new Response("CMS login isn't set up yet: add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.", { status: 500 });
  const url = new URL(request.url);
  const state = crypto.randomUUID();
  const github = new URL("https://github.com/login/oauth/authorize");
  github.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
  github.searchParams.set("redirect_uri", `${url.origin}/api/callback`);
  github.searchParams.set("scope", url.searchParams.get("scope") === "public_repo" ? "public_repo" : "repo");
  github.searchParams.set("state", state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: github.toString(),
      "Set-Cookie": `cms_oauth_state=${state}; Path=/api/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store",
    },
  });
}
