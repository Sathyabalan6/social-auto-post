const test = require("node:test");
const assert = require("node:assert/strict");
test("client social profiles preserve existing links and additional accounts", async (t) => {
  const { base, save } = await require("./helper")(t);
  const original = "https://www.instagram.com/acorn/";
  const logo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL9sAAAAASUVORK5CYII=";
  const client = await save("Client", {
    name: "Acorn",
    handles: original,
    logo,
  });
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.setDefaultTimeout(8000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(base + "/#" + client.id + "/ClientSettings");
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
  for (const width of [1200, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await click("Branding");
    const editor = page.locator(".clientEditor");
    assert.ok(
      await editor.evaluate((el) => {
        const body = el.querySelector(".clientFields");
        const heading = el.querySelector("h3").getBoundingClientRect();
        return (
          body.scrollWidth <= body.clientWidth &&
          heading.top >= body.getBoundingClientRect().top - 1 &&
          heading.bottom < body.getBoundingClientRect().bottom &&
          el.querySelector(".primary").getBoundingClientRect().bottom <=
            innerHeight
        );
      }),
    );
  }
  const wide = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 80;
    return canvas.toDataURL();
  });
  await page.getByLabel(/Landscape logo/).setInputFiles({
    name: "wide.png",
    mimeType: "image/png",
    buffer: Buffer.from(wide.split(",")[1], "base64"),
  });
  await page.locator("dialog .brandPreview").nth(1).waitFor();
  await click("Save");
  await page.getByText("@second").waitFor();
  await page.reload();
  for (const [label, url] of [
    ["Standard logo", logo],
    ["Landscape logo", wide],
  ]) {
    assert.equal(await page.getByAltText(label).getAttribute("src"), url);
  }
  for (const width of [1200, 390]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page.locator(".profileList").evaluate((list) => {
        const nodes = [...list.children].map((c) => c.getBoundingClientRect());
        return (
          list.scrollWidth <= list.clientWidth &&
          nodes.every(
            (r, i) =>
              r.left === nodes[0].left && (!i || r.top >= nodes[i - 1].bottom),
          )
        );
      }),
    );
  }
  await page.locator('a[href="' + original + '"]').waitFor();
  await page.locator('a[href="https://facebook.com/acorn"]').waitFor();
  await page.getByText("@acorn", { exact: true }).waitFor();
  await page.getByText("@second").waitFor();
});

test("two 2 MB logos fit together and one extra byte is rejected", async (t) => {
  const { call, save } = await require("./helper")(t);
  const image = (n) =>
    "data:image/png;base64," + Buffer.alloc(n, 1).toString("base64");
  const size = 2 * 1024 * 1024;
  const logo = image(size);
  const row = await save("Client", {
    name: "Boundary",
    logo,
    landscapeLogo: logo,
  });
  const stored = (await call("records")).find((r) => r.id === row.id);
  for (const k of ["logo", "landscapeLogo"]) {
    assert.ok(stored.data[k] === logo);
    await call(
      "records",
      {
        ...row,
        op: crypto.randomUUID(),
        data: { name: "Too big", [k]: image(size + 1) },
      },
      400,
    );
  }
});
test("1.40 MB logo with generic MIME survives save, download and independent removal", async (t) => {
  const { base, save } = await require("./helper")(t);
  const client = await save("Client", {
    name: "Acorn Studio",
    industry: "Design",
    phone: "9876543210",
    email: "studio@example.org",
    colors: "#4755da, #ffcc33",
    handles:
      "https://www.instagram.com/acorn.studio/\nhttps://www.youtube.com/@acornstudio\nhttps://www.facebook.com/people/Acorn-Studio/123/",
  });
  await save(
    "Billing",
    { name: "Design", currency: "INR", due: "2032-01-01", amount: 350000 },
    client.id,
  );
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1450, height: 960 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(18000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(base + "/#" + client.id + "/ClientSettings");
  await click("Edit branding");
  const src = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const c = canvas.getContext("2d");
    c.fillStyle = "#4755da";
    c.fillRect(0, 0, 600, 400);
    c.fillStyle = "#fff";
    c.font = "bold 110px sans-serif";
    c.fillText("Acorn", 132, 230);
    return canvas.toDataURL();
  });
  const buffer = Buffer.alloc(Math.round(1.4 * 1024 * 1024));
  Buffer.from(src.split(",")[1], "base64").copy(buffer);
  const input = page.getByLabel("Standard logo", { exact: true });
  await input.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await page.getByText(/not a supported logo/).waitFor();
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator(".logoBox").first().click(),
  ]);
  await picker.setFiles({
    name: "studio.png",
    mimeType: "application/octet-stream",
    buffer,
  });
  await page.locator("dialog .brandPreview").waitFor();
  await page
    .getByLabel("Landscape logo", { exact: true })
    .setInputFiles({ name: "wide.png", mimeType: "image/png", buffer });
  await page.locator("dialog .brandPreview").nth(1).waitFor();
  await click("Save");
  await page.getByAltText("Standard logo").waitFor();
  await page.reload();
  await page.getByAltText("Standard logo").waitFor();
  assert.ok(
    await page
      .getByAltText("Standard logo")
      .evaluate((img) => img.naturalWidth === 600),
  );
  assert.equal(
    await page
      .getByRole("link", { name: "WhatsApp 9876543210" })
      .getAttribute("href"),
    "https://wa.me/919876543210",
  );
  await click("Copy #4755DA");
  await page.getByText("Copied #4755DA").waitFor();
  await click("Overview");
  await page.locator(".accountSummary").getByText("₹3,500").first().waitFor();
  await page.getByLabel("More client pages").selectOption("ClientSettings");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download standard logo" }).click(),
  ]);
  assert.ok(
    require("node:fs")
      .readFileSync(await download.path())
      .equals(buffer),
  );
  await page.setViewportSize({ width: 375, height: 800 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Edit branding");
  await click("Remove standard logo");
  await click("Save");
  await page.getByAltText("Standard logo").waitFor({ state: "detached" });
  await page.reload();
  await page.getByAltText("Landscape logo").waitFor();
  assert.equal(await page.getByAltText("Standard logo").count(), 0);
});
