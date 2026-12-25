const test = require("node:test"),
  assert = require("node:assert/strict");
test("metric import rehearsal, uniqueness and missing vs zero", async (t) => {
  const { call, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const content = (
    await save(
      "Content",
      { name: "Test", type: "Poster", workflow: "Draft" },
      client,
    )
  ).id;
  const row = () => ({
    op: crypto.randomUUID(),
    id: crypto.randomUUID(),
    kind: "Metric",
    client,
    version: 0,
    data: {
      name: "Test",
      content,
      platform: "X",
      views: 0,
      reach: null,
      provenance: "CSV",
      day: "2026-01-01",
    },
  });
  assert.equal((await call("import", { items: [row()] })).applied, false);
  assert.equal(
    (await call("import", { items: [row(), row()], commit: true })).errors
      .length,
    1,
  );
  assert.equal((await call("report")).metrics.length, 0);
  assert.equal(
    (await call("import", { items: [row()], commit: true })).applied,
    true,
  );
  const { metrics } = await call("report?type=Poster");
  assert.equal(metrics[0].data.views, 0);
  assert.equal(metrics[0].data.reach, null);
  assert.equal((await call("report?from=2026-02-01")).metrics.length, 0);
});
