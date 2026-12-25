const test = require("node:test"),
  assert = require("node:assert/strict");
test("snapshot dry run and repeat import", async (t) => {
  const { db, root } = await require("./helper")(t);
  const file = root + "/fixture.sqlite",
    snapshot = root + "/copy.sqlite";
  const src = new (require("node:sqlite").DatabaseSync)(file);
  src.exec(`create table clients as select 1 id,'Studio' name,'#123456' color_code,'2025-04-02' created_at;
 create table social_accounts as select 1 client_id,'X' platform,'@studio' account_handle,'private' encrypted_tokens;
 create table posts as select 2 id,1 client_id,'Hello' master_text,null master_hashtags,'scheduled' status,'2025-04-02' created_at,'2025-04-03' scheduled_at,'missing' media_path,'[]' platforms;
 create table post_metrics_snapshots(id);`);
  src.close();
  require("node:fs").copyFileSync(file, snapshot);
  const migrate = require("../scripts/migrate");
  assert.equal(migrate(snapshot, db).inserted, 0);
  const report = migrate(snapshot, db, true);
  assert.equal(report.inserted, 2);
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
