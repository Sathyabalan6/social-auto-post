const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  snapshot = require("../scripts/snapshot"),
  { fail } = require("./store");
module.exports = function backups(app, root) {
  const folder = path.join(root, "backups");
  let running = false;
  function status() {
    const latest = fs.existsSync(folder)
      ? fs
          .readdirSync(folder, { withFileTypes: true })
          .filter(
            (d) =>
              d.isDirectory() &&
              /^snapshot-\d{13}-[a-f0-9-]+$/.test(d.name) &&
              fs.existsSync(path.join(folder, d.name, "snapshot.json")),
          )
          .map((d) => d.name)
          .sort()
          .at(-1)
      : null;
    return {
      folder,
      latest,
      stamp: latest ? Number(latest.split("-")[1]) : null,
      running,
      version: require("../package.json").version,
    };
  }
  app.get("/api/backups", (_, res) => res.json(status()));
  app.post("/api/backups", async (req, res) => {
    if (running) fail("A backup operation is already running.", 409);
    const { action } = req.body || {};
    if (!["create", "rehearse"].includes(action))
      fail("Choose backup or rehearsal.");
    const test = action === "rehearse",
      latest = status().latest;
    if (test && !latest) fail("Create a verified backup first.");
    running = true;
    try {
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      const destination = path.join(
        folder,
        (test ? "rehearsal-" : "snapshot-") +
          Date.now() +
          "-" +
          crypto.randomUUID(),
      );
      const files = await snapshot(
        test ? path.join(folder, latest) : root,
        destination,
        test,
      );
      running = false;
      res.json({ ...status(), destination, files });
    } catch (e) {
      fail(
        e.code === "ENOSPC"
          ? "Insufficient disk space for this copy."
          : "Copy or verification failed. The live workspace was not replaced.",
        500,
      );
    } finally {
      running = false;
    }
  });
};
