import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server.js";
import { proxy } from "../proxy.js";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
const key = "sb-demo-auth-token";
const origin = "https://example.test";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function session(role, lifetime = 3600) {
  const exp = Math.floor(Date.now() / 1000) + lifetime;
  const payload = encode({ sub: "123", user_role: role, exp });
  return {
    access_token: [encode({ alg: "HS256" }), payload, "YWJj"].join("."),
    refresh_token: "test-refresh",
    expires_at: exp,
    expires_in: lifetime,
    token_type: "bearer",
    user: { id: "123" },
  };
}

function visit(path, cookie = "", method = "GET") {
  return proxy(new NextRequest(origin + path, { headers: { cookie }, method }));
}

test("anonymous visitors reach login without a loop", async () => {
  for (const path of ["/", "/dashboard", "/dashboard/other", "/dashboard/admin"]) {
    const response = await visit(path);
    const url = new URL(response.headers.get("location"));
    assert.equal(url.pathname, "/login");
    assert.equal(url.searchParams.get("redirectTo"), path);
    assert.equal(url.searchParams.has("session"), false);
  }
  for (const path of ["/login", "/signUp", "/api/auth/callback"]) {
    assert.equal((await visit(path)).status, 200);
  }
  assert.equal((await visit("/", "", "POST")).status, 303);
});

test("only project session chunks are removed, including on login", async () => {
  const cookie = `${key}.0=bad; ${key}.1=data; ${key}-code-verifier=keep; theme=dark`;
  for (const path of ["/", "/login"]) {
    const response = await visit(path, cookie);
    assert.deepEqual(response.cookies.getAll().map(c => [c.name, c.maxAge]), [
      [key + ".0", 0], [key + ".1", 0],
    ]);
    if (path === "/") assert.match(response.headers.get("location"), /session=expired/);
    else assert.equal(response.status, 200);
  }
});

test("unknown roles can stay on login and students reach their dashboard", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ id: "123" }));
  const unknown = key + "=base64-" + encode(session("unknown"));
  assert.equal((await visit("/login", unknown)).status, 200);
  const student = key + "=base64-" + encode(session("student"));
  for (const path of ["/login", "/dashboard/admin"]) {
    assert.equal((await visit(path, student)).headers.get("location"), origin + "/dashboard/student");
  }
  assert.equal((await visit("/dashboard/student", student)).status, 200);
});

test("a renewed cookie survives a redirect", async t => {
  t.mock.method(globalThis, "fetch", async url =>
    Response.json(String(url).includes("/token") ? session("student") : { id: "123" }),
  );
  const response = await visit("/dashboard", key + "=base64-" + encode(session("student", -60)));
  assert.equal(response.headers.get("location"), origin + "/dashboard/student");
  assert.ok(response.cookies.get(key)?.value);
});

test("a rejected refresh clears the session and explains the redirect", async t => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: "Invalid refresh token" }, { status: 400 }),
  );
  const response = await visit("/", key + "=base64-" + encode(session("student", -60)));
  assert.match(response.headers.get("location"), /login.*session=expired/);
  assert.equal(response.cookies.get(key)?.maxAge, 0);
});
