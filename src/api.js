const { open, transaction, save, fail, home } = require("./store"),
  crypto = require("node:crypto");
module.exports = function (app, root = home, calendar) {
  const db = open(root);
  app.locals.db = db;
  const session = crypto.randomUUID();
  // Keep the original cache key for existing offline edits. Fresh workspaces need no password.
  db.prepare("insert or ignore into owner values(1,?,?)").run(
    crypto.randomUUID(),
    crypto.randomBytes(64),
  );
  app.get("/api/access", (req, res) => {
    if (req.get("X-SocialPulse") !== "workspace") return res.sendStatus(403);
    res.cookie("pulse", session, {
      httpOnly: true,
      sameSite: "strict",
      path: "/api",
    });
    const { salt, hash } = db.prepare("select * from owner").get();
    res.json({
      workspace: salt,
      secret: crypto
        .createHmac("sha256", hash)
        .update("socialpulse local records v1")
        .digest("base64"),
    });
  });
  app.use("/api", (req, res, next) => {
    if (!req.headers.cookie?.split("; ").includes("pulse=" + session))
      return res.sendStatus(401);
    next();
  });
  // Two 2 MiB logos expand to about 5.34 MiB when base64 encoded.
  const json = require("express").json;
  app.post(["/api/records", "/api/import"], json({ limit: "7mb" }));
  app.use("/api", json({ limit: "1mb" }));
  require("./calendar")(app, db, calendar?.config, calendar?.request);
  app.get("/api/events", (req, res) =>
    res.json(require("./events").events(db, req.query.client || null)),
  );
  app.get("/api/records", (req, res) =>
    res.json(
      db
        .prepare("select * from records where ? is null or client=? or id=?")
        .all(...Array(3).fill(req.query.client || null))
        .map((r) => ({ ...r, data: JSON.parse(r.data) })),
    ),
  );
  app.post("/api/records", (req, res) =>
    res.json(
      transaction(db, () => {
        const saved = save(db, req.body);
        app.locals.calendarChange();
        return saved;
      }),
    ),
  );
  app.post("/api/import", (req, res) => {
    const { items, commit } = req.body;
    if (!Array.isArray(items) || items.length > 500 || !items.length)
      fail("Provide 1–500 records");
    const errors = [];
    db.exec("BEGIN IMMEDIATE");
    try {
      items.forEach((r, i) => {
        try {
          if (
            r.version !== 0 ||
            db.prepare("select id from records where id=?").get(r.id)
          )
            fail("Existing record");
          save(db, r);
        } catch (e) {
          errors.push({
            row: i + 1,
            message: e.public
              ? e.message
              : e.issues?.[0]?.message || "Invalid record",
          });
        }
      });
      const applied = commit === true && !errors.length;
      if (applied) app.locals.calendarChange();
      db.exec(applied ? "COMMIT" : "ROLLBACK");
      res.json({ applied, errors });
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  });
  app.get("/api/report", (req, res) => {
    const { report, all } = require("./report");
    const { from = "0000", to = "9999", client, type } = req.query;
    const records = all(db).filter(
      (r) => !client || client === r.client || client === r.id,
    );
    res.json(report(records, from, to, type));
  });
  const tick = () => transaction(db, () => require("./alerts").reconcile(db));
  app.locals.tick = tick;
  app.get("/api/alerts", (_, res) => res.json(tick()));
  app.post("/api/alerts", (req, res) => {
    if (!["Read", "Dismissed"].includes(req.body.state))
      fail("Invalid alert state");
    db.prepare("update alerts set state=? where id=?").run(
      req.body.state,
      req.body.id,
    );
    res.json({});
  });
  require("./backups")(app, root);
  require("./assets")(app, db, root);
  app.use("/api", (e, req, res, next) => {
    if (!e.status && e.name !== "ZodError") console.error(e.code || e.name);
    res.status(e.status || (e.name === "ZodError" ? 400 : 500)).json({
      error:
        e.status === 413
          ? "File or batch too large. Split the records into smaller imports."
          : e.public
            ? e.message
            : e.issues?.[0]?.message || "Could not process request",
    });
  });
};
