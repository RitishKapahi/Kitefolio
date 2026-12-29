import assert from "node:assert/strict";
import { app } from "../server/src/app.js";

const server = app.listen(0, "127.0.0.1");
delete process.env.TWELVE_DATA_API_KEY;
await new Promise((resolve) => server.once("listening", resolve));
try {
  const base = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const html = await home.text();
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  assert.ok(asset, "Build the client before running the smoke check");
  assert.equal((await fetch(new URL(asset, base))).status, 200);
  assert.equal((await fetch(`${base}/health`)).status, 200);
  for (const market of ["IN", "US"]) {
    // Exercise the API without requesting paid provider data.
    const result = await fetch(`${base}/api/market/search?market=${market}&q=invalid`);
    assert.ok([200, 503].includes(result.status));
  }
  console.log("Production page, asset and API checks passed.");
} finally { server.close(); }
