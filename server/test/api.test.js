import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";

// Tests must never connect to an externally configured database.
delete process.env.MONGODB_URI;
delete process.env.JWT_SECRET;

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const { port } = server.address();
      fetch(`http://127.0.0.1:${port}${path}`, options).then(async (response) => {
        const body = await response.json(); server.close(); resolve({ status: response.status, body });
      }).catch((error) => { server.close(); reject(error); });
    });
  });
}

test("health and readiness endpoints respond in demo mode", async () => {
  const response = await request("/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  const readiness = await request("/readyz");
  assert.equal(readiness.status, 200);
  assert.equal(readiness.body.persistence, "browser-demo");
});

test("portfolio endpoints return bounded demo collections", async () => {
  const response = await request("/api/portfolio/holdings");
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body.data));
  assert.ok(response.body.data.length <= 50);
});

test("unknown routes return JSON 404s", async () => {
  const response = await request("/api/not-a-route");
  assert.equal(response.status, 404);
  assert.equal(response.body.error, "Route not found");
});

test("saved portfolio endpoints require an authenticated account", async () => {
  const read = await request("/api/portfolio/IN");
  assert.equal(read.status, 401);
  const order = await request("/api/portfolio/IN/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbol: "INFY", exchange: "NSE", side: "buy", quantity: 1 }) });
  assert.equal(order.status, 401);
});

test("quote endpoint rejects invalid instrument input as a client error", async () => {
  const response = await request("/api/market/quote?market=other&symbol=INFY&exchange=NSE");
  assert.equal(response.status, 400);
});

test("account registration fails closed when persistence is not configured", async () => {
  const response = await request("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Ritish", email: "ritish@example.test", password: "StrongPass1!" }) });
  assert.equal(response.status, 503);
  assert.match(response.body.error, /not configured/i);
});

test("account validation rejects malformed input before database access", async () => {
  const response = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "bad", password: "" }) });
  assert.equal(response.status, 400);
});

test("current-account endpoint stays anonymous when persistence is unavailable", async () => {
  const response = await request("/api/auth/me");
  assert.equal(response.status, 200);
  assert.equal(response.body.data.authenticated, false);
  assert.equal(response.body.data.persistence, "unavailable");
});

test("malformed JSON receives a client error", async () => {
  const response = await request("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(response.status, 400);
});

test("logout requires JSON", async () => {
  const response = await request("/api/auth/logout", { method: "POST" });
  assert.equal(response.status, 415);
});
