const fs = require("node:fs"),
  path = require("node:path"),
  { DatabaseSync } = require("node:sqlite");
const hash = (p) =>
  require("node:crypto")
    .createHash("sha256")
    .update(fs.readFileSync(p))
    .digest("hex");
const root = "backup-local/" + Date.now();
fs.mkdirSync(root, { recursive: true });
function scan() {
  const files = ["posts.sqlite", "posts.sqlite-wal", "posts.sqlite-shm"].filter(
    (p) => fs.existsSync(p),
  );
  function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      const p = path.join(dir, name),
        s = fs.lstatSync(p);
      if (s.isSymbolicLink()) throw Error("Unexpected link");
      if (s.isDirectory()) walk(p);
      else files.push(p);
    }
  }
  walk("uploads");
  return Object.fromEntries(files.sort().map((p) => [p, hash(p)]));
}
const before = scan();
for (const p in before) {
  const dst = path.join(root, p);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(p, dst, fs.constants.COPYFILE_EXCL);
  if (hash(dst) !== before[p]) throw Error("Copy mismatch");
}
require("node:assert/strict").deepEqual(scan(), before);
fs.writeFileSync(root + "/manifest.json", JSON.stringify(before));
fs.mkdirSync(root + "/check");
for (const p of ["posts.sqlite", "posts.sqlite-wal"])
  if (before[p]) fs.copyFileSync(root + "/" + p, root + "/check/" + p);
const db = new DatabaseSync(root + "/check/posts.sqlite");
require("node:assert/strict").equal(
  db.prepare("pragma integrity_check").get().integrity_check,
  "ok",
);
for (const t of [
  "clients",
  "posts",
  "social_accounts",
  "post_metrics_snapshots",
])
  console.log(t, db.prepare("select count(*) n from " + t).get().n);
db.exec("VACUUM INTO '" + root + "/snapshot.sqlite'");
db.close();
const copy = new DatabaseSync(root + "/snapshot.sqlite", { readOnly: true });
console.log(
  root,
  copy.prepare("pragma integrity_check").get(),
  Object.keys(before).length,
);
copy.close();
