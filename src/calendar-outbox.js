// Transport is supplied only by explicit calendar configuration or tests.
const crypto = require("node:crypto");
function enqueue(db, calendar, kinds) {
  const keys = new Set();
  for (const e of require("./events").events(db, null)) {
    if (!e.notify || !kinds.includes(e.kind) || e.done) continue;
    const key = crypto
      .createHash("sha256")
      .update(JSON.stringify([calendar, e.id]))
      .digest("hex");
    keys.add(key);
    const body = JSON.stringify({
      summary: "SocialPulse · " + e.kind,
      time: e.time,
      zone: "Asia/Kolkata",
      minutes: e.lead,
    });
    db.prepare(
      `insert into outbox values(?,?,?,0,0,'pending') on conflict(id) do update set body=excluded.body,state='pending',retry=0,attempts=0 where body is not excluded.body`,
    ).run(key, calendar, body);
  }
  for (const row of db
    .prepare("select id from outbox where calendar=? and body is not null")
    .all(calendar))
    if (!keys.has(row.id))
      db.prepare(
        "update outbox set body=null,state='pending',retry=0,attempts=0 where id=?",
      ).run(row.id);
}
async function flush(db, adapter, now = Date.now(), selected) {
  for (const row of db
    .prepare("select * from outbox where state!='sent' and retry<=?")
    .all(now)) {
    if (selected && row.calendar !== selected) continue;
    try {
      if (row.body)
        await adapter.put(row.calendar, row.id, JSON.parse(row.body));
      else await adapter.remove(row.calendar, row.id);
      db.prepare("update outbox set state='sent' where id=? and body is ?").run(
        row.id,
        row.body,
      );
    } catch {
      db.prepare(
        "update outbox set state='error',attempts=attempts+1,retry=? where id=? and body is ?",
      ).run(
        now + Math.min(3600000, 1000 * 2 ** row.attempts),
        row.id,
        row.body,
      );
    }
  }
}
module.exports = { enqueue, flush };
