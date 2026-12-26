const test = require("node:test"),
  assert = require("node:assert/strict");
test(
  "payments without bills, rupees, next date, partial collection and scope",
  { timeout: 120000 },
  async (t) => {
    const { base, save, call, db } = await require("./helper")(t);
    const client = (await save("Client", { name: "Acorn" })).id;
    const other = (await save("Client", { name: "Other" })).id;
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
      args: ["--disable-background-networking"],
    });
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const field = (k) => page.locator('dialog [name="' + k + '"]');
    await page.goto(base + "/#" + client + "/Billing");
    await click("+ Record payment");
    await click("Save payment");
    await page.getByText("Choose how the client paid you.").waitFor();
    await field("method").selectOption("UPI");
    await field("amount").fill("20000");
    await field("name").fill("December management");
    await field("day").fill("2025-12-26");
    await page.screenshot({ path: "test-results/payment-form.png" });
    await click("Save payment");
    await page.locator(".receipt").waitFor();
    assert.match(await page.locator(".receipt").innerText(), /₹20,000/);
    const p = JSON.parse(
      db.prepare("select data from records where kind='Payment'").get().data,
    );
    assert.equal(p.amount, 2000000);
    assert.equal(p.method, "UPI");
    assert.equal(p.bill, undefined);
    assert.equal((await call("report")).received.INR, 2000000);
    await click("+ Record payment");
    await field("method").selectOption("Cash");
    await field("amount").fill("125.50");
    await field("name").fill("Poster");
    await page.getByLabel("Schedule the next payment too").check();
    await click("Save payment");
    await page
      .getByText("Choose a next payment date after the date received.")
      .waitFor();
    await field("nextDay").fill("2099-02-02");
    await field("nextAmount").fill("5000");
    await field("nextName").fill("Next month");
    await click("Save payment");
    await page.getByText("Record received").waitFor();
    assert.equal((await call("report")).outstanding.INR, 500000);
    await click("Record received");
    await field("method").selectOption("Bank transfer");
    await field("amount").fill("6000");
    await click("Save payment");
    await page.getByText(/Only ₹5,000/).waitFor();
    await field("amount").fill("2000");
    await click("Save payment");
    await page.locator(".due").getByText("₹3,000", { exact: true }).waitFor();
    await page.reload();
    await page.locator(".due").getByText("₹3,000", { exact: true }).waitFor();
    assert.equal((await call("report")).received.INR, 2212550);
    assert.equal(
      (await call("report?client=" + other)).received.INR,
      undefined,
    );
    await page.screenshot({ path: "test-results/payments.png" });
    await page.setViewportSize({ width: 375, height: 800 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Record received");
    await field("method").selectOption("UPI");
    await click("Save payment");
    await page.getByText("No upcoming payments scheduled.").waitFor();
    assert.equal((await call("report")).outstanding.INR, 0);
    assert.equal((await call("alerts")).length, 0);
    await click("Schedule next payment");
    await click("Save next payment");
    await page.getByText("Choose the next payment date.").waitFor();
    assert.ok(
      !(await page.locator("dialog[open]").innerText()).includes("undefined"),
    );
  },
);
