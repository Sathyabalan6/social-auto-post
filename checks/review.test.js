const test = require("node:test"),
  assert = require("node:assert/strict");
async function fixture(t) {
  const h = await require("./helper")(t),
    a = (await h.save("Client", { name: "Alpha" })).id,
    b = (await h.save("Client", { name: "Beta" })).id;
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const p = await browser.newPage();
  p.setDefaultTimeout(18000);
  return {
    ...h,
    a,
    b,
    p,
    go: async (k, c = "") => {
      await p.goto(h.base + "/#" + c + "/" + k);
    },
    click: (name) =>
      p.getByRole("button", { name, exact: true }).first().click(),
    form: p.locator("dialog[open]"),
  };
}
test("client changes clear payment state, budgets round trip, malformed metrics are blocked", async (t) => {
  const { a, b, p, go, click, form, save, call } = await fixture(t);
  await save(
    "Billing",
    { name: "Due", amount: 400000, currency: "INR", due: "2025-01-01" },
    a,
  );
  await go("Billing", a);
  await click("Record received");
  assert.ok(await form.locator("[name=client]").isDisabled());
  await click("Cancel");
  await click("+ Record payment");
  await form.locator("[name=amount]").fill("4000");
  await form.locator("[name=client]").selectOption(b);
  assert.equal(await form.locator("[name=amount]").inputValue(), "");
  p.once("dialog", (d) => d.accept());
  await click("Cancel");
  await go("Campaign", a);
  await click("+ New campaign");
  for (const [field, v] of Object.entries({
    Name: "Launch",
    Objective: "Sales",
    Platform: "IG",
    Start: "2026-01-01",
    End: "2026-12-31",
  }))
    await form.getByLabel(field, { exact: true }).fill(v);
  await form.locator("[name=budget]").fill("20000.50");
  await click("Save");
  await form.waitFor({ state: "hidden" });
  assert.equal(
    (await call("records")).find((r) => r.kind === "Campaign").data.budget,
    2000050,
  );
  await go("Import");
  await p.locator("input[type=file]").setInputFiles({
    name: "check.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "client,content,platform,day,provenance,views\na,b,c,2026-01-01,manual,oops",
    ),
  });
  await p.getByText(/Row 2.*views/).waitFor();
});

test("normalized targets and archive-aware events", async (t) => {
  const { save, call } = await require("./helper")(t);
  const owner = await save("Client", { name: "Acorn" });
  const same = (kind, data) => save(kind, data, owner.id);
  const reel = await same("Content", {
    name: "Demo",
    type: "Reel",
    workflow: "Draft",
  });
  await same("Publication", {
    name: "Demo",
    platform: "X",
    outcome: "Published",
    actual: "2026-01-02",
    content: reel.id,
  });
  await same("Target", {
    name: "Goal",
    month: "2026-01",
    type: "reel",
    quantity: 1,
  });
  assert.equal((await call("report")).targets[0].count, 1);
  await same("Task", { name: "Test", planned: "2026-01-02T12:00" });
  await call("records", {
    ...owner,
    op: crypto.randomUUID(),
    data: { ...owner.data, archived: true },
  });
  assert.deepEqual(await call("events"), []);
  assert.equal((await call("report")).delivered.length, 0);
});

test("monthly reminder preview and independent dates", async (t) => {
  const { p, a, go, click, form, call } = await fixture(t);
  await go("Reminder", a);
  await click("+ New reminder");
  await form.getByLabel("Name", { exact: true }).fill("Weekly review");
  await form.getByLabel("Planned", { exact: true }).fill("2030-01-31T09:00");
  await form.getByLabel("Repeat", { exact: true }).selectOption("Monthly");
  await form.getByText(/28 Feb 2030/).waitFor();
  await click("Save");
  await form.waitFor({ state: "hidden" });
  assert.deepEqual(
    (await call("records"))
      .filter((r) => r.kind === "Reminder")
      .map((r) => r.data.planned.slice(0, 10))
      .sort(),
    ["2030-01-31", "2030-02-28", "2030-03-31", "2030-04-30"],
  );
});

test("direct publication duplicate guard", async (t) => {
  const { save, call } = await require("./helper")(t),
    client = (await save("Client", { name: "Demo" })).id;
  const content = (
    await save(
      "Content",
      { name: "Film", type: "Reel", workflow: "Draft" },
      client,
    )
  ).id;
  const data = {
    name: "Published",
    platform: "Instagram",
    content,
    url: "https://example.org/post",
    actual: "2026-02-01",
    outcome: "Published",
  };
  await save("Publication", data, client);
  await call(
    "records",
    {
      kind: "Publication",
      op: crypto.randomUUID(),
      version: 0,
      id: crypto.randomUUID(),
      client,
      data,
    },
    400,
  );
});

test("verified snapshot and rehearsal never replace live data", async (t) => {
  const { call, save } = await require("./helper")(t);
  const original = await save("Client", { name: "Keep" });
  const first = await call("backups", { action: "create" });
  const other = await save("Client", { name: "After" });
  const rehearsal = await call("backups", { action: "rehearse" });
  assert.notEqual(first.destination, rehearsal.destination);
  const copy = new (require("node:sqlite").DatabaseSync)(
    require("node:path").join(rehearsal.destination, "workspace.sqlite"),
    { readOnly: true },
  );
  assert.ok(copy.prepare("select id from records where id=?").get(original.id));
  assert.ok(!copy.prepare("select id from records where id=?").get(other.id));
  copy.close();
  assert.ok((await call("records")).some((r) => r.id === other.id));
});

test("client navigation, scoped search, dirty cancel and mobile layout", async (t) => {
  const { p, go, click, a, b, save, form } = await fixture(t);
  await save(
    "Note",
    { name: "Beta memo", body: "Sample", day: "2026-12-16", type: "General" },
    b,
  );
  await go("Client", a);
  await p.locator("aside nav").getByText("Calendar").click();
  await p.waitForURL("**/#" + a + "/Calendar");
  await p.locator("#search").fill("Beta memo");
  await p.getByText("No matching records").waitFor();
  await click("Search everywhere");
  await p
    .locator(".recordSearch button")
    .filter({ hasText: "Beta memo" })
    .waitFor();
  await click("Clear search");
  await p.setViewportSize({ width: 375, height: 800 });
  await p.getByLabel("Go to section").selectOption({ label: "Tasks & notes" });
  await p.waitForURL("**/#" + a + "/Task");
  await click("+ New task");
  await form.getByLabel("Name", { exact: true }).fill("Keep draft");
  p.once("dialog", (d) => d.dismiss());
  await p.keyboard.press("Escape");
  assert.equal(
    await form.getByLabel("Name", { exact: true }).inputValue(),
    "Keep draft",
  );
  p.once("dialog", (d) => d.accept());
  await click("Cancel");
  await form.waitFor({ state: "hidden" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});
