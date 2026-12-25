const test = require("node:test"),
  assert = require("node:assert/strict");
test("desktop and mobile client flow", { timeout: 40000 }, async (t) => {
  const { base, password } = await require("./helper")(t);
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(base);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.getByLabel("Operator password").fill(password);
  await click("Sign in");
  await click("+ New client");
  await page.getByLabel("Name", { exact: true }).fill("Studio");
  await click("Save");
  await click("Open workspace");
  await page.getByRole("heading", { name: "Overview" }).waitFor();
  for (const width of [1240, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await click(width === 375 ? "Light mode" : "Dark mode");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await click("Sign out");
  await page.getByLabel("Operator password").waitFor();
});
