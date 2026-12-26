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
    assert.equal(await form.locator("select").count(), 1);
    await form.getByLabel("Name", { exact: true }).fill("Next video shoot");
    await form.getByLabel("Planned", { exact: true }).fill("2026-12-25T09:00");
    await click("Save");
    await page.getByText("Next video shoot", { exact: true }).waitFor();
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
