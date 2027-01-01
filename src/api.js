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
  app.get("/api/work-history/:id", (req, res) => {
    const row = require("./store").get(db, req.params.id);
    if (!row || !["Content", "Task"].includes(row.kind))
      fail("Unknown work", 404);
    res.json(
      db
        .prepare(
          "select version,stamp,data from changes where record=? order by version desc",
        )
        .all(row.id)
        .map((v) => ({ ...v, data: JSON.parse(v.data) })),
    );
  });
  app.get("/api/records", (req, res) =>
    res.json(
      db
        .prepare(
          "select r.*, c.updated from records r left join (select record,max(stamp) as updated from changes group by record) c on c.record=r.id where ? is null or client=? or id=?",
        )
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
  app.post("/api/team-work", (req, res) => {
    const { items, assignee, complete } = req.body || {};
    if (
      !Array.isArray(items) ||
      items.length < 1 ||
      items.length > 100 ||
      (complete !== true && !assignee) ||
      (complete === true && assignee)
    )
      fail("Choose work and one action");
    transaction(db, () => {
      const { get } = require("./store");
      const records = require("./report").all(db);
      const stage = records.find(
        (r) =>
          r.kind === "Workflow" &&
          !r.data.archived &&
          r.data.category === "Complete",
      );
      const now = require("./events").ist().slice(0, 16);
      for (const item of items) {
        if (typeof item?.id !== "string") fail("Invalid work");
        const row = get(db, item.id);
        if (
          !row ||
          !["Content", "Task"].includes(row.kind) ||
          !row.client ||
          get(db, row.client)?.data.archived ||
          row.version !== item.version ||
          row.data.archived ||
          row.data.completed ||
          ["Cancelled", "Complete"].includes(
            row.data.workflow && get(db, row.data.workflow)?.data.category,
          ) ||
          records.some(
            (x) =>
              x.kind === "Publication" &&
              !x.data.archived &&
              x.data.content === row.id &&
              x.data.outcome === "Published",
          )
        )
          fail("Work changed or closed. Refresh Team.", 409);
        const data = { ...row.data };
        if (complete === true) {
          if (row.kind === "Content") {
            if (!stage) fail("Choose a completion stage first");
            data.workflow = stage.id;
            data.completed = now.slice(0, 10);
          } else {
            if (data.checklist?.some((x) => !x.done))
              fail("Finish checklist items first");
            data.completed = now;
          }
        } else data.assignee = assignee;
        save(db, { ...row, data, op: crypto.randomUUID() });
      }
    });
    app.locals.calendarChange();
    res.json({ ok: true });
  });
  app.post("/api/reschedule", (req, res) => {
    const { items, day } = req.body || {};
    if (
      !Array.isArray(items) ||
      !items.length ||
      items.length > 100 ||
      !require("zod").z.iso.date().safeParse(day).success
    )
      fail("Select a valid day and 1–100 items.");
    transaction(db, () => {
      const movable = new Set(
        require("./events")
          .events(db, null)
          .filter((e) => e.editable && !e.done)
          .map((e) => e.source),
      );
      for (const item of items) {
        if (!movable.delete(item?.id))
          fail(
            "An item is closed, repeated or unavailable. Refresh the calendar.",
            409,
          );
        const row = require("./store").get(db, item.id);
        if (row.version !== item.version)
          fail("A selected item changed. Refresh the calendar.", 409);
        save(db, {
          ...row,
          op: crypto.randomUUID(),
          data: {
            ...row.data,
            planned: day + row.data.planned.slice(10),
            ...(row.kind === "Reminder" ? { snoozeUntil: undefined } : {}),
          },
        });
      }
      app.locals.calendarChange();
    });
    res.json({ count: items.length });
  });
  app.post("/api/import", (req, res) => {
    const { items, commit } = req.body;
    if (!Array.isArray(items) || items.length > 500 || !items.length)
      fail("Provide 1–500 records");
    const errors = [],
      failedCreatives = new Set();
    db.exec("BEGIN IMMEDIATE");
    try {
      items.forEach((r, i) => {
        if (r?.kind === "Publication" && failedCreatives.has(r.data?.content))
          return;
        try {
          if (
            r.version !== 0 ||
            db.prepare("select id from records where id=?").get(r.id)
          )
            fail("Existing record");
          save(db, r);
        } catch (e) {
          if (r?.kind === "Content" && r.id) failedCreatives.add(r.id);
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
      (r) =>
        !client ||
        r.kind === "Workflow" ||
        client === r.client ||
        client === r.id,
    );
    res.json(report(records, from, to, type));
  });
  const tick = () => transaction(db, () => require("./alerts").reconcile(db));
  app.locals.tick = tick;
  app.get("/api/alerts", (_, res) => res.json(tick()));
  app.post("/api/alerts", (req, res) => {
    if (!["Read", "Dismissed"].includes(req.body.state))
      fail("Invalid alert state");
    db.prepare("update alerts set state=? where id=? and state!='Pending'").run(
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
