const crypto = require("node:crypto"),
  { enqueue, flush } = require("./calendar-outbox"),
  { fail, transaction } = require("./store");
const redirect_uri = "http://127.0.0.1:3210/calendar-return";
const tokenURL = "https://oauth2.googleapis.com/token";
const kinds = [
  "Task",
  "Content",
  "Festival",
  "Reminder",
  "Billing",
  "Contract",
  "Target",
];
function register(app, db, config = process.env, request = fetch) {
  const {
    GOOGLE_CLIENT_ID: client_id,
    GOOGLE_CLIENT_SECRET: client_secret,
    CALENDAR_KEY: key,
  } = config;
  const enabled = !!(client_id && client_secret && /^[0-9a-f]{64}$/i.test(key));
  let pending,
    running = false,
    lastError = false;
  const read = () => db.prepare("select * from calendar where id=1").get();
  function seal(token) {
    const iv = crypto.randomBytes(12),
      cipher = crypto.createCipheriv(
        "aes-256-gcm",
        Buffer.from(key, "hex"),
        iv,
      );
    return Buffer.concat([
      iv,
      cipher.update(token),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
  }
  function unseal(bytes) {
    const cipher = crypto.createDecipheriv(
      "aes-256-gcm",
      Buffer.from(key, "hex"),
      bytes.slice(0, 12),
    );
    cipher.setAuthTag(bytes.slice(-16));
    return Buffer.concat([
      cipher.update(bytes.slice(12, -16)),
      cipher.final(),
    ]).toString();
  }
  async function token(fields) {
    const r = await request(tokenURL, {
      method: "POST",
      body: new URLSearchParams({ client_id, client_secret, ...fields }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) fail("Calendar authorization failed", 502);
    return r.json();
  }
  app.get("/api/calendar", (_, res) => {
    const row = read();
    res.json({
      enabled,
      kinds,
      selected: row ? JSON.parse(row.kinds) : [],
      calendar: row?.name,
      connected: !!row?.secret,
      paused: !enabled || !row?.secret,
      lastError,
      queue: db
        .prepare(
          "select state,count(*) n from outbox where calendar=? group by state",
        )
        .all(row?.name || ""),
    });
  });
  app.post("/api/calendar/connect", (req, res) => {
    if (!enabled || read()?.secret) fail("Check settings or disconnect first");
    const { calendar, selected } = req.body;
    if (
      typeof calendar !== "string" ||
      !calendar.trim() ||
      calendar.length > 300 ||
      !Array.isArray(selected) ||
      !selected.length ||
      selected.some((k) => !kinds.includes(k))
    )
      fail("Select calendar ID and event types");
    const verifier = crypto.randomBytes(48).toString("base64url"),
      state = crypto.randomUUID();
    pending = {
      verifier,
      state,
      calendar,
      selected,
      expires: Date.now() + 300000,
    };
    res.json({
      url:
        "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id,
          redirect_uri,
          response_type: "code",
          scope: "https://www.googleapis.com/auth/calendar.events.owned",
          access_type: "offline",
          prompt: "consent",
          state,
          code_challenge_method: "S256",
          code_challenge: crypto
            .createHash("sha256")
            .update(verifier)
            .digest("base64url"),
        }),
    });
  });
  app.post("/api/calendar/finish", async (req, res) => {
    const p = pending;
    if (
      !p ||
      p.state !== req.body.state ||
      p.expires < Date.now() ||
      !req.body.code
    )
      fail("Authorization expired");
    pending = null;
    const result = await token({
      grant_type: "authorization_code",
      code: req.body.code,
      redirect_uri,
      code_verifier: p.verifier,
    });
    if (!result.refresh_token) fail("Calendar consent required");
    transaction(db, () => {
      db.prepare("insert or replace into calendar values(1,?,?,?)").run(
        p.calendar,
        JSON.stringify(p.selected),
        seal(result.refresh_token),
      );
      enqueue(db, p.calendar, p.selected);
    });
    res.json({});
  });
  app.post("/api/calendar/disconnect", (_, res) => {
    pending = null;
    db.exec("update calendar set secret=null");
    res.json({});
  });
  app.post("/api/calendar/retry", (_, res) => {
    db.exec("update outbox set retry=0 where state='error'");
    res.json({});
  });
  async function sync() {
    const row = read();
    if (!enabled || !row?.secret || running) return;
    running = true;
    try {
      transaction(db, () => enqueue(db, row.name, JSON.parse(row.kinds)));
      if (
        !db
          .prepare(
            "select 1 from outbox where state!='sent' and retry<=? and calendar=?",
          )
          .get(Date.now(), row.name)
      )
        return;
      const result = await token({
        grant_type: "refresh_token",
        refresh_token: unseal(row.secret),
      });
      if (!result.access_token) throw Error();
      const send = async (method, id, body) => {
        if (!Buffer.from(read()?.secret || []).equals(row.secret))
          throw Error();
        const base =
          "https://www.googleapis.com/calendar/v3/calendars/" +
          encodeURIComponent(row.name) +
          "/events";
        const r = await request(base + (method === "POST" ? "" : "/" + id), {
          method,
          headers: {
            Authorization: "Bearer " + result.access_token,
            "Content-Type": "application/json",
          },
          body: body && JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        });
        return r.status;
      };
      await flush(
        db,
        {
          async put(calendar, id, e) {
            const date = e.time.length === 10;
            const stamp = Date.parse(
              (date ? e.time + "T00:00" : e.time) + "+05:30",
            );
            const when = (offset) =>
              date
                ? {
                    date: new Date(Date.parse(e.time) + offset * 86400000)
                      .toISOString()
                      .slice(0, 10),
                  }
                : {
                    dateTime: new Date(stamp + offset * 1800000).toISOString(),
                    timeZone: e.zone,
                  };
            const body = {
              summary: e.summary,
              start: when(0),
              end: when(1),
              reminders: {
                useDefault: false,
                overrides: [
                  { method: "popup", minutes: Math.min(e.minutes, 40320) },
                ],
              },
            };
            let status = await send("PUT", id, body);
            if (status === 404)
              status = await send("POST", id, { ...body, id });
            if (status < 200 || status >= 300) throw Error();
          },
          async remove(calendar, id) {
            if (![200, 204, 404, 410].includes(await send("DELETE", id)))
              throw Error();
          },
        },
        Date.now(),
        row.name,
      );
      lastError = false;
    } catch {
      lastError = true;
    } finally {
      running = false;
    }
  }
  app.locals.calendarSync = sync;
  app.locals.calendarChange = () => {
    const row = read();
    if (enabled && row?.secret) enqueue(db, row.name, JSON.parse(row.kinds));
  };
}
module.exports = register;
