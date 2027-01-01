const test = require("node:test"),
  assert = require("node:assert/strict");
test(
  "client bookmarks, distinct reels and grouping by local day",
  { timeout: 120000 },
  async (t) => {
    // The fixtures span two publication days in the same reporting month.
    const now = new Date("2026-12-28T09:00:00Z");
    t.mock.timers.enable({ apis: ["Date"], now });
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
            planned: day + "-15T17:43",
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
    await page.clock.setFixedTime(now);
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
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await page.getByLabel("type", { exact: true }).selectOption("Reel");
    assert.equal(await cards.count(), 3);
    await page.screenshot({ path: "test-results/phase8-month.png" });
    await triple.click();
    const panel = page.getByRole("dialog", { name: "Record details" });
    assert.equal(await panel.getByRole("link").count(), 4);
    assert.equal(await panel.locator("input").count(), 0);
    await panel.getByText("Close").click();
    await page.getByLabel("More client pages").selectOption("Timeline");
    await triple.waitFor();
    assert.equal(await cards.count(), 3);
    await page.getByText("Advanced", { exact: true }).click();
    await page.getByLabel(/technical history/).check();
    assert.ok((await cards.count()) > 3);
    await tab("Calendar");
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
    assert.equal(
      await form
        .getByRole("combobox", { name: "Status", exact: true })
        .inputValue(),
      "Complete",
    );
    assert.equal(await form.getByLabel("Approval").isVisible(), false);
    await form
      .getByRole("combobox", { name: "Status", exact: true })
      .selectOption("Draft");
    assert.equal(
      await form
        .getByRole("combobox", { name: "Status", exact: true })
        .inputValue(),
      "Draft",
    );
    assert.equal(await form.getByLabel("Approval").inputValue(), "");
    const original = page.viewportSize();
    await page.setViewportSize({ width: 375, height: 680 });
    const schedule = form.getByLabel("Planned date and time (IST)", {
      exact: true,
    });
    await schedule.fill("2028-01-31T17:43");
    const openPicker = form.getByRole("button", { name: /Pick planned/ });
    await openPicker.click();
    const calendar = page.locator("dialog.dayPicker");
    assert.ok(
      await calendar.evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await calendar.getByLabel("Next month").click();
    await page.keyboard.press("Enter");
    await calendar.getByText(/Apply/).click();
    assert.equal(await schedule.inputValue(), "2028-02-29T17:43");
    await openPicker.click();
    await calendar.getByText("Tomorrow").click();
    await page.keyboard.press("Escape");
    assert.equal(await schedule.inputValue(), "2028-02-29T17:43");
    await openPicker.click();
    await calendar.getByText("Clear").click();
    assert.equal(await schedule.inputValue(), "");
    const picker = form.locator("input[type=file]");
    for (const name of ["first.png", "second.png"])
      await picker.setInputFiles({
        name,
        mimeType: "image/png",
        buffer: Buffer.from("fixture"),
      });
    assert.equal(await form.locator(".mediaQueue button").count(), 2);
    for (const name of ["first.png", "second.png"])
      await form.getByRole("button", { name: "Remove " + name }).click();
    assert.ok(
      await form
        .locator(".creativeFields")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await page.setViewportSize(original);
    await form.getByLabel("Name", { exact: true }).fill("New reel");
    await form.getByLabel("Type", { exact: true }).fill("Reel");
    await form
      .getByRole("combobox", { name: "Status", exact: true })
      .selectOption("Complete");
    await form
      .getByLabel("Work date and time (IST)", { exact: true })
      .fill(day + "-12");
    await form.getByText("More details", { exact: true }).click();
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
    await form
      .getByLabel("Post URL 3")
      .fill("https://example.org/Facebook/new");
    await form.getByText("Save", { exact: true }).click();
    await form.getByText(/Post URL 3 is already listed/).waitFor();
    await form.getByLabel("Post URL 3").fill("https://example.org/YouTube/new");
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
    await tab("Creatives");
    await page
      .getByRole("group", { name: "Creative view" })
      .getByText("Files")
      .click();
    await page.getByText("Creatives without local files").click();
    assert.ok(await page.getByText("New reel", { exact: true }).isVisible());
    await nav("Dashboard");
    await page.getByRole("heading", { name: "Dashboard" }).waitFor();
    await page.getByText("More insights").click();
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
    await tab("Creatives");
    await page.getByText("No local preview").first().waitFor();
  },
);

test("past work defaults to done and existing overdue cards can be completed", async (t) => {
  const { save, base, db } = await require("./helper")(t);
  const client = (await save("Client", { name: "Example" })).id;
  const planned = require("../src/events").ist().slice(0, 7) + "-01T00:00";
  await save(
    "Content",
    { name: "Old banner", workflow: "Draft", type: "Poster", planned },
    client,
  );
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(8000);
  await page.route("**/api/events", async (route) => {
    const response = await route.fetch();
    const events = await response.json();
    await route.fulfill({
      response,
      json: events.map((e) =>
        e.kind === "Content" && e.id === e.source + ":plan"
          ? {
              ...e,
              label: "Planned",
              done: false,
              notify: true,
              editable: true,
            }
          : e,
      ),
    });
  });
  await page.goto(base);
  await page.getByText("+ Add creative").click();
  const form = page.locator("dialog[open] form");
  await form.getByLabel("Name", { exact: true }).fill("Finished banner");
  await form.getByLabel("Type", { exact: true }).fill("Poster");
  await form
    .getByLabel("Work date and time (IST)", { exact: true })
    .fill(planned.slice(0, 10));
  await form.getByText("Save", { exact: true }).click();
  await form.waitFor({ state: "hidden" });
  await page
    .locator("aside")
    .getByRole("button", { name: "Calendar", exact: true })
    .click();
  const card = (name) => page.locator(".event").filter({ hasText: name });
  await card("Finished banner").filter({ hasText: "Completed" }).waitFor();
  assert.doesNotMatch(
    await card("Finished banner").innerText(),
    /Overdue|Planned/,
  );
  await card("Old banner").filter({ hasText: "Planned" }).click();
  await page
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await page.getByRole("dialog").getByText("Close", { exact: true }).click();
  await card("Old banner").filter({ hasText: "Completed" }).waitFor();
  await page.reload();
  await card("Old banner").filter({ hasText: "Completed" }).waitFor();
  assert.equal(
    await page.locator(".event").filter({ hasText: "Overdue" }).count(),
    0,
  );
  assert.equal(
    db.prepare("select count(*) n from records where kind='Publication'").get()
      .n,
    0,
  );
});
test("calendar shortcuts, date-only completion and retry on a saved creative", async (t) => {
  const { base, save, db } = await require("./helper")(t);
  const client = (await save("Client", { name: "Sample" })).id;
  const day = require("../src/events").ist().slice(0, 10);
  await save("Festival", { name: "Holiday", day: "2020-01-01" }, client);
  await save(
    "Reminder",
    { name: "Read", type: "Reminder", planned: "2020-01-01T12:00" },
    client,
  );
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(18000);
  await page.goto(base);
  await page.getByText("+ Add creative").waitFor();
  assert.equal(
    await page
      .locator(".numbers button")
      .filter({ hasText: "Overdue" })
      .locator("strong")
      .innerText(),
    "0",
  );
  await page
    .locator("aside")
    .getByRole("button", { name: "Calendar", exact: true })
    .click();
  await page.getByTitle("Add work on " + day).click();
  await page.getByLabel("Add creative on " + day).click();
  const form = page.locator("dialog[open] form");
  assert.ok(await form.getByText("+ Add time", { exact: true }).isVisible());
  await form.getByLabel("Name", { exact: true }).fill("Artwork");
  await form.getByLabel("Type", { exact: true }).fill("Poster");
  await form.getByText("Save", { exact: true }).click();
  const card = page.locator(".event").filter({ hasText: "Artwork" });
  await card.waitFor();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Work filter").selectOption("Overdue");
  assert.equal(await card.count(), 0);
  await page.getByLabel("Work filter").selectOption("Completed");
  const buffer = await card.screenshot();
  await card.click();
  await page.getByText("Edit creative", { exact: true }).click();
  await form.getByLabel("Caption", { exact: true }).fill("Updated");
  await form
    .locator("input[type=file]")
    .setInputFiles({ name: "example.png", mimeType: "image/png", buffer });
  await page.route(
    "**/api/files/*?name=*",
    (route) => route.fulfill({ status: 400, json: { error: "Retry sample" } }),
    { times: 1 },
  );
  await form.getByText("Save", { exact: true }).click();
  await page.getByText("Retry", { exact: true }).click();
  await card.locator("img").waitFor();
  const records = db
    .prepare("select data from records where kind='Content'")
    .all();
  assert.equal(records.length, 1);
  const data = JSON.parse(records[0].data);
  assert.equal(data.caption, "Updated");
  assert.equal(data.completed, day);
  assert.equal(data.planned, undefined);
  assert.equal(db.prepare("select count(*) n from files").get().n, 1);
});
test("Creatives gallery, list and files share records and preserve hidden data after a caption edit", async (t) => {
  const { base, db, save, cookie, call } = await require("./helper")(t);
  const client = (await save("Client", { name: "Orchid" })).id;
  const campaign = await save(
    "Campaign",
    {
      name: "Spring",
      budget: 100,
      currency: "INR",
      start: "2025-01-01",
      end: "2025-01-31",
      status: "Complete",
      platform: "Meta Ads",
      objective: "Visits",
    },
    client,
  );
  const creative = await save(
    "Content",
    {
      name: "Orchid launch",
      type: "Poster",
      campaign: campaign.id,
      workflow: "Complete",
      completed: "2025-01-04",
      planned: "2025-01-03T15:15",
      lead: 77,
      approval: "Approved",
      caption: "Old copy",
      hashtags: "#orchid",
      description: "Original notes",
      feedback: "Checked",
      contributors: "Studio",
      platforms: "Instagram",
    },
    client,
  );
  const post = await save(
    "Publication",
    {
      content: creative.id,
      name: "Orchid launch",
      platform: "Instagram",
      outcome: "Published",
      actual: "2025-01-05",
      url: "https://example.org/orchid",
    },
    client,
  );
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--disable-background-networking"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1280, height: 820 },
  });
  page.setDefaultTimeout(12000);
  const original = await page.screenshot({
    clip: { x: 0, y: 0, width: 240, height: 200 },
  });
  const endpoint = base + "/api/files/";
  const uploaded = await fetch(endpoint + creative.id + "?name=orchid.png", {
    method: "POST",
    headers: { cookie },
    body: original,
  });
  assert.equal(uploaded.status, 200);
  const asset = await uploaded.json();
  const before = await call("records", {
    ...creative,
    op: crypto.randomUUID(),
    data: { ...creative.data, cover: asset.id },
  });
  await page.goto(base + "/#" + client + "/Content");
  const library = page.locator(".creativeLibrary");
  await library.getByText("Orchid launch").waitFor();
  assert.equal(
    await page.locator(".subnav").getByText("Media", { exact: true }).count(),
    0,
  );
  await page.screenshot({ path: "test-results/creatives-gallery.png" });
  const chooser = page.getByRole("group", { name: "Creative view" });
  await chooser.getByText("List").click();
  await page.locator(".creativeLibrary.List").waitFor();
  await library.getByText("Actions", { exact: true }).click();
  await library.getByRole("button", { name: "Edit", exact: true }).click();
  const form = page.locator("dialog[open] form");
  assert.equal(await form.getByLabel("Feedback").isVisible(), false);
  await form.getByLabel("Caption").fill("New copy");
  await form.getByText("Save", { exact: true }).click();
  await form.waitFor({ state: "hidden" });
  const get = (id) => require("../src/store").get(db, id);
  assert.deepEqual(get(creative.id).data, {
    ...before.data,
    caption: "New copy",
  });
  assert.deepEqual(get(post.id).data, post.data);
  await library.getByText("Orchid launch", { exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Record details" });
  await panel.getByText("Manage publication history").click();
  await panel.getByRole("button", { name: "Archive", exact: true }).click();
  await panel.getByRole("button", { name: "Restore", exact: true }).click();
  await panel.getByRole("button", { name: "Archive", exact: true }).waitFor();
  assert.equal(get(post.id).data.url, post.data.url);
  assert.equal(get(post.id).data.archived, false);
  await panel.getByText("Close", { exact: true }).click();
  await chooser.getByText("Files").click();
  await page.getByText("orchid.png", { exact: true }).waitFor();
  assert.ok(
    Buffer.from(
      await (
        await fetch(endpoint + asset.id, { headers: { cookie } })
      ).arrayBuffer(),
    ).equals(original),
  );
  await page.reload();
  await page.getByText("orchid.png", { exact: true }).waitFor();
  await chooser.getByText("Gallery").click();
  await page.getByText("+ Add creative").click();
  await form.getByLabel("Name", { exact: true }).waitFor();
  await page.screenshot({ path: "test-results/creative-simple.png" });
  await page.setViewportSize({ width: 375, height: 740 });
  await page.screenshot({ path: "test-results/creative-simple-mobile.png" });
  assert.ok(
    await form
      .locator(".creativeFields")
      .evaluate((e) => e.scrollWidth <= e.clientWidth),
  );
});
