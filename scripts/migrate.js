// Source must be a standalone snapshot. Only an empty staging database may be initialized.
const { DatabaseSync } = require("node:sqlite"),
  { transaction, save, get } = require("../src/store");
function migrate(snapshot, db, commit = false) {
  const source = new DatabaseSync(snapshot, { readOnly: true });
  const issues = [],
    counts = {};
  try {
    const plan = [];
    for (const c of source
      .prepare("select id,name,color_code,created_at from clients")
      .all()) {
      const handles = source
        .prepare(
          "select platform,account_handle from social_accounts where client_id=?",
        )
        .all(c.id)
        .map((a) => [a.platform, a.account_handle].join(" "))
        .join("\n");
      plan.push({
        kind: "Client",
        id: "legacy_client_" + c.id,
        data: {
          name: c.name,
          handles,
          color: /^#[a-f0-9]{6}$/i.test(c.color_code)
            ? c.color_code
            : undefined,
        },
        created: c.created_at,
      });
    }
    for (const p of source
      .prepare(
        "select id,client_id,master_text,master_hashtags,status,created_at,scheduled_at,media_path,platforms from posts",
      )
      .all()) {
      if (p.media_path)
        issues.push([p.id, "Unresolved media. Verify original before import"]);
      issues.push([p.id, "Review publication evidence and schedule"]);
      const client = "legacy_client_" + p.client_id;
      if (!plan.some((c) => c.id === client)) {
        issues.push([p.id, "Missing client"]);
        continue;
      }
      plan.push({
        id: "legacy_post_" + p.id,
        kind: "Content",
        client,
        data: {
          name: p.master_text.trim().slice(0, 100) || "Imported " + p.id,
          caption: p.master_text,
          hashtags: p.master_hashtags || "",
          type: "Imported",
          platforms: p.platforms,
          workflow: "Draft",
          feedback:
            "Review legacy status " +
            p.status +
            " and planned time " +
            p.scheduled_at,
        },
        created: p.created_at,
      });
    }
    counts.metricsDeferred = source
      .prepare("select count(*) n from post_metrics_snapshots")
      .get().n;
    let inserted = 0;
    transaction(db, () => {
      for (const r of plan) {
        counts[r.kind] = (counts[r.kind] || 0) + 1;
        if (get(db, r.id)) continue;
        if (commit) {
          save(db, { ...r, version: 0, op: "import1_" + r.id });
          if (Number.isFinite(Date.parse(r.created)))
            db.prepare("update records set created=? where id=?").run(
              new Date(r.created).toISOString(),
              r.id,
            );
          inserted++;
        }
      }
    });
    return { counts, issues, inserted };
  } finally {
    source.close();
  }
}
module.exports = migrate;
