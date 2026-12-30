const test = require("node:test"),
  assert = require("node:assert/strict");
async function fixture(t) {
  const ctx = await require("./helper")(t);
  const a = (await ctx.save("Client", { name: "Acorn" })).id,
    b = (await ctx.save("Client", { name: "Blue" })).id;
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1280, height: 810 } });
  p.setDefaultTimeout(12000);
  return { ...ctx, a, b, p, day: require("../src/events").ist().slice(0, 10) };
}
test("client selection, counters, overlapping statuses and notifications", async (t) => {
  const { a, p, base, save, day } = await fixture(t);
  const done = await save(
    "Content",
    {
      name: "Both",
      workflow: "Complete",
      type: "Poster",
      completed: day,
      approval: "Pending",
    },
    a,
  );
  await save(
    "Content",
    {
      name: "Draft",
      workflow: "Draft",
      type: "Poster",
      planned: "2020-01-01T10:00",
      approval: "Pending",
    },
    a,
  );
  for (const platform of ["X", "Instagram"])
    await save(
      "Publication",
      {
        name: "Both",
        platform,
        outcome: "Published",
        actual: day,
        content: done.id,
      },
      a,
    );
  await save(
    "Reminder",
    { name: "Future", type: "Reminder", planned: "2099-02-03T00:00" },
    a,
  );
  await p.goto(base);
  await p.getByText("+ Add creative").click();
  assert.equal(await p.locator("dialog[open] select").first().inputValue(), "");
  await p.getByRole("button", { name: "Cancel", exact: true }).click();
  for (const [title, count] of [
    ["Completed creatives", 1],
    ["Published creatives", 1],
    ["Platform posts", 2],
  ]) {
    await p.goto(base + "/#" + a + "/Client");
    await p.locator(".numbers button").filter({ hasText: title }).click();
    await p.getByText("Show all creatives").waitFor();
    assert.equal(await p.locator(".recordTitle").count(), count);
  }
  await p.goto(base + "/#" + a + "/Calendar");
  await p.getByLabel("Work filter").selectOption("Completed");
  await p.locator(".event").filter({ hasText: "Both" }).waitFor();
  await p.goto(base + "/#" + a + "/Reminder");
  await p.getByText("+ New reminder").waitFor();
  assert.equal(await p.getByText("Mark read", { exact: true }).count(), 1);
});
test("batch entry keeps client and work day without copying files, links or title", async (t) => {
  const { a, p, base, call } = await fixture(t);
  await p.goto(base);
  await p.getByText("+ Add creative").click();
  const form = p.locator("dialog[open] form");
  await form.locator("select").first().selectOption(a);
  await form.getByLabel("Name", { exact: true }).fill("One");
  await form.getByText("Poster", { exact: true }).first().click();
  const day = form.getByLabel("Work date and time (IST)", { exact: true });
  await day.fill("2020-01-04");
  const preview = await p.screenshot({
    clip: { x: 0, y: 0, width: 100, height: 100 },
  });
  await form.locator("input[type=file]").setInputFiles({
    name: "example.png",
    mimeType: "image/png",
    buffer: preview,
  });
  await form.locator(".mediaQueue img").waitFor();
  assert.ok(
    await form
      .locator(".mediaQueue img")
      .evaluate((img) => img.naturalWidth > 0),
  );
  await form.getByRole("button", { name: "Instagram", exact: true }).click();
  await form.getByLabel("Post URL 1").fill("https://example.org/post");
  await form.getByText("Save & add another").click();
  await form.locator('[data-field="name"] input:placeholder-shown').waitFor();
  assert.equal(await form.locator("select").first().inputValue(), a);
  assert.equal(await day.inputValue(), "2020-01-04");
  assert.equal(await form.locator(".linkForm,.mediaQueue img").count(), 0);
  assert.equal(
    (await call("records")).filter((r) => r.kind === "Content").length,
    1,
  );
});
test("offline calendar survives reload and shows queued rescheduling until reconnect", async (t) => {
  const { p, a, base, day, call, save } = await fixture(t);
  const r = await save(
    "Task",
    { name: "Offline draft", planned: day + "T10:00" },
    a,
  );
  await p.goto(base + "/#" + a + "/Calendar");
  const card = p.locator(".event").filter({ hasText: "Offline draft" });
  await card.waitFor();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await card.waitFor();
  await card.click();
  await p.getByRole("button", { name: "Reschedule", exact: true }).click();
  const planned = p.getByLabel("Planned", { exact: true });
  await planned.fill(day + "T11:00");
  await p.getByRole("button", { name: "Save", exact: true }).click();
  await p.getByText(/1 pending/).waitFor();
  await p.reload();
  await card.waitFor();
  assert.match(await card.innerText(), /11:00/);
  await p.context().setOffline(false);
  await p.getByText(/1 pending/).waitFor({ state: "hidden" });
  assert.equal(
    (await call("records")).find((item) => item.id === r.id).data.planned,
    day + "T11:00",
  );
});
test("calendar batch controls and summary report hide financial details", async (t) => {
  const { p, a, base, day, save, call } = await fixture(t);
  const r = await save("Task", { name: "Design", planned: day + "T09:00" }, a);
  await p.goto(base + "/#" + a + "/Calendar");
  await p.getByText("Reschedule several").click();
  await p.locator(".event").filter({ hasText: "Design" }).click();
  await p.getByLabel("Move to", { exact: true }).fill("2025-01-04");
  p.once("dialog", (d) => d.accept());
  await p.getByText("Move selected").click();
  await p.getByText("Reschedule several").waitFor();
  assert.equal(
    (await call("records")).find((item) => item.id === r.id).data.planned,
    "2025-01-04T09:00",
  );
  await p.getByLabel("More client pages").selectOption("Analytics");
  await p.getByLabel("Include billing").check();
  await p.getByLabel("Report format").selectOption("Client monthly");
  await p.getByLabel("Report month").fill("2025-01");
  await p
    .locator(".report")
    .getByText(/2025-01-01 through 2025-01-31/)
    .waitFor();
  assert.doesNotMatch(
    await p.locator(".report").innerText(),
    /Campaign budgets|outstanding|Received in period/i,
  );
});
test("team directory, assignment, calendar and repeat work", async (t) => {
  const { a, p, base, save, call } = await fixture(t);
  const task = await save(
    "Task",
    {
      name: "Weekly brief",
      planned: "2026-03-21T10:00",
      completed: "2026-03-21T09:00",
      repeat: "Weekly",
    },
    a,
  );
  await call(
    "records",
    { ...task, op: crypto.randomUUID(), data: { ...task.data, assignee: a } },
    400,
  );
  await p.goto(base);
  await p.getByRole("button", { name: "Team", exact: true }).click();
  await p.getByText("+ New member").click();
  const form = p.locator("dialog[open] form");
  await form.locator("input").first().fill("Rina");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await p.locator(".teamChoices").getByText("Rina", { exact: false }).click();
  await p.locator(".teamChoices").getByText("Everyone").click();
  await p.locator(".teamChoices").getByText("Completed").click();
  await p.getByText(/Create next/).click();
  await form.locator(".teamFields summary").click();
  await form.getByLabel("Assigned to").selectOption({ label: "Rina" });
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await p.locator(".teamChoices").getByText("Open", { exact: true }).click();
  await p.locator(".teamLine").filter({ hasText: "2026-03-28" }).waitFor();
  await p.goto(base + "/#" + a + "/Calendar");
  await p.getByLabel("Team member").selectOption({ label: "Rina" });
});
test("team batch rollback and completion preserve creative history", async (t) => {
  const { save, call } = await require("./helper")(t);
  const client = (await save("Client", { name: "A" })).id;
  const member = await save("Member", { name: "Designer" }, null);
  const task = await save("Task", { name: "Brief" }, client);
  const creative = await save(
    "Content",
    {
      name: "Poster",
      type: "Poster",
      workflow: "Draft",
      revisions: [{ day: "2026-01-10", note: "Update colours" }],
    },
    client,
  );
  const items = [task, creative].map(({ id, version }) => ({ id, version }));
  await call(
    "team-work",
    { items: [items[0], items[0]], assignee: member.id },
    409,
  );
  await call("team-work", { items, assignee: member.id });
  await call("team-work", {
    items: items.map((x) => ({ ...x, version: x.version + 1 })),
    complete: true,
  });
  const rows = await call("records");
  const result = rows.find((r) => r.id === creative.id).data;
  const history = await call("work-history/" + creative.id);
  assert.equal(history.length, 3);
  assert.equal(history[2].data.workflow, "Draft");
  assert.equal(result.assignee, member.id);
  assert.ok(result.completed);
  assert.equal(result.revisions[0].note, "Update colours");
});
