const test = require("node:test"),
  assert = require("node:assert/strict");
test("India dates, lifecycle and reschedule in scoped and master projections", async (t) => {
  const { call, save } = await require("./helper")(t);
  const { ist } = require("../src/events");
  assert.equal(ist("2026-01-31T18:30:00Z"), "2026-02-01T00:00");
  const a = (await save("Client", { name: "Studio" })).id,
    b = (await save("Client", { name: "Other" })).id;
  const r = await save(
    "Content",
    {
      name: "Launch",
      type: "Reel",
      workflow: "Review",
      planned: "2026-01-31T23:59",
      feedback: "change",
    },
    a,
  );
  await save(
    "Publication",
    {
      content: r.id,
      name: "Launch",
      outcome: "Published",
      platform: "X",
      actual: "2026-02-01T00:00",
    },
    a,
  );
  await save(
    "Task",
    {
      name: "Call",
      type: "Meeting",
      planned: "2026-02-01T10:00",
      completed: "2026-02-01T11:00",
    },
    a,
  );
  await save("Festival", { name: "Republic Day", day: "2026-01-26" }, a);
  await call("records", {
    ...r,
    op: crypto.randomUUID(),
    data: { ...r.data, approval: "Approved", planned: "2026-02-02T10:00" },
  });
  assert.deepEqual(await call("events?client=" + b), []);
  const all = await call("events");
  assert.deepEqual(all, await call("events?client=" + a));
  for (const label of [
    "Approved",
    "Feedback",
    "Published",
    "Festival",
    "Completed",
    "Planned",
  ])
    assert.ok(all.some((e) => e.label === label));
  assert.equal(
    all.find((e) => e.id === r.id + ":plan").time,
    "2026-02-02T10:00",
  );
  assert.equal(
    all.find((e) => e.label === "Published").time,
    "2026-02-01T00:00",
  );
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
});
