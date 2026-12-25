// Source must be a standalone snapshot. Only an empty staging database may be initialized.
const { DatabaseSync } = require("node:sqlite"),
  { transaction, save, get } = require("../src/store");
const { ist } = require("../src/events");
function parsed(value) {
  try {
    return JSON.parse(value) || {};
  } catch {
    return {};
  }
}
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
    const hasResults = source
      .prepare("pragma table_info(posts)")
      .all()
      .some((c) => c.name === "results");
    for (const p of source
      .prepare(
        "select id,client_id,master_text,master_hashtags,status,created_at,scheduled_at,media_path,platforms" +
          (hasResults ? ",results" : "") +
          " from posts",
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
          platforms: Array.isArray(parsed(p.platforms))
            ? parsed(p.platforms)
                .filter(
                  (x) => typeof x === "string" && /^[a-z_-]{1,32}$/i.test(x),
                )
                .join(", ")
            : "",
          planned:
            /([+-]\d\d:\d\d|Z)$/.test(p.scheduled_at) &&
            Number.isFinite(Date.parse(p.scheduled_at))
              ? ist(p.scheduled_at)
              : undefined,
          workflow: "Draft",
          feedback:
            "Review legacy status " +
            p.status +
            " and planned time " +
            p.scheduled_at,
        },
        created: p.created_at,
      });
      let index = 0;
      for (const [platform, result] of Object.entries(parsed(p.results))) {
        if (
          !result?.success ||
          !/^[a-z_-]{1,32}$/i.test(platform) ||
          !/^https?:\/\//i.test(result.url) ||
          !Number.isFinite(Date.parse(result.published_at)) ||
          !/(Z|[+-]\d\d:\d\d)$/.test(result.published_at)
        )
          continue;
        plan.push({
          id: "legacy_publication_" + p.id + "_" + ++index,
          kind: "Publication",
          client,
          created: result.published_at,
          data: {
            name: "Imported publication",
            platform,
            url: result.url,
            actual: ist(result.published_at),
            outcome: "Published",
            content: "legacy_post_" + p.id,
          },
        });
      }
    }
    for (const m of source
      .prepare("select * from post_metrics_snapshots")
      .all()) {
      const content = "legacy_post_" + m.post_id,
        parent = plan.find((r) => r.id === content);
      if (!parent || !Number.isFinite(new Date(m.snapshot_time).getTime())) {
        issues.push([m.id, "Unmatched snapshot"]);
        continue;
      }
      const raw = parsed(m.raw_metrics);
      const value = (key, n) =>
        Number.isSafeInteger(raw[key]) && raw[key] >= 0
          ? raw[key]
          : n > 0
            ? n
            : null;
      const created = new Date(m.snapshot_time).toISOString();
      plan.push({
        id: "legacy_metric_" + m.id,
        kind: "Metric",
        client: parent.client,
        created,
        data: {
          name: "Legacy performance",
          content,
          day: ist(m.snapshot_time).slice(0, 10),
          captured: created,
          platform: m.platform,
          provenance: "Legacy " + m.snapshot_type,
          views: value("views"),
          impressions: value(
            "impressions",
            raw.views == null ? m.impression_count : null,
          ),
          likes: value("likes", m.like_count),
          reach: value("reach", m.reach_count),
          shares: value("shares"),
          reposts: value("reposts", m.repost_count),
          replies: value("replies", m.reply_count),
        },
      });
    }
    let inserted = 0;
    const preview = Symbol();
    try {
      transaction(db, () => {
        for (const r of plan) {
          counts[r.kind] = (counts[r.kind] || 0) + 1;
          if (get(db, r.id)) continue;
          {
            save(db, { ...r, version: 0, op: "import1_" + r.id });
            if (Number.isFinite(Date.parse(r.created)))
              db.prepare("update records set created=? where id=?").run(
                new Date(r.created).toISOString(),
                r.id,
              );
            if (commit) inserted++;
          }
        }
        if (!commit) throw preview;
      });
    } catch (e) {
      if (e !== preview) throw e;
    }
    return { counts, issues, inserted };
  } finally {
    source.close();
  }
}
module.exports = migrate;
