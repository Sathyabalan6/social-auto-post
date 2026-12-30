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

test("completed creative keeps its calendar date without overdue alerts or an invented publication", async (t) => {
  const { save, call } = await require("./helper")(t);
  const client = (await save("Client", { name: "Example" })).id;
  const stage = await save("Workflow", {
    name: "Delivered",
    category: "Complete",
    position: 15,
  });
  const planned = "2020-01-23T17:43";
  let row = await save(
    "Content",
    { name: "Yellow", workflow: "Draft", type: "Poster", planned },
    client,
  );
  const update = async (workflow) =>
    (row = await call("records", {
      ...row,
      op: crypto.randomUUID(),
      data: { ...row.data, workflow },
    }));
  const late = async () =>
    (await call("alerts")).some((a) => a.summary === "Overdue · Yellow");
  assert.ok(await late());
  for (const workflow of ["Complete", stage.id]) {
    await update(workflow);
    for (const url of ["events", "events?client=" + client]) {
      const events = await call(url);
      const plan = events.find((e) => e.id === row.id + ":plan");
      assert.equal(plan.label, "Completed");
      assert.equal(plan.time, planned);
      assert.equal(plan.done, true);
      assert.equal(plan.notify, false);
      assert.ok(!events.some((e) => e.label === "Published"));
    }
    assert.equal(await late(), false);
  }
  await update("Review");
  assert.ok(await late());
});
test("open deadlines, work dates, approval and publication stay distinct across client reports", async (t) => {
  const { call, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const cancelled = (
    await save("Workflow", {
      name: "Stopped",
      category: "Cancelled",
      position: 12,
    })
  ).id;
  const stage = (
    await save("Workflow", {
      name: "Ready",
      category: "Complete",
      position: 11,
    })
  ).id;
  const work = (workflow, extra = {}) =>
    save(
      "Content",
      {
        name: workflow,
        type: "Poster",
        workflow,
        approval: "Pending",
        planned: "2020-01-15T10:00",
        ...extra,
      },
      client,
    );
  const done = await work(stage, { completed: "2020-02-02" });
  const stopped = await work(cancelled);
  const legacy = await work("Complete");
  const open = await work("Review");
  const published = await work("Draft");
  await save(
    "Publication",
    {
      name: "Published",
      content: published.id,
      platform: "X",
      outcome: "Published",
      actual: "2020-02-01",
    },
    client,
  );
  for (const scope of ["", "&client=" + client]) {
    const jan = await call("report?from=2020-01-01&to=2020-01-31" + scope);
    const feb = await call("report?from=2020-02-01&to=2020-02-29" + scope);
    const ids = (rows) => rows.map((r) => r.id);
    assert.deepEqual(ids(jan.planned), [open.id]);
    assert.deepEqual(
      new Set(ids(jan.pending)),
      new Set([open.id, done.id, legacy.id, published.id]),
    );
    assert.deepEqual(ids(jan.completed), []);
    assert.deepEqual(ids(feb.completed), [done.id]);
    assert.deepEqual(ids(feb.undated), [legacy.id]);
    assert.deepEqual(ids(feb.delivered), [published.id]);
  }
  const events = await call("events");
  const plan = (r) => events.find((e) => e.id === r.id + ":plan");
  assert.equal(plan(done).time, "2020-02-02");
  assert.equal(plan(stopped).label, "Cancelled");
  assert.ok(
    events.some(
      (e) => e.source === done.id && e.historyOnly && e.detail === "2020-02-02",
    ),
  );
  for (const r of [done, stopped, legacy, published]) {
    assert.equal(plan(r).editable, false);
    assert.equal(plan(r).notify, false);
  }
  assert.deepEqual(
    [...new Set((await call("alerts")).map((a) => a.source))],
    [open.id],
  );
  await call(
    "records",
    {
      id: crypto.randomUUID(),
      op: crypto.randomUUID(),
      version: 0,
      kind: "Publication",
      client,
      data: {
        name: "Future",
        content: done.id,
        platform: "X",
        actual: "2099-02-01",
        outcome: "Published",
      },
    },
    400,
  );
  await call(
    "records",
    {
      ...done,
      op: crypto.randomUUID(),
      data: { ...done.data, completed: "2099-02-01" },
    },
    400,
  );
});
test("notifications collapse due phases, keep snoozed dates and protect pending reminders", async (t) => {
  const { save, call } = await require("./helper")(t);
  const client = (await save("Client", { name: "Sample" })).id;
  await save(
    "Content",
    {
      name: "A",
      type: "Poster",
      approval: "Pending",
      workflow: "Draft",
      planned: "2020-01-01T10:00",
    },
    client,
  );
  await save(
    "Billing",
    { name: "Invoice due", currency: "INR", amount: 100, due: "2020-01-01" },
    client,
  );
  const r = await save(
    "Reminder",
    {
      name: "Check",
      type: "Review",
      planned: "2020-01-01T10:30",
      lead: 60,
      snoozeUntil: "2099-01-01T10:45",
    },
    client,
  );
  const list = await call("alerts");
  assert.equal(list.filter((a) => a.state === "Unread").length, 2);
  const future = list.find((a) => a.source === r.id);
  await call("alerts", { id: future.id, state: "Dismissed" });
  assert.equal(
    (await call("alerts")).find((a) => a.source === r.id).state,
    "Pending",
  );
  assert.equal(
    (await call("events")).find((e) => e.id === r.id + ":plan").time,
    r.data.planned,
  );
});
test("batch reschedule preserves times and rolls back stale and closed selections", async (t) => {
  const { save, call } = await require("./helper")(t);
  const client = (await save("Client", { name: "Demo" })).id;
  const row = (name) =>
    save("Task", { name, planned: "2024-01-01T13:15" }, client);
  const a = await row("First"),
    b = await row("Second");
  const closed = await save(
    "Content",
    {
      name: "Done",
      type: "Banner",
      workflow: "Complete",
      planned: "2024-01-01T09:00",
    },
    client,
  );
  const read = async () =>
    (await call("records")).find((r) => r.id === a.id).data.planned;
  for (const other of [closed, { ...b, version: 0 }, a]) {
    await call("reschedule", { items: [a, other], day: "2024-02-01" }, 409);
    assert.equal(await read(), "2024-01-01T13:15");
  }
  await call("reschedule", { items: [a, b], day: "2024-02-01" });
  assert.equal(await read(), "2024-02-01T13:15");
});
