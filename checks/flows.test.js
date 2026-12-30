const test = require("node:test"),
  assert = require("node:assert/strict");
const { zipSync, strToU8 } = require("fflate");
function workbook(rows) {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const sheet = rows
    .map(
      (r, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        r
          .map(
            (value, j) =>
              '<c r="' +
              String.fromCharCode(65 + j) +
              (i + 1) +
              '" t="inlineStr"><is><t>' +
              value +
              "</t></is></c>",
          )
          .join("") +
        "</row>",
    )
    .join("");
  return Buffer.from(
    zipSync({
      "xl/workbook.xml": strToU8(
        '<workbook xmlns="' +
          ns +
          '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
      "xl/_rels/workbook.xml.rels": strToU8(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      "xl/worksheets/sheet1.xml": strToU8(
        '<worksheet xmlns="' +
          ns +
          '"><dimension ref="A1:F2"/><sheetData>' +
          sheet +
          "</sheetData></worksheet>",
      ),
    }),
  );
}
test(
  "calendar interactions, global search and spreadsheet previews",
  { timeout: 60000 },
  async (t) => {
    const { base, save, db } = await require("./helper")(t);
    const client = (await save("Client", { name: "Acorn", color: "#aa4400" }))
      .id;
    const day = require("../src/events").ist().slice(0, 7);
    const content = (
      await save(
        "Content",
        {
          name: "Summer launch",
          type: "Reel",
          planned: day + "-02T10:00",
          workflow: "Draft",
        },
        client,
      )
    ).id;
    await save(
      "Note",
      {
        name: "Review",
        type: "Meeting",
        body: "# Hello\n[ ] Check\n<script>bad()</script>",
        content,
        pinned: true,
        day: day + "-01",
      },
      client,
    );
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
      args: ["--disable-background-networking"],
    });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1280, height: 830 },
    });
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => console.log(e.message));
    await page.goto(base);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();

    await click("Calendar");
    const plan = page.locator(".event").filter({ hasText: "Planned" });
    await plan.dragTo(page.locator(".days>div").nth(3));
    await page
      .locator(".days>div")
      .nth(3)
      .getByText(/Planned/)
      .waitFor();
    assert.equal(
      require("../src/store").get(db, content).data.planned,
      day + "-04T10:00",
    );
    await plan.click();
    await click("Close");
    await page.locator(".days>div").nth(4).getByRole("button").first().click();
    await click("Add task");
    await page.getByRole("heading", { name: "New task" }).waitFor();
    await click("Cancel");
    await page.getByLabel("Calendar view").selectOption("Week");
    assert.equal(await page.locator(".days>div").count(), 7);
    await page.getByLabel("Calendar view").selectOption("Day");
    assert.equal(await page.locator(".days>div").count(), 1);
    await page.keyboard.press("Control+k");
    await page.keyboard.type("Review");
    await click("Note · Review");
    await click("Close");
    await click("Tasks");
    await click("Notes");
    await page.getByText("<script>bad()</script>").waitFor();
    const document = await require("pdf-lib").PDFDocument.create();
    document.addPage();
    const dataTransfer = await page.evaluateHandle(
      (bytes) => {
        const dt = new DataTransfer();
        dt.items.add(
          new File([new Uint8Array(bytes)], "brief.pdf", {
            type: "application/pdf",
          }),
        );
        return dt;
      },
      Array.from(await document.save()),
    );
    await page.locator(".drop").dispatchEvent("drop", { dataTransfer });
    await page.getByText("brief.pdf").waitFor();
    await click("Creatives");
    await click("Files");
    await page.locator("main select").last().selectOption("application");
    await page.getByText("brief.pdf").waitFor();
    await click("Settings");
    await click("Advanced");
    for (const ext of ["csv", "xlsx"]) {
      const table = [
        ["client", "content", "platform", "day", "provenance", "views"],
        [client, content, ext, day + "-01", "test", "0"],
      ];
      const buffer =
        ext === "xlsx"
          ? workbook(table)
          : Buffer.from(table.map((r) => r.join(",")).join("\n"));
      await page.locator("input[type=file]").setInputFiles({
        name: "performance." + ext,
        mimeType: "application/octet-stream",
        buffer,
      });
      await click("Import 1 records");
      await page.locator("pre").waitFor({ state: "hidden" });
    }
    assert.equal(
      db.prepare("select count(*) n from records where kind='Metric'").get().n,
      2,
    );
    await page.locator("input[type=file]").setInputFiles({
      name: "batch.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify([
          {
            kind: "Client",
            id: crypto.randomUUID(),
            data: { name: "Batch client" },
          },
        ]),
      ),
    });
    await click("Import 1 records");
    await page.locator("pre").waitFor({ state: "hidden" });
    const download = page.waitForEvent("download");
    await click("Export all private records (JSON)");
    const exported = JSON.parse(
      require("node:fs").readFileSync(await (await download).path(), "utf8"),
    );
    assert.ok(exported.some((r) => r.data.name === "Batch client"));
    await click("Reports");
    await page.getByText("Arrange report cards").click();
    await page.getByLabel("Active clients").uncheck();
    await page.getByRole("button", { name: "Move up" }).nth(1).click();
    await page.reload();
    await page.locator(".report").waitFor();
    assert.ok(
      !(await page.locator(".report").innerText()).includes("Active clients"),
    );
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 820 });
      if (width === 375) await click("Dark mode");
      await page.screenshot({ path: "test-results/report-" + width + ".png" });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
  },
);
