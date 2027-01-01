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
  await p.getByRole("button", { name: "Filters", exact: true }).click();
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
  await p.getByRole("button", { name: "Filters", exact: true }).click();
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
  await p.locator(".teamLine").filter({ hasText: "28 Mar 2026" }).waitFor();
  await p.goto(base + "/#" + a + "/Calendar");
  await p.getByRole("button", { name: "Filters", exact: true }).click();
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
test("responsive controls, bulk updates and date shortcuts", async (t) => {
  const { p, save, a, base, call, day } = await fixture(t);
  const draft = await save(
    "Content",
    {
      name: "Launch photo",
      workflow: "Draft",
      type: "Poster",
      planned: day + "T15:00",
      caption: "Keep caption",
    },
    a,
  );
  await p.goto(base);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Collapse sidebar");
  await click("Expand sidebar");
  await click("More insights");
  await p.getByText("Delivered this month").first().waitFor();
  await click("Creatives");
  await click("Select open work");
  await p.getByLabel("Select Launch photo").check();
  p.once("dialog", (d) => d.accept());
  await click("Complete today");
  await p.getByLabel("Select Launch photo").waitFor({ state: "hidden" });
  const after = (await call("records")).find((r) => r.id === draft.id);
  assert.equal(after.data.caption, "Keep caption");
  assert.equal(after.data.completed, day);
  await p.setViewportSize({ width: 375, height: 820 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByLabel("Go to section").selectOption({ label: "Calendar" });
  await p.locator(".days.List").waitFor();
  assert.ok((await p.locator(".days.List").boundingBox()).y < 600);
  await p.getByLabel("Go to section").selectOption({ label: "Creatives" });
  await click("+ Add creative");
  const form = p.locator("dialog[open] form");
  await form.getByRole("button", { name: /Pick work date/i }).click();
  const picker = p.locator("dialog.dayPicker");
  await picker.waitFor();
  assert.ok(await picker.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
  await picker.getByText("Yesterday", { exact: true }).click();
  assert.equal(
    await form
      .getByLabel("Work date and time (IST)", { exact: true })
      .inputValue(),
    new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10),
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
});
test("creative validation keeps the draft, flags each field and saves after correction", async (t) => {
  const { a, p, base, day, call } = await fixture(t);
  await p.goto(base);
  await p.getByText("+ Add creative").click();
  const f = p.locator("dialog[open] form");
  const button = (name) => f.getByRole("button", { name, exact: true });
  const field = (name) => f.getByLabel(name, { exact: true });
  await field("Caption").fill("Keep my caption");
  await field("Work date and time (IST)").fill("");
  await button("Save").click();
  await f.getByText("Choose a client.", { exact: true }).waitFor();
  assert.equal(await f.locator("[aria-invalid=true]").count(), 4);
  assert.equal(
    await f
      .locator("select")
      .first()
      .evaluate((e) => e === document.activeElement),
    true,
  );
  await p.screenshot({ path: "test-results/creative-errors.png" });
  await f.locator("select").first().selectOption(a);
  await field("Name").fill("Event posting");
  await button("Reel").click();
  await field("Work date and time (IST)").fill("2099-01-01");
  await button("Instagram").click();
  await field("Published date").fill(day);
  await field("Post URL 1").fill("wrong");
  const buffer = await p.screenshot({
    clip: { x: 0, y: 0, width: 48, height: 48 },
  });
  await f
    .locator("input[type=file]")
    .setInputFiles({ name: "keep.png", mimeType: "image/png", buffer });
  await button("Save & add another").click();
  await f.getByText(/Choose a work date and time/).waitFor();
  await f.getByText(/Enter a complete post URL/).waitFor();
  assert.equal(await field("Caption").inputValue(), "Keep my caption");
  assert.equal(await f.locator(".mediaQueue img").count(), 1);
  assert.equal(
    (await call("records")).filter((x) => x.kind === "Content").length,
    0,
  );
  await f.locator(".workDates").getByText("Today").click();
  await field("Post URL 1").fill("https://example.org/test");
  const uploaded = p.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/api/files/"),
  );
  await button("Save").click();
  assert.ok((await uploaded).ok());
  await f.waitFor({ state: "hidden" });
  const all = await call("records");
  const creative = all.find((x) => x.kind === "Content");
  assert.equal(creative.data.caption, "Keep my caption");
  assert.equal(
    all.find((x) => x.kind === "Publication").data.content,
    creative.id,
  );
  assert.equal(
    (await call("files")).filter((x) => x.record === creative.id).length,
    1,
  );
});
test("invalid creative does not produce dependent post errors", async (t) => {
  const { call, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const item = (kind, data) => ({
    id: crypto.randomUUID(),
    op: crypto.randomUUID(),
    client,
    version: 0,
    kind,
    data,
  });
  const creative = item("Content", {
    type: "Poster",
    name: "Event",
    workflow: "Complete",
    unsupported: true,
  });
  const post = item("Publication", {
    name: "Event",
    platform: "Instagram",
    actual: "2020-12-01",
    outcome: "Published",
    content: creative.id,
  });
  const result = await call("import", {
    items: [creative, post],
    commit: true,
  });
  assert.equal(result.applied, false);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0].message, /unsupported/);
  assert.ok(!(await call("records")).some((x) => x.id === creative.id));
});
test("a stale API explains why completion is unavailable before opening forms", async (t) => {
  const { p, base } = await fixture(t);
  await p.route("**/api/access", (route) =>
    route.fulfill({ status: 200, json: {} }),
  );
  await p.goto(base);
  await p.getByText(/local SocialPulse server is out of date/).waitFor();
  assert.equal(await p.getByText("+ Add creative").count(), 0);
  await p.unroute("**/api/access");
  await p.getByRole("button", { name: "Retry" }).click();
  await p.getByText("+ Add creative").waitFor();
});
