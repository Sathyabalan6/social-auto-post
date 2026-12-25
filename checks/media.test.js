const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
test("draft, outcomes, file revisions and persistent byte ranges", async (t) => {
  const { root, base, cookie, call, save, db } = await require("./helper")(
    t,
    require("node:path").join(
      fs.mkdtempSync(
        require("node:path").join(require("node:os").tmpdir(), "pulse-"),
      ),
      ".socialpulse",
    ),
  );
  const client = (await save("Client", { name: "Studio" })).id;
  const draft = await save(
    "Content",
    { name: "Launch", type: "Poster", workflow: "Draft" },
    client,
  );
  await call("records", {
    ...draft,
    op: crypto.randomUUID(),
    data: {
      ...draft.data,
      caption: "Hello",
      contributors: "A",
      hashtags: "#local",
      planned: "2026-12-01T09:00",
      feedback: "OK",
      approval: "Approved",
      platforms: "X",
    },
  });
  await save(
    "Publication",
    {
      name: "Launch",
      content: draft.id,
      actual: "2026-12-02",
      url: "https://example.org",
      platform: "X",
      outcome: "Published",
    },
    client,
  );
  const prefix = base + "/api/files/";
  const put = (name, body, parent = "") =>
    fetch(
      prefix +
        draft.id +
        "?name=" +
        encodeURIComponent(name) +
        "&parent=" +
        parent,
      { method: "POST", body, headers: { cookie } },
    );
  assert.equal((await put("../test.png", "bad")).status, 400);
  assert.equal((await put("test.png", "bad")).status, 400);
  t.mock.method(fs, "statfsSync", () => ({ bavail: 0, bsize: 0 }), {
    times: 1,
  });
  const full = await put("test.png", "sample");
  assert.equal(full.status, 507);
  assert.match((await full.json()).error, /disk space/);
  assert.equal((await put("invalid.pdf", "%PDF-invalid")).status, 400);
  for (const name of ["poster.png", "reel.mp4"]) {
    const path = root + "/" + name;
    require("node:child_process").execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=blue:s=64x64:d=1",
        "-frames:v",
        name.endsWith("png") ? "1" : "12",
        path,
      ],
      { windowsHide: true },
    );
    const body = fs.readFileSync(path);
    let parent = "";
    for (let i = 0; i < 2; i++) {
      const r = await put(name, body, parent);
      const data = await r.json();
      assert.equal(r.status, 200, JSON.stringify(data));
      parent = data.id;
      assert.equal((await fetch(prefix + parent)).status, 401);
      assert.equal(
        (
          await fetch(prefix + parent, {
            headers: { cookie, range: "bytes=0-3" },
          })
        ).status,
        206,
      );
      assert.equal(
        (await fetch(prefix + parent + "?preview=1", { headers: { cookie } }))
          .status,
        200,
      );
      assert.deepEqual(
        Buffer.from(
          await (
            await fetch(prefix + parent + "?download=1", {
              headers: { cookie },
            })
          ).arrayBuffer(),
        ),
        body,
      );
    }
  }
  const files = await call("files");
  const child = files.find((f) => f.parent);
  await call(
    "files/" + child.parent + "/archive",
    { confirm: child.parent },
    409,
  );
  await call("files/" + child.id + "/archive", {}, 400);
  await call("files/" + child.id + "/archive", { confirm: child.id });
  assert.equal((await call("removed")).length, 1);
  assert.equal(
    (await call("usage")).clients[0].bytes,
    files.reduce((n, f) => n + f.bytes, 0),
  );
  await call("files/" + child.id + "/restore", {});
  assert.equal((await call("files")).length, 4);
  db.close();
  const reopened = require("../src/store").open(root);
  for (const row of reopened.prepare("select * from files").all())
    assert.deepEqual(
      fs.readFileSync(root + "/originals/" + row.id),
      fs.readFileSync(root + "/" + row.name),
    );
  reopened.close();
  const snapshot = require("../scripts/snapshot");
  assert.equal(await snapshot(root, root + "/backup"), 8);
  assert.equal(await snapshot(root + "/backup", root + "/restored", true), 8);
  const restored = require("../src/store").open(root + "/restored");
  assert.equal(restored.prepare("select count(*) n from files").get().n, 4);
  restored.close();
});
