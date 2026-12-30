const ist = (stamp = Date.now()) =>
  new Date(new Date(stamp).getTime() + 19800000).toISOString().slice(0, 16);
function events(db, scope) {
  const list = [],
    records = db
      .prepare(
        "select * from records where (client is not null or kind='Task') and (? is null or client=?)",
      )
      .all(scope, scope)
      .map((r) => ({ ...r, data: JSON.parse(r.data) }));
  const workflows = new Map(
    db
      .prepare("select id,data from records where kind='Workflow'")
      .all()
      .map((w) => [w.id, JSON.parse(w.data)]),
  );
  const archivedClients = new Set(
    db
      .prepare(
        "select id from records where kind='Client' and json_extract(data,'$.archived')=1",
      )
      .all()
      .map((c) => c.id),
  );
  const summary = require("./report").report(records, "0000", "9999");
  const published = new Set(
    records
      .filter(
        (r) =>
          r.kind === "Publication" &&
          !r.data.archived &&
          r.data.outcome === "Published",
      )
      .map((r) => r.data.content),
  );
  for (const r of records) {
    const d = r.data;
    if (d.archived || archivedClients.has(r.client)) continue;
    const workflow = workflows.get(d.workflow);
    const complete = r.kind === "Content" && workflow?.category === "Complete";
    const cancelled =
      r.kind === "Content" && workflow?.category === "Cancelled";
    const closed =
      complete || cancelled || !!d.completed || published.has(r.id);
    const status =
      workflow?.name ||
      d.workflow ||
      d.outcome ||
      (d.completed ? "Completed" : "Open");
    function emit(label, time, key = label, extra = {}) {
      if (time)
        list.push({
          id: r.id + ":" + key,
          source: r.id,
          client: r.client,
          type: d.type || r.kind,
          kind: r.kind,
          lead: d.lead ?? 30,
          approval: d.approval,
          status,
          label,
          time,
          title: d.name,
          ...extra,
        });
    }
    emit("Created", ist(r.created));
    emit(
      cancelled
        ? "Cancelled"
        : complete
          ? "Completed"
          : r.kind === "Reminder"
            ? "Reminder"
            : "Planned",
      complete ? d.completed || d.planned : d.planned,
      "plan",
      {
        snoozeUntil: d.snoozeUntil,
        editable: !closed,
        notify: !closed,
        done: closed,
      },
    );
    if (r.kind === "Task") {
      let prior = false;
      for (const change of db
        .prepare(
          "select data,stamp,version from changes where record=? order by version",
        )
        .all(r.id)) {
        const { completed } = JSON.parse(change.data);
        if (prior !== !!completed)
          emit(
            completed ? "Completed" : "Reopened",
            completed || ist(change.stamp),
            "history" + change.version,
            {
              historyOnly: true,
              status: completed ? "Completed" : "Open",
              done: !!completed,
            },
          );
        prior = !!completed;
      }
    }
    if (r.kind !== "Content")
      emit("Completed", d.completed, "completed", {
        calendarOnly: r.kind === "Task",
      });
    emit(d.outcome, d.actual, "actual");
    if (r.kind === "Note") emit("Note", d.day);
    else if (r.kind === "Festival")
      emit("Festival", d.day, "day", { notify: true });
    else if (r.kind === "Payment") emit("Payment", d.day);
    emit("Start", d.start);
    emit("End", d.end, "end", {
      notify: r.kind === "Contract" && d.end !== d.renewal,
    });
    emit("Renewal", d.renewal, "renewal", { notify: true });
    if (d.due)
      emit("Payment due", d.due, "due", {
        notify: true,
        done: !summary.bills.find((b) => b.id === r.id)?.balance,
      });
    if (
      r.kind === "Target" &&
      summary.targets.find((t) => t.id === r.id)?.count < d.quantity
    ) {
      const last = new Date(
        Date.UTC(+d.month.slice(0, 4), +d.month.slice(5), 0),
      )
        .toISOString()
        .slice(0, 10);
      emit("Below target", last, "target", {
        notify: true,
        lead: d.lead ?? 4320,
      });
    }
    if (r.kind === "Content") {
      let previous = {};
      for (const c of db
        .prepare("select * from changes where record=? order by version")
        .all(r.id)) {
        const item = JSON.parse(c.data);
        if (
          item.completed !== previous.completed &&
          (item.completed || previous.completed)
        )
          emit(
            item.completed ? "Completion recorded" : "Reopened",
            ist(c.stamp),
            "completion" + c.version,
            { historyOnly: true, detail: item.completed || previous.completed },
          );
        for (const field of ["approval", "feedback"])
          if (item[field] && item[field] !== previous[field])
            emit(
              field === "approval" ? item[field] : "Feedback",
              ist(c.stamp),
              field + c.version,
              { detail: item[field] },
            );
        previous = item;
      }
    }
    if (r.kind === "Payment") continue;
    for (const f of db
      .prepare(
        "select * from files where record=? and id not in(select file from removed)",
      )
      .all(r.id))
      emit("Uploaded", ist(f.created), f.id, {
        file: f.id,
        detail: f.name,
        mime: f.mime,
      });
  }
  return list.sort((a, b) => a.time.localeCompare(b.time));
}
module.exports = { events, ist };
