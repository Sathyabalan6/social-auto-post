function report(records, from, to, type = "") {
  const normalize = (v) => v?.trim().toLowerCase();
  const archived = new Set(
    records
      .filter((r) => r.kind === "Client" && r.data.archived)
      .map((r) => r.id),
  );
  const list = (kind) =>
    records.filter(
      (r) =>
        r.kind === kind &&
        !r.data.archived &&
        (!archived.has(r.client) || ["Payment", "Billing"].includes(kind)),
    );
  const within = (date) =>
    date && date.slice(0, 10) >= from && date.slice(0, 10) <= to;
  const content = list("Content").filter(
    (r) => !type || normalize(r.data.type) === normalize(type),
  );
  const publications = list("Publication")
    .filter(
      (r) =>
        r.data.outcome === "Published" &&
        content.some((c) => c.id === r.data.content),
    )
    .sort((a, b) => a.data.actual.localeCompare(b.data.actual));
  const first = content.map((c) => ({
    ...c,
    delivered: publications.find((p) => p.data.content === c.id)?.data.actual,
  }));
  const targets = list("Target")
    .filter((t) => !type || normalize(type) === normalize(t.data.type))
    .map((t) => {
      const count = first.filter(
        (c) =>
          c.client === t.client &&
          normalize(c.data.type) === normalize(t.data.type) &&
          c.delivered?.startsWith(t.data.month),
      ).length;
      return {
        ...t,
        count,
        percent: t.data.quantity
          ? Math.round((count * 100) / t.data.quantity)
          : null,
      };
    });
  const bills = list("Billing").map((b) => {
    const paid = list("Payment")
      .filter((p) => p.data.bill === b.id)
      .reduce((s, p) => s + p.data.amount, 0);
    return { ...b, paid, balance: b.data.amount - paid };
  });
  const delivered = first.filter((c) => within(c.delivered));
  const stages = new Map();
  for (const w of records)
    if (w.kind === "Workflow") stages.set(w.id, w.data.category);
  const category = (c) => stages.get(c.data.workflow) || c.data.workflow;
  const publishedIds = new Set(publications.map((p) => p.data.content));
  const open = content.filter(
    (c) =>
      !["Complete", "Cancelled"].includes(category(c)) &&
      !publishedIds.has(c.id),
  );
  const finished = content.filter((c) => category(c) === "Complete");
  const completed = finished.filter((c) => within(c.data.completed));
  const unpublished = finished.filter((c) => !publishedIds.has(c.id));
  const planned = open.filter((c) => within(c.data.planned));
  const active = list("Campaign").filter(
    (r) =>
      r.data.status === "Active" && r.data.start <= to && r.data.end >= from,
  );
  const totals = (items, value) =>
    items.reduce((s, r) => {
      const k = r.data.currency;
      s[k] = (s[k] || 0) + value(r);
      return s;
    }, {});
  return {
    metrics: list("Metric").filter(
      (m) => within(m.data.day) && content.some((c) => c.id === m.data.content),
    ),
    clients: list("Client"),
    renewals: list("Contract").filter((r) => within(r.data.renewal)),
    targets,
    bills,
    delivered,
    planned,
    completed,
    unpublished,
    open,
    undated: finished.filter((c) => !c.data.completed),
    active,
    budgets: totals(active, (r) => r.data.budget),
    received: totals(
      list("Payment")
        .filter((r) => within(r.data.day))
        .map((r) => ({
          ...r,
          data: {
            ...r.data,
            currency:
              r.data.currency ||
              bills.find((b) => b.id === r.data.bill)?.data.currency ||
              "INR",
          },
        })),
      (r) => r.data.amount,
    ),
    outstanding: totals(bills, (r) => r.balance),
    publications: publications.filter((p) => within(p.data.actual)),
    pending: content.filter(
      (c) => category(c) !== "Cancelled" && c.data.approval === "Pending",
    ),
  };
}
function all(db) {
  return db
    .prepare("select * from records")
    .all()
    .map((r) => ({ ...r, data: JSON.parse(r.data) }));
}
module.exports = { report, all };
