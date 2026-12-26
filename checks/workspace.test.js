const test = require("node:test"),
  assert = require("node:assert/strict");
test(
  "client bookmarks, distinct reels and grouping by local day",
  { timeout: 120000 },
  async (t) => {
    const { base, save, db } = await require("./helper")(t);
    const a = (await save("Client", { name: "Atlas" })).id;
    const b = (await save("Client", { name: "Birch" })).id;
    const day = require("../src/events").ist().slice(0, 7);
    for (const [i, client] of [a, a, b].entries()) {
      const content = (
        await save(
          "Content",
          {
            name: i === 2 ? "Birch exclusive" : "Summer",
            workflow: "Complete",
            type: "Reel",
          },
          client,
        )
      ).id;
      for (const [index, platform] of (i
        ? ["Instagram"]
        : ["Instagram", "Facebook", "YouTube", "Threads"]
      ).entries()) {
        await save(
          "Publication",
          {
            name: "Original title",
            platform,
            content,
            outcome: "Published",
            url: "https://example.org/" + platform,
            actual:
              day +
              (index === 3 ? "-16" : "-15") +
              (index === 1 ? "T14:00" : ""),
          },
          client,
        );
      }
    }
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
      args: ["--disable-background-networking"],
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1366, height: 880 },
    });
    page.setDefaultTimeout(15000);
    const nav = (name) =>
      page.locator("aside").getByRole("button", { name, exact: true }).click();
    const tab = (name) =>
      page
        .locator(".subnav")
        .getByRole("button", { name, exact: true })
        .click();
    await page.goto(base + "/#/Client");
    await page.getByRole("link", { name: /Atlas/ }).click();
    await page.reload();
    await page.getByRole("heading", { name: "Atlas" }).waitFor();
    assert.ok(
      !(await page
        .locator("main")
        .innerText()
        .then((s) => s.includes("Birch exclusive"))),
    );
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await tab("Calendar");
    const cards = page.locator(".event");
    const triple = cards.filter({ hasText: "YouTube" });
    await triple.waitFor();
    assert.equal(await triple.locator(".platforms span").count(), 3);
    assert.equal(await cards.count(), 3);
    assert.equal(await cards.filter({ hasText: "Threads" }).count(), 1);
    await page.getByLabel("type", { exact: true }).selectOption("Reel");
    assert.equal(await cards.count(), 3);
    await page.screenshot({ path: "test-results/phase8-month.png" });
    await triple.click();
    const panel = page.getByRole("dialog", { name: "Record details" });
    assert.equal(await panel.getByRole("link").count(), 4);
    assert.equal(await panel.locator("input").count(), 0);
    await panel.getByText("Close").click();
    await tab("Timeline");
    await triple.waitFor();
    assert.equal(await cards.count(), 3);
    await page.getByLabel(/technical history/).check();
    assert.ok((await cards.count()) > 3);
    await nav("Calendar");
    assert.equal(await page.getByLabel("Client scope").inputValue(), a);
    assert.equal(await cards.count(), 3);
    await page.getByLabel("Client scope").selectOption("");
    await triple.waitFor();
    assert.equal(await cards.count(), 4);
    await page.getByLabel("Start date").fill(day + "-15");
    await page.getByLabel("Calendar view").selectOption("Day");
    assert.equal(await cards.count(), 3);
    await page.getByLabel("Client scope").selectOption(b);
    assert.equal(await cards.count(), 1);
    await tab("Overview");
    await page.getByRole("heading", { name: "Birch" }).waitFor();
    assert.equal(
      db
        .prepare("select count(*) n from records where kind='Publication'")
        .get().n,
      6,
    );
    await page.getByText("+ Add creative").click();
    const form = page.locator("dialog[open] form");
    await form.getByLabel("Name", { exact: true }).fill("New reel");
    await form.getByLabel("Type", { exact: true }).fill("Reel");
    await form.getByLabel("Workflow").selectOption("Complete");
    await form.getByLabel("Approval").selectOption("Approved");
    for (const [i, platform] of [
      "Instagram",
      "Facebook",
      "YouTube",
    ].entries()) {
      await form.getByText("+ Add platform").click();
      await form.getByLabel("Platform " + (i + 1)).fill(platform);
      if (!i) await form.getByLabel("Published date").fill(day + "-12");
      await form
        .getByLabel("Post URL " + (i + 1))
        .fill("https://example.org/" + platform + "/new");
    }
    await form.getByText("Save", { exact: true }).click();
    await panel.waitFor();
    assert.equal(await panel.getByRole("link").count(), 3);
    await panel.getByText("Close").click();
    await tab("Calendar");
    await cards.filter({ hasText: "New reel" }).waitFor();
    assert.equal(await cards.filter({ hasText: "New reel" }).count(), 1);
    assert.equal(
      db
        .prepare("select count(*) n from records where kind='Publication'")
        .get().n,
      9,
    );
    await tab("Media");
    await page.getByText("Creatives without local files").click();
    assert.ok(await page.getByText("New reel", { exact: true }).isVisible());
    await nav("Dashboard");
    await page.getByRole("heading", { name: "Dashboard" }).waitFor();
    assert.match(
      await page.locator(".numbers").innerText(),
      /Delivered this month\s*4\s*Platform posts this month\s*9/,
    );
    await page.getByRole("button", { name: /Atlas.*delivered/ }).click();
    await page.getByRole("heading", { name: "Atlas" }).waitFor();
    await page.screenshot({ path: "test-results/profile8.png" });
    await page.setViewportSize({ width: 375, height: 810 });
    await page.getByRole("button", { name: "Dark mode" }).click();
    await page.screenshot({ path: "test-results/phone8.png" });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await tab("Calendar");
    await triple.waitFor();
    await triple.click();
    assert.ok(
      await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await panel.getByText("Close").click();
    await tab("Content");
    await page.getByText("No local preview").first().waitFor();
  },
);
