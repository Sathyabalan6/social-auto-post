const test = require("node:test"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  { once } = require("node:events");
const { launch } = require("../scripts/launch");
test("launcher waits for startup, reuses the workspace and rejects unrelated services", async (t) => {
  let legacy = false,
    other = false,
    starts = 0;
  const server = http.createServer((req, res) => {
    if (!legacy) res.setHeader("X-SocialPulse-API", "2");
    res.end(
      req.url === "/healthz"
        ? '{"ok":true}'
        : other
          ? "Other"
          : "<title>SocialPulse Workspace</title>",
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port,
    base = "http://127.0.0.1:" + port;
  await new Promise((resolve) => server.close(resolve));
  t.after(() => server.close());
  const start = () => {
    starts++;
    server.listen(port, "127.0.0.1");
    return server;
  };
  await launch(base, start);
  await launch(base, start);
  legacy = true;
  await assert.rejects(launch(base, start), /older SocialPulse server/);
  other = true;
  await assert.rejects(launch(base, start), /Cannot verify/);
  assert.equal(starts, 1);
});
