const test = require("node:test"),
  assert = require("node:assert/strict");
test("desktop and mobile client flow", { timeout: 90000 }, async (t) => {
  const { base, db } = await require("./helper")(t);
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(base + "/#/Client");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();

  await click("+ New client");
  await page.getByLabel("Name", { exact: true }).fill("Studio");
  await click("Save");
  await page.getByRole("link", { name: /Studio/ }).click();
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
  await page.setViewportSize({ width: 1200, height: 800 });
  const client = db
    .prepare("select id from records where kind='Client'")
    .get().id;
  const save = (kind, data, client) =>
    require("../src/store").save(db, {
      kind,
      data,
      client,
      id: crypto.randomUUID(),
      op: crypto.randomUUID(),
      version: 0,
    });
  const content = (
    await save(
      "Content",
      { name: "Sample", workflow: "Draft", type: "Poster" },
      client,
    )
  ).id;
  for (let i = 0; i < 36; i++)
    await save(
      "Metric",
      {
        name: "Sample",
        platform: "Platform " + i,
        content,
        day: require("../src/events").ist().slice(0, 10),
        views: 0,
        provenance: "Fixture",
      },
      client,
    );
  await page.getByLabel("More client pages").selectOption("Analytics");
  await page.locator(".report").waitFor();
  assert.ok(
    !(await page.locator(".report").innerText()).includes(
      "Current outstanding",
    ),
  );
  const pdf = await page.pdf({ format: "A4" });
  assert.ok(
    (await require("pdf-lib").PDFDocument.load(pdf)).getPageCount() > 1,
  );
  await click("Overview");
  await page.getByLabel("More client pages").selectOption("ClientSettings");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await click("Edit profile");
  await page.getByLabel("Name", { exact: true }).fill("Offline studio");
  await click("Save");
  await page.getByText(/1 pending/).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Offline studio" }).waitFor();
  await page.context().setOffline(false);
  await page.getByText(/1 pending/).waitFor({ state: "hidden" });
  assert.equal(
    require("../src/store").get(db, client).data.name,
    "Offline studio",
  );
  assert.equal(require("../src/store").get(db, client).version, 2);
  await page.context().setOffline(true);
  await click("Edit profile");
  await page.getByLabel("Name", { exact: true }).fill("Local change");
  await click("Save");
  await page.getByText(/1 pending/).waitFor();
  require("../src/store").save(db, {
    ...require("../src/store").get(db, client),
    data: { name: "Server change" },
    op: crypto.randomUUID(),
  });
  await page.context().setOffline(false);
  await page.getByText("Review pending edit").waitFor();
  await click("Discard this local edit");
  await page.getByRole("heading", { name: "Server change" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Server change" }).waitFor();
  assert.equal(await page.locator("input[type=password]").count(), 0);
});
