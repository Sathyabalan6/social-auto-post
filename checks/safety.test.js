const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
test("isolated startup and retirement", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-"));
  fs.writeFileSync(path.join(root, "original"), "keep");
  const request = global.fetch;
  global.fetch = () => assert.fail("Unexpected outbound fetch");
  t.after(() => {
    global.fetch = request;
  });
  const server = require("../src/server")
    .createApp(root)
    .listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  assert.deepEqual(await (await request(url + "/healthz")).json(), {
    ok: true,
  });
  assert.equal((await request(url + "/api/access")).status, 403);
  assert.equal(
    (
      await request(url + "/api/access", {
        headers: {
          Origin: "https://example.org",
          "X-SocialPulse": "workspace",
        },
      })
    ).status,
    403,
  );
  for (const route of [
    "/api/posts",
    "/api/review",
    "/api/inbox",
    "/api/queue-rules",
    "/uploads/original",
    "/api/oauth",
  ])
    assert.ok([401, 404].includes((await request(url + route)).status));
  assert.equal(fs.readFileSync(path.join(root, "original"), "utf8"), "keep");
  assert.ok(
    !Object.keys(require.cache).some((p) =>
      /src[\\/](scheduler|platforms|routes|db\.js|media)/.test(p),
    ),
  );
});
