import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const origin = "https://example.org";
function worker() {
  const handlers = {};
  const cached = [];
  const deleted = [];
  const cache = {
    addAll: async (requests) => cached.push(...requests),
    match: async (key) => cached.find((item) => item.url === key),
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      location: { origin },
      releaseId: "new",
      expoAssets: ["/assets/app.js"],
      clients: { claim() {} },
      addEventListener: (name, handler) => { handlers[name] = handler; },
    },
    Request: class {
      constructor(url, options) { Object.assign(this, options, { url }); }
    },
    URL,
    caches: {
      keys: async () => ["other", "dream-team-web-old", "dream-team-web-new"],
      open: async () => cache,
      delete: async (key) => deleted.push(key),
    },
    fetch: async () => { throw new Error("offline"); },
  });
  function dispatch(name, request) {
    let result;
    function accept(promise) { result = promise; }
    handlers[name]({ request, waitUntil: accept, respondWith: accept });
    return result;
  }
  return { dispatch, cached, deleted };
}

test("cache only anonymous assets and clean up only prior releases", async () => {
  const { dispatch, cached, deleted } = worker();
  await dispatch("install");
  assert.ok(cached.some((item) => item.url === "/assets/app.js"));
  assert.ok(cached.every((item) => item.credentials === "omit"));
  await dispatch("activate");
  assert.deepEqual(deleted, ["dream-team-web-old"]);
});

test("offline navigation preserves deep links for retry and bypasses API traffic", async () => {
  const { dispatch } = worker();
  await dispatch("install");
  const navigate = (path) => dispatch("fetch", {
    url: origin + path, method: "GET", mode: "navigate", headers: new Headers(),
  });
  assert.equal((await navigate("/")).url, "/");
  assert.equal((await navigate("/fantasy-invite?code=private")).url, "/offline.html");
  assert.equal(navigate("/api/scores"), undefined);
  for (const request of [
    new Request(origin + "/assets/app.js", { headers: { Authorization: "Bearer test" } }),
    new Request(origin + "/assets/app.js", { method: "POST" }),
    new Request("https://api.example.org/assets/app.js"),
  ]) assert.equal(dispatch("fetch", request), undefined);
});
