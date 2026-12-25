const { open, transaction, save, fail, home } = require("./store"),
  crypto = require("node:crypto");
module.exports = function (app, root = home, calendar) {
  const db = open(root);
  app.locals.db = db;
  let session,
    expires,
    attempts = [];
  app.use("/api", require("express").json({ limit: "1mb" }));
  app.post("/api/login", (req, res) => {
    attempts = attempts.filter((t) => Date.now() - t < 60000);
    if (attempts.length >= 8) fail("Try again in a minute", 429);
    attempts.push(Date.now());
    const owner = db.prepare("select * from owner").get();
    if (!owner) fail("Run npm run setup first");
    if (
      typeof req.body?.password !== "string" ||
      !crypto.timingSafeEqual(
        owner.hash,
        crypto.scryptSync(req.body.password, owner.salt, 64),
      )
    )
      fail("Incorrect password", 401);
    attempts = [];
    session = crypto.randomUUID();
    expires = Date.now() + 43200000;
    res
      .cookie("pulse", session, {
        httpOnly: true,
        sameSite: "strict",
        path: "/api",
      })
      .json({});
  });
  app.use("/api", (req, res, next) => {
    if (
      !session ||
      Date.now() > expires ||
      !req.headers.cookie?.split("; ").includes("pulse=" + session)
    )
      return res.sendStatus(401);
    next();
  });
  require("./calendar")(app, db, calendar?.config, calendar?.request);
  app.get("/api/access", (_, res) => {
    const { salt, hash } = db.prepare("select * from owner").get();
    res.json({
      expires,
      workspace: salt,
      secret: crypto
        .createHmac("sha256", hash)
        .update("socialpulse local records v1")
        .digest("base64"),
    });
  });
  app.post("/api/logout", (_, res) => {
    session = null;
    res.clearCookie("pulse", { path: "/api" }).json({});
  });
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
  require("./assets")(app, db, root);
  app.use("/api", (e, req, res, next) => {
    if (!e.status && e.name !== "ZodError") console.error(e.code || e.name);
    res.status(e.status || (e.name === "ZodError" ? 400 : 500)).json({
      error: e.public
        ? e.message
        : e.issues?.[0]?.message || "Could not process request",
    });
  });
};
