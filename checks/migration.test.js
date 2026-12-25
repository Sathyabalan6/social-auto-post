const test = require("node:test"),
  assert = require("node:assert/strict");
test("snapshot dry run and repeat import", async (t) => {
  const { db, root } = await require("./helper")(t);
  const file = root + "/fixture.sqlite",
    snapshot = root + "/copy.sqlite";
  const src = new (require("node:sqlite").DatabaseSync)(file);
  src.exec(`create table clients as select 1 id,'Studio' name,'#123456' color_code,'2025-04-02' created_at;
 create table social_accounts as select 1 client_id,'X' platform,'@studio' account_handle,'private' encrypted_tokens;
 create table posts as select 2 id,1 client_id,'Hello' master_text,null master_hashtags,'scheduled' status,'2025-04-02' created_at,'2025-04-03' scheduled_at,'missing' media_path,'[]' platforms,'{"X":{"success":true,"url":"https://example.org/post","published_at":"2026-01-01T00:00:00Z"}}' results;
 create table post_metrics_snapshots as select 5 id,2 post_id,1700000000000 snapshot_time,'X' platform,'manual' snapshot_type,0 reach_count,30 impression_count,'{"likes":0}' raw_metrics;`);
  src.close();
  require("node:fs").copyFileSync(file, snapshot);
  const migrate = require("../scripts/migrate");
  assert.equal(migrate(snapshot, db).inserted, 0);
  const report = migrate(snapshot, db, true);
  assert.equal(report.inserted, 4);
  const metric = require("../src/store").get(db, "legacy_metric_5").data;
  assert.equal(metric.likes, 0);
  assert.equal(metric.reach, null);
  assert.equal(metric.impressions, 30);
  assert.equal(metric.views, null);
  assert.equal(report.issues.length, 2);
  assert.equal(migrate(snapshot, db, true).inserted, 0);
  assert.ok(
    !JSON.stringify(db.prepare("select * from records").all()).includes(
      "private",
    ),
  );
  assert.equal(
    db.prepare("pragma integrity_check").get().integrity_check,
    "ok",
  );
});
