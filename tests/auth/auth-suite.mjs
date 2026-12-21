// Login / signup API tests: npm run test:auth
// Uses the real backend code with an in-memory database (see fake-mongo.mjs).
import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "module";
import { startBackend, TEST_JWT_SECRET } from "./backend.mjs";

const require = createRequire(new URL("../../stumpd-backend/package.json", import.meta.url));
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

let server, ip = 0, seq = 0;
before(async () => { server = await startBackend({ port: 4199 }); });
after(() => server?.stop());
beforeEach(() => { ip++; });         // a new client IP per test, so the rate limiter starts fresh
afterEach(() => { Object.assign(server.db.state, { failing: false, hidePreChecks: false }); });

async function call(path, { method = "POST", body, raw, token, headers = {} } = {}) {
  const res = await fetch(server.url + path, {
    method,
    headers: {
      "X-Forwarded-For": `10.0.0.${ip}`,
      ...(body !== undefined || raw !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers,
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, text };
}
const newUser = (over = {}) => { seq++; return { identifier: `fan${seq}@example.test`, username: `fan_${seq}`, password: "Test-pass-1", ...over }; };
const signup = body => call("/api/auth/signup", { body });
const login = (identifier, password) => call("/api/auth/login", { body: { identifier, password } });
const me = token => call("/api/auth/me", { method: "GET", token });
function rejected(res, status, pattern) {
  assert.equal(res.status, status, res.text);
  assert.equal(res.json?.success, false);
  assert.match(res.json.error, pattern);
  assert.equal(res.json.token, undefined);
}

// ── Signup ──
test("signup returns a working token and never the password", async () => {
  const u = newUser();
  const res = await signup(u);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.user.username, u.username);
  assert.ok(!res.text.includes("password") && !res.text.includes("$2"));
  const who = await me(res.json.token);
  assert.deepEqual(who.json.user, { id: res.json.user.id, username: u.username });
});
test("password is stored hashed", async () => {
  const u = newUser();
  await signup(u);
  const doc = server.db.docs("users").find(d => d.username === u.username);
  assert.notEqual(doc.password, u.password);
  assert.ok(await bcrypt.compare(u.password, doc.password));
});
for (const field of ["identifier", "username", "password"])
  test(`signup without ${field} is rejected`, async () => rejected(await signup(newUser({ [field]: "" })), 400, /missing/i));
test("signup with no body is a 400, not a server error", async () => rejected(await call("/api/auth/signup"), 400, /missing/i));
test("signup with malformed JSON is a 400 in JSON", async () => rejected(await call("/api/auth/signup", { raw: "{oops" }), 400, /./));
test("password length: 5 rejected, 6 accepted", async () => {
  rejected(await signup(newUser({ password: "12345" })), 400, /at least 6/);
  assert.equal((await signup(newUser({ password: "123456" }))).status, 200);
});
test("password of only spaces is rejected", async () => rejected(await signup(newUser({ password: "        " })), 400, /password/i));
test("password beyond bcrypt's 72 bytes is rejected, not silently cut", async () => {
  rejected(await signup(newUser({ password: "a".repeat(73) })), 400, /72/);
  assert.equal((await signup(newUser({ password: "a".repeat(72) }))).status, 200);
});
for (const bad of ["ab", "a".repeat(21), "bad name", "bad-name", "<script>", "नाम_नाम"])
  test(`username "${bad.slice(0, 22)}" is rejected`, async () => rejected(await signup(newUser({ username: bad })), 400, /username/i));
test("username of 3 and 20 characters is accepted", async () => {
  for (const username of ["abc", "z".repeat(20)]) assert.equal((await signup(newUser({ username }))).status, 200);
});
for (const bad of ["notanemail", "a@b", "two words@x.com", "@x.com", "12345", "1".repeat(16)])
  test(`identifier "${bad}" is rejected`, async () => rejected(await signup(newUser({ identifier: bad })), 400, /email|phone/i));
test("identifier sent as an object is rejected", async () => rejected(await signup(newUser({ identifier: { $gt: "" } })), 400, /email|phone/i));
test("duplicate email is rejected, also in other case or spacing", async () => {
  const u = newUser();
  await signup(u);
  for (const identifier of [u.identifier, u.identifier.toUpperCase(), `  ${u.identifier} `])
    rejected(await signup(newUser({ identifier })), 400, /^Identifier already registered$/);
});
test("duplicate username is rejected, also in other case", async () => {
  const u = newUser();
  await signup(u);
  for (const username of [u.username, u.username.toUpperCase()]) rejected(await signup(newUser({ username })), 400, /username is taken/);
});
test("phone signup; the same number in another format is the same account", async () => {
  const u = newUser({ identifier: "+91 98765-43210" });
  assert.equal((await signup(u)).status, 200);
  assert.equal((await login("+919876543210", u.password)).status, 200);
  assert.equal((await login("+91 98765 43210", u.password)).status, 200);
  rejected(await signup(newUser({ identifier: "+919876543210" })), 400, /already registered/);
});
test("two signups racing for one email: friendly error from the index", async () => {
  const u = newUser();
  await signup(u);
  server.db.state.hidePreChecks = true;
  rejected(await signup(newUser({ identifier: u.identifier })), 400, /^Identifier already registered$/);
});
test("two signups racing for one username: only one wins", async () => {
  const u = newUser();
  await signup(u);
  server.db.state.hidePreChecks = true;
  rejected(await signup(newUser({ username: u.username })), 400, /username is taken/);
});

// ── Login ──
test("login works, ignoring email case and outer spaces", async () => {
  const u = newUser();
  await signup(u);
  for (const id of [u.identifier, u.identifier.toUpperCase(), ` ${u.identifier} `]) {
    const res = await login(id, u.password);
    assert.equal(res.status, 200, res.text);
    assert.equal((await me(res.json.token)).json.user.username, u.username);
  }
});
test("older account stored with capitals can still log in", async () => {
  server.db.docs("users").push({ _id: new server.db.ObjectId(), identifier: "Old.Fan@Example.test", username: "oldfan", password: await bcrypt.hash("old-pass", 4) });
  assert.equal((await login("Old.Fan@Example.test", "old-pass")).status, 200);
});
test("older account with an identifier that is neither email nor phone can still log in", async () => {
  server.db.docs("users").push({ _id: new server.db.ObjectId(), identifier: "justaname", username: "justaname", password: await bcrypt.hash("old-pass", 4) });
  assert.equal((await login("justaname", "old-pass")).status, 200);
});
test("wrong password and unknown email give the same answer", async () => {
  const u = newUser();
  await signup(u);
  const wrong = await login(u.identifier, "nope-nope"), unknown = await login("nobody@example.test", "nope-nope");
  rejected(wrong, 400, /^Invalid credentials$/);
  assert.deepEqual(unknown, wrong);
});
test("password is case- and space-sensitive", async () => {
  const u = newUser();
  await signup(u);
  for (const p of [u.password.toUpperCase(), ` ${u.password}`]) rejected(await login(u.identifier, p), 400, /Invalid/);
});
test("login with missing fields or no body is a 400", async () => {
  rejected(await login("", "x"), 400, /missing/i);
  rejected(await login("a@b.co", ""), 400, /missing/i);
  rejected(await call("/api/auth/login"), 400, /missing/i);
});
test("NoSQL injection does not log in", async () => rejected(await login({ $gt: "" }, { $gt: "" }), 400, /Invalid/));

// ── Tokens ──
test("missing, garbage, tampered, expired and unsigned tokens are refused", async () => {
  const { json: { token } } = await signup(newUser());
  const [h, p, s] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "1", username: "admin" })).toString("base64url");
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${p}.`;
  const bad = [undefined, "garbage", `${h}.${forged}.${s}`, jwt.sign({ sub: "1", username: "x" }, "other-secret"), jwt.sign({ sub: "1", username: "x" }, TEST_JWT_SECRET, { expiresIn: -10 }), none];
  for (const t of bad) rejected(await me(t), 401, /log in/i);
  assert.equal((await me(token)).status, 200);
});
test("token lasts 30 days", async () => {
  const { iat, exp } = jwt.decode((await signup(newUser())).json.token);
  assert.equal(exp - iat, 30 * 24 * 3600);
});
test("posting a review needs a login", async () => rejected(await call("/api/reviews/f1", { body: { rating: 8, comment: "hi", username: "admin" } }), 401, /log in/i));

// ── Failure handling ──
test("database failure: generic 5xx, no internals leaked", async () => {
  server.db.state.failing = true;
  for (const res of [await login("a@b.co", "whatever"), await signup(newUser())]) {
    assert.ok(res.status >= 500);
    assert.equal(res.json.success, false);
    assert.ok(!/secret-host|Mongo|users/i.test(res.text), res.text);
  }
});
test("21st attempt from one IP is rate limited, other IPs are not", async () => {
  for (let i = 0; i < 20; i++) assert.equal((await login("nobody@example.test", "guess")).status, 400);
  rejected(await login("nobody@example.test", "guess"), 429, /too many/i);
  ip++;
  assert.equal((await login("nobody@example.test", "guess")).status, 400);
});
test("backend recovers when the database is down at start-up", async () => {
  // Enough refused connections to fail the first 10 s attempt; startBackend waits for the recovery
  const down = await startBackend({ port: 4198, refuse: 25 });
  try {
    const res = await fetch(`${down.url}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: "a@b.co", password: "x" }) });
    assert.equal(res.status, 400);
    assert.equal(down.db.state.refuse, 0);
  } finally { down.stop(); }
});
