const test = require("node:test");
const assert = require("node:assert/strict");
test("client social profiles preserve existing links and additional accounts", async (t) => {
  const { base, save } = await require("./helper")(t);
  const original = "https://www.instagram.com/acorn/";
  const client = await save("Client", { name: "Acorn", handles: original });
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.setDefaultTimeout(8000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(base + "/#" + client.id + "/Client");
  await click("Manage social profiles");
  assert.equal(
    await page.getByLabel("Instagram profile", { exact: true }).inputValue(),
    original,
  );
  await page
    .getByLabel("Facebook profile", { exact: true })
    .fill("https://facebook.com/acorn");
  await page.getByLabel("YouTube profile", { exact: true }).fill("@acorn");
  await click("+ Add platform");
  await page.getByLabel("Platform 4").selectOption("Instagram");
  await page
    .getByLabel("Instagram profile", { exact: true })
    .last()
    .fill("@second");
  await click("Save");
  await page.getByText("@second").waitFor();
  await page.reload();
  await page.locator('a[href="' + original + '"]').waitFor();
  await page.locator('a[href="https://facebook.com/acorn"]').waitFor();
  await page.getByText("@acorn").waitFor();
  await page.getByText("@second").waitFor();
});
