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
  await page.getByText("@acorn").waitFor();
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
