// CMS login, step 2 (GET /api/callback): GitHub sends the editor back here. We swap the one-time code
// for an access token and hand it to the editor window at /admin (same site only).
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)cms_oauth_state=([^;]+)/);
  if (!code || !state || !cookie || cookie[1] !== state) return page(url.origin, "error", { message: "Sign-in expired or was tampered with. Close this window and try again." });

  let data = {};
  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "r2-media-cms" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
    });
    data = await res.json();
  } catch {
    data = { error: "GitHub didn't answer. Try again." };
  }
  if (!data.access_token) return page(url.origin, "error", { message: data.error_description || data.error || "Sign-in failed." });
  return page(url.origin, "success", { token: data.access_token, provider: "github" });
}

// Decap CMS handshake: say hello to the opener, then send the result to it (only to our own origin)
function page(origin, status, content) {
  const msg = JSON.stringify(`authorization:github:${status}:${JSON.stringify(content)}`);
  const html = `<!doctype html><meta charset="utf-8"><title>Signing in…</title><p>Signing in…</p><script>
(function () {
  var origin = ${JSON.stringify(origin)};
  function receive(e) {
    if (e.origin !== origin) return;
    window.removeEventListener("message", receive);
    window.opener.postMessage(${msg}, origin);
    setTimeout(function () { window.close(); }, 200);
  }
  if (!window.opener) { document.body.textContent = "Open this from the editor at /admin."; return; }
  window.addEventListener("message", receive);
  window.opener.postMessage("authorizing:github", origin);
})();
</script>`;
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
      "Set-Cookie": "cms_oauth_state=; Path=/api/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=0" },
  });
}
