const { events } = require("./events");
function reconcile(db, now = Date.now()) {
  const active = new Set();
  const upsert = db.prepare(
    "insert into alerts values(?,?,?,?,?,'Pending') on conflict(id) do update set summary=excluded.summary,due=excluded.due",
  );
  for (const e of events(db, null)) {
    if (!e.notify || e.done) continue;
    const time = Date.parse(
      (e.time.length === 10 ? e.time + "T09:00" : e.time) + "+05:30",
    );
    const rules = [
      [
        e.label,
        e.snoozeUntil
          ? Date.parse(e.snoozeUntil + "+05:30")
          : time - e.lead * 60000,
      ],
    ];
    if (e.label === "Payment due")
      rules.push(["Payment overdue", time + 15 * 3600000]);
    if (e.editable && e.kind !== "Reminder")
      rules.push(["Overdue", time + 60000]);
    if (e.approval === "Pending")
      rules.push(["Approval pending", time - e.lead * 60000]);
    for (const [title, due] of rules) {
      const key = e.id + ":" + title + ":" + (e.snoozeUntil || e.time);
      active.add(key);
      upsert.run(key, e.source, e.client, title + " · " + e.title, due);
    }
  }
  for (const a of db.prepare("select id from alerts").all())
    if (!active.has(a.id))
      db.prepare("delete from alerts where id=?").run(a.id);
  db.prepare(
    "update alerts set state='Unread' where state='Pending' and due<=?",
  ).run(now);
  // Keep the latest due phase of each event. A dismissal must not revive earlier alerts.
  const groups = new Map();
  for (const a of db.prepare("select * from alerts order by due,id").all()) {
    const key = a.id.split(":").slice(0, 2).join(":");
    const previous = groups.get(key);
    if (!previous || a.due <= now) groups.set(key, a);
  }
  return [...groups.values()]
    .filter((a) => a.state !== "Dismissed")
    .sort((a, b) => b.due - a.due);
}
module.exports = { reconcile };
