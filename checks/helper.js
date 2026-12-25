const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { setup } = require("../src/store");
module.exports = async function (
  t,
  root = fs.mkdtempSync(path.join(os.tmpdir(), "workspace-")),
  calendar = { config: {} },
) {
  const app = require("../src/server").createApp(root, calendar),
    db = app.locals.db;
  const password = crypto.randomUUID();
  if (!db.prepare("select * from owner").get()) setup(db, password);
  const server = app.listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  t.after(() => {
    server.close();
    if (db.isOpen) db.close();
  });
  let cookie = "";
  async function call(url, body, status = 200) {
    const r = await fetch(base + "/api/" + url, {
      method: body ? "POST" : "GET",
      headers: { cookie, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const str = await r.text();
    assert.equal(r.status, status, str);
    if (status === 200) return JSON.parse(str);
  }
  await call("records", null, 401);
  await call("login", { password });
  const save = (kind, data, client) =>
    call("records", {
      id: crypto.randomUUID(),
      op: crypto.randomUUID(),
      kind,
      version: 0,
      data,
      client,
    });
  return { app, db, root, base, password, call, save, cookie };
};
