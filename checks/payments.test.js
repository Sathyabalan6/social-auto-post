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

test(
  "payment proof, history layout and recovery without duplicate payments",
  { timeout: 150000 },
  async (t) => {
    const { base, save, call } = await require("./helper")(t);
    const client = (await save("Client", { name: "Studio" })).id;
    const browser = await require("playwright").chromium.launch({
      channel: "chrome",
    });
    t.after(() => browser.close());
    const page = await browser.newPage();
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const field = (name) => page.locator("dialog [name=" + name + "]");
    await page.goto(base + "/#" + client + "/Billing");
    const pdf = await require("pdf-lib").PDFDocument.create();
    pdf.addPage();
    const pdfFile = {
      name: "receipt.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    };
    const image = {
      name: "transfer.png",
      mimeType: "image/png",
      buffer: await page.screenshot(),
    };
    async function record(name, file) {
      await click("+ Record payment");
      await field("method").selectOption("UPI");
      await field("amount").fill("20000");
      await field("name").fill(name);
      await field("proof").setInputFiles(file);
      await click("Save payment");
    }
    await record(
      "Payment for two projects with an extended description and a long reference number " +
        "a".repeat(87),
      pdfFile,
    );
    await page.getByText("Download · receipt.pdf").waitFor();
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      click("+ Add proof"),
    ]);
    await picker.setFiles(image);
    await page.getByText("Download · transfer.png").waitFor();
    await page.reload();
    await page.getByAltText("View payment proof").waitFor();
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page.locator(".receipt").evaluate((el) => {
          const lines = (node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getClientRects().length;
          };
          return (
            el.scrollWidth <= el.clientWidth &&
            lines(el.children[1].querySelector("strong")) === 1 &&
            lines(el.children[1].querySelector("button")) === 1
          );
        }),
      );
    }
    const files = await call("files");
    assert.equal(files.length, 2);
    for (const file of files) {
      assert.equal(file.paymentProof, 1);
      const res = await page.request.get(
        base + "/api/files/" + file.id + "?download=1",
      );
      assert.ok(
        (await res.body()).equals(
          file.name === image.name ? image.buffer : pdfFile.buffer,
        ),
      );
    }
    assert.ok(!(await call("events")).some((e) => e.label === "Uploaded"));
    await page.goto(base + "/#" + client + "/Media");
    await page.getByText("No matching media files.").waitFor();
    await page.goto(base + "/#" + client + "/Billing");
    page.once("dialog", (dialog) => dialog.accept());
    await page
      .locator(".proofFile")
      .filter({ hasText: "receipt.pdf" })
      .getByRole("button", { name: "Remove proof" })
      .click();
    await click("Restore receipt.pdf");
    await page.getByText("Download · receipt.pdf").waitFor();
    let warned = false;
    page.once("dialog", async (dialog) => {
      warned = dialog.message().includes("Record another");
      await dialog.accept();
    });
    await record("Attachment rejected", {
      ...pdfFile,
      buffer: Buffer.from("invalid"),
    });
    await page.getByText(/Payment saved.*Add proof/).waitFor();
    assert.ok(warned);
    assert.equal(
      (await call("records")).filter((r) => r.kind === "Payment").length,
      2,
    );
    assert.equal((await call("files")).length, 2);
  },
);
