const test = require("node:test"),
  assert = require("node:assert/strict");
test("balances, budgets, renewal and unique monthly deliveries", async (t) => {
  const { call, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const add = (kind, data) => save(kind, { name: "Launch", ...data }, client);
  const period = { start: "2025-01-01", end: "2026-01-01" };
  await add("Contract", {
    ...period,
    services: "Design",
    renewal: "2026-01-01",
  });
  const campaign = await add("Campaign", {
    ...period,
    objective: "Growth",
    budget: 32000,
    currency: "INR",
    platform: "X",
    status: "Active",
  });
  const linked = await add("Task", { type: "Campaign", campaign: campaign.id });
  assert.equal(linked.data.campaign, campaign.id);
  const bill = (
    await add("Billing", { amount: 10000, currency: "INR", due: "2025-01-15" })
  ).id;
  const payment = await add("Payment", {
    amount: 4000,
    bill,
    day: "2025-01-03",
  });
  await call(
    "records",
    {
      ...payment,
      data: { ...payment.data, amount: 10001 },
      op: crypto.randomUUID(),
    },
    400,
  );
  const content = (await add("Content", { type: "Poster", workflow: "Draft" }))
    .id;
  for (const platform of ["X", "YT"])
    await add("Publication", {
      content,
      platform,
      outcome: "Published",
      actual: "2025-01-31T23:59",
    });
  assert.equal((await call("report")).targets.length, 0);
  for (const quantity of [2, 0])
    await add("Target", {
      type: "Poster",
      month: quantity ? "2025-01" : "2025-02",
      quantity,
    });
  const report = await call("report?from=2025-01-01&to=2025-01-31");
  assert.equal(report.delivered.length, 1);
  assert.equal(report.publications.length, 2);
  assert.equal(report.outstanding.INR, 6000);
  assert.equal(report.budgets.INR, 32000);
  assert.deepEqual(
    report.targets.map((r) => r.percent),
    [50, null],
  );
  const alerts = await call("alerts");
  for (const label of ["Renewal", "Below target", "Payment overdue"])
    assert.ok(alerts.some((a) => a.summary.startsWith(label)));
  await add("Payment", { amount: 6000, bill, day: "2025-02-03" });
  assert.equal((await call("report")).outstanding.INR, 0);
});
