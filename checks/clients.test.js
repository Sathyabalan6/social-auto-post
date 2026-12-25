const test = require("node:test"),
  assert = require("node:assert/strict");
test("operator, profiles, scope, versions and workflows", async (t) => {
  const { db, root, call, save } = await require("./helper")(t);
  const a = await save("Client", {
    name: "A",
    phone: "123",
    handles: "@a",
    services: "Design",
    fonts: "Inter",
    website: "https://example.org",
    color: "#ffaa00",
  });
  const b = await save("Client", { name: "B" });
  const w = await save("Workflow", {
    name: "Check",
    position: 3,
    category: "Review",
  });
  for (const r of [a, w]) {
    const edit = {
      ...r,
      op: crypto.randomUUID(),
      data: { ...r.data, name: "Updated", archived: true },
    };
    if (r === w) edit.data.position = 10;
    await call("records", edit);
    await call("records", edit);
    await call("records", { ...edit, op: crypto.randomUUID() }, 409);
    const restored = await call("records", {
      ...edit,
      version: 2,
      op: crypto.randomUUID(),
      data: { ...edit.data, archived: false },
    });
    assert.equal(restored.version, 3);
  }
  assert.deepEqual(
    (await call("records?client=" + b.id)).map((r) => r.id),
    [b.id],
  );
  await call(
    "records",
    { ...b, op: crypto.randomUUID(), data: { name: " " } },
    400,
  );
  await call("logout", {}, 404);
  await call("login", {}, 404);
  const { open, get } = require("../src/store"),
    other = open(root);
  assert.equal(get(other, w.id).data.position, 10);
  assert.equal(get(other, a.id).data.services, "Design");
  assert.deepEqual(db.prepare("pragma foreign_key_check").all(), []);
  other.close();
});
