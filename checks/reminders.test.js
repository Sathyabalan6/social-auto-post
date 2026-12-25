const test = require("node:test"),
  assert = require("node:assert/strict");
test("linked notes and reminders, catch-up and outbound-only mock", async (t) => {
  const { db, root, call, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const source = (
    await save(
      "Note",
      {
        name: "Private review",
        body: "# hi\n[ ] revise",
        type: "Meeting",
        day: "2025-01-01",
        pinned: true,
      },
      client,
    )
  ).id;
  const r = await save(
    "Reminder",
    {
      name: "Private review",
      source,
      planned: "2025-01-02T10:00",
      lead: 10,
      type: "Review",
    },
    client,
  );
  const festival = await save(
    "Festival",
    { name: "Republic Day", day: "2026-01-26", lead: 1440 },
    client,
  );
  const report = await save(
    "Reminder",
    {
      name: "Weekly CEO report",
      planned: "2026-01-23T17:00",
      type: "Report",
      lead: 60,
    },
    client,
  );
  const notices = await call("alerts");
  for (const r of [festival, report]) {
    assert.ok(notices.find((n) => n.source === r.id));
    await call("records", {
      ...r,
      op: crypto.randomUUID(),
      data: { ...r.data, archived: true },
    });
  }
  const { enqueue, flush } = require("../src/calendar-outbox");
  const sync = () => enqueue(db, "fake", ["Reminder"]);
  const remote = new Map();
  const adapter = {
    put: async (c, k, v) => remote.set(k, v),
    remove: async (c, k) => remote.delete(k),
  };
  sync();
  await flush(
    db,
    {
      put: async () => {
        throw Error();
      },
    },
    0,
  );
  assert.equal(db.prepare("select state from outbox").get().state, "error");
  await flush(db, adapter, 1001);
  sync();
  await flush(db, adapter);
  assert.equal(remote.size, 1);
  const key = [...remote.keys()][0];
  assert.ok(!JSON.stringify(remote.get(key)).includes("Private"));
  remote.get(key).summary = "tampered";
  assert.equal(
    (await call("records?client=" + client)).find((x) => x.id === r.id).data
      .name,
    "Private review",
  );
  const alerts = await call("alerts");
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].state, "Unread");
  await call("alerts", { id: alerts[0].id, state: "Read" });
  const other = require("../src/store").open(root);
  assert.equal(require("../src/alerts").reconcile(other)[0].state, "Read");
  other.close();
  const next = await call("records", {
    ...r,
    op: crypto.randomUUID(),
    data: { ...r.data, planned: "2099-01-02T10:00", lead: 60 },
  });
  sync();
  await flush(db, adapter);
  assert.equal(remote.get(key).minutes, 60);
  assert.equal(remote.size, 1);
  assert.equal((await call("alerts"))[0].state, "Pending");
  await call("records", {
    ...next,
    op: crypto.randomUUID(),
    data: { ...next.data, archived: true },
  });
  sync();
  await flush(db, adapter);
  assert.equal(remote.size, 0);
  assert.deepEqual(await call("alerts"), []);
});
