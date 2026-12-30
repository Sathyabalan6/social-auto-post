const test = require("node:test"),
  assert = require("node:assert/strict");
test(
  "task without type, checklist progress, completion and reopening",
  { timeout: 180000 },
  async (t) => {
    const { base, save, call } = await require("./helper")(t);
    const client = (await save("Client", { name: "Studio" })).id;
    const simple = await save(
      "Task",
      { name: "No type", planned: "2026-12-25T09:00" },
      client,
    );
    assert.equal(simple.data.type, "Task");
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 390, height: 800 },
    });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto(base + "/#" + client + "/Task");
    await click("+ New task");
    const form = page.locator("dialog[open]");
    assert.equal(await form.locator('[data-field="type"]').count(), 0);
    const lead = form.getByRole("combobox", { name: "Reminder", exact: true });
    assert.equal(await lead.inputValue(), "");
    await lead.selectOption("60");
    await form.getByLabel("Name", { exact: true }).fill("Next video shoot");
    await form.getByLabel("Planned", { exact: true }).fill("2026-12-25T09:00");
    await click("Save");
    await page.getByText("Next video shoot", { exact: true }).waitFor();
    assert.equal(
      (await call("records")).find((r) => r.data.name === "Next video shoot")
        .data.lead,
      60,
    );
    await click("+ New task");
    await form.getByLabel("Name", { exact: true }).fill("Shoot checklist");
    await click("Checklist");
    await click("Save");
    await page.getByText(/Enter at least one checklist item/).waitFor();
    for (let i = 1; i <= 5; i++)
      await form.getByLabel("Item " + i, { exact: true }).fill("Step " + i);
    await click("Save");
    const progress = (n) =>
      page.getByText("Checklist · " + n + " of 5 done").waitFor();
    await progress(0);
    for (let i = 1; i <= 5; i++) {
      await page.getByLabel("Step " + i, { exact: true }).check();
      await progress(i);
    }
    await page.reload();
    await progress(5);
    const task = async () =>
      (await call("records")).find((r) => r.data.name === "Shoot checklist")
        .data;
    assert.ok((await task()).completed);
    await page.getByLabel("Step 2", { exact: true }).uncheck();
    await progress(4);
    assert.ok(!(await task()).completed);
  },
);

test("personal checklists work without clients and stay out of client views", async (t) => {
  const { base, save, call } = await require("./helper")(t);
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const form = page.locator("dialog[open]");
  await page.goto(base + "/#/Task");
  await click("+ Personal checklist");
  assert.equal(await form.getByLabel("Client (optional)").inputValue(), "");
  await form.getByLabel("Name", { exact: true }).fill("Weekend");
  await form.getByLabel("Item 1", { exact: true }).fill("Charge battery");
  await form.getByLabel("Planned", { exact: true }).fill("2030-08-11T09:00");
  await click("Save");
  await page.getByLabel("Charge battery").check();
  await page.getByText("Checklist · 1 of 1 done").waitFor();
  await page.reload();
  await page.getByText("Checklist · 1 of 1 done").waitFor();
  const row = (await call("records")).find((r) => r.data.name === "Weekend");
  assert.equal(row.client, null);
  assert.ok((await call("events")).some((e) => e.source === row.id));
  const c = await save("Client", { name: "Studio" });
  assert.ok(
    !(await call("records?client=" + c.id)).some((r) => r.id === row.id),
  );
  await page.goto(base + "/#" + c.id + "/Task");
  await page.reload();
  await click("+ Personal checklist");
  assert.equal(await form.getByLabel("Client (optional)").inputValue(), "");
  await form.getByLabel("Name", { exact: true }).fill("Travel");
  await form.getByLabel("Item 1", { exact: true }).fill("Pack");
  await click("Save");
  await page.getByLabel("Pack", { exact: true }).waitFor();
  assert.equal(
    (await call("records")).find((r) => r.data.name === "Travel").client,
    null,
  );
});
test(
  "calendar popup autosaves individual and bulk changes, rolls back failed writes and reopens",
  { timeout: 180000 },
  async (t) => {
    const { base, save, call } = await require("./helper")(t);
    const planned =
      new Date(Date.now() + 19800000).toISOString().slice(0, 10) + "T12:00";
    const row = await save("Task", {
      name: "Report checklist",
      planned,
      checklist: ["Weekly report", "Monthly report"].map((text) => ({
        text,
        done: false,
      })),
    });
    const read = async () =>
      (await call("records")).find((r) => r.id === row.id);
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 390, height: 800 },
    });
    await page.goto(base + "/#/Calendar");
    await page
      .locator(".event")
      .filter({ hasText: "Report checklist" })
      .first()
      .click();
    const popup = page.getByRole("dialog", { name: "Record details" });
    const first = popup.getByLabel("Weekly report"),
      last = popup.getByLabel("Monthly report");
    const mark = popup.getByRole("button", { name: "Mark all complete" });
    const saved = () => popup.getByText("Saved", { exact: true }).waitFor();
    await page.route("**/api/records", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 409,
            json: { error: "Record changed. Reload before editing." },
          })
        : route.continue(),
    );
    await first.click();
    await popup
      .getByRole("alert")
      .filter({ hasText: /Record changed/ })
      .waitFor();
    assert.equal(await first.isChecked(), false);
    await page.unroute("**/api/records");
    await first.check();
    await saved();
    assert.deepEqual(
      (await read()).data.checklist.map((item) => item.done),
      [true, false],
    );
    await mark.click();
    await popup.getByText("Checklist · 2 of 2 done").waitFor();
    await saved();
    const finished = await read();
    assert.ok(finished.data.completed);
    assert.equal(finished.version, row.version + 2);
    assert.equal(await mark.count(), 0);
    await page.reload();
    await page
      .locator(".event")
      .filter({ hasText: "Report checklist" })
      .first()
      .click();
    assert.ok(await last.isChecked());
    await last.uncheck();
    await saved();
    assert.ok(!(await read()).data.completed);
    await mark.waitFor();
    await page.context().setOffline(true);
    await mark.click();
    await popup.getByText(/Sync pending/).waitFor();
    assert.ok(!(await read()).data.completed);
    await page.context().setOffline(false);
    await saved();
    assert.ok((await read()).data.completed);
  },
);
test("task order, ownership, date display, completion and calendar projection", async (t) => {
  const { base, save } = await require("./helper")(t);
  const client = (await save("Client", { name: "Studio" })).id;
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const task = (name, data) => save("Task", { name, ...data }, client);
  await task("Closed", { planned: day + "T09:00", completed: day + "T11:00" });
  await task("Undated", {});
  await task("Future", { planned: "2099-01-01T12:15" });
  await task("Overdue", { planned: "2020-12-28T12:15" });
  await save("Task", {
    name: "Equipment",
    planned: day + "T12:15",
    checklist: [
      { text: "Lens", done: true },
      { text: "Tripod", done: false },
    ],
  });
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 820 } });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(base + "/#" + client + "/Task");
  await page.getByText("28 Dec 2020, 12:15 PM").waitFor();
  assert.deepEqual(await page.locator(".recordTitle").allTextContents(), [
    "Overdue",
    "Future",
    "Undated",
    "Closed",
  ]);
  await click("Overdue");
  const popup = page.getByRole("dialog", { name: "Record details" });
  await popup.getByText("28 Dec 2020, 12:15 PM").waitFor();
  await popup.getByRole("button", { name: "Complete", exact: true }).click();
  await popup.getByRole("button", { name: "Reopen" }).click();
  await popup.getByRole("button", { name: "Complete", exact: true }).waitFor();
  await click("Edit task");
  assert.match(await page.locator(".taskOwner").innerText(), /Studio/);
  await click("Cancel");
  await page.goto(base + "/#/Calendar");
  const closed = page.locator(".event").filter({ hasText: "Closed" });
  await closed.first().waitFor();
  assert.equal(await closed.count(), 1);
  const eq = page.locator(".event").filter({ hasText: "Equipment" });
  await eq.getByText("1/2 completed").waitFor();
  await eq.click();
  await click("Edit task");
  assert.match(await page.locator(".taskOwner").innerText(), /Personal/);
  await click("Cancel");
  await page.goto(base + "/#/Timeline");
  await closed.nth(1).waitFor();
  assert.equal(await closed.count(), 2);
});
