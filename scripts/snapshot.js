const fs = require("node:fs"),
  path = require("node:path"),
  { DatabaseSync, backup } = require("node:sqlite");
const { home } = require("../src/store");
async function digest(file) {
  const hash = require("node:crypto").createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
async function snapshot(source, destination, restore = false) {
  const dbPath = (dir) => path.join(dir, "workspace.sqlite");
  const manifest = (dir) => path.join(dir, "snapshot.json");
  const db = new DatabaseSync(dbPath(source), { readOnly: true });
  fs.mkdirSync(destination, { mode: 0o700 });
  try {
    await backup(db, dbPath(destination));
  } finally {
    db.close();
  }
  if (restore) {
    const restored = new DatabaseSync(dbPath(destination));
    restored.exec("update calendar set secret=null");
    restored.close();
  }
  const check = new DatabaseSync(dbPath(destination), { readOnly: true });
  try {
    if (
      check.prepare("pragma integrity_check").get().integrity_check !== "ok" ||
      check.prepare("pragma foreign_key_check").get()
    )
      throw Error("Integrity check failed");
    const files = {};
    for (const row of check.prepare("select id,mime,digest from files").all()) {
      if (!/^[0-9a-f-]{36}$/.test(row.id)) throw Error("Invalid ID");
      for (const key of row.mime === "application/pdf"
        ? [row.id]
        : [row.id, row.id + ".jpg"]) {
        const original = path.join(source, "originals", key),
          copy = path.join(destination, "originals", key);
        if (!fs.lstatSync(original).isFile()) throw Error("Invalid asset");
        fs.mkdirSync(path.dirname(copy), { recursive: true });
        fs.copyFileSync(original, copy, fs.constants.COPYFILE_EXCL);
        files[key] = await digest(copy);
        if (
          files[key] !== (await digest(original)) ||
          (key === row.id && files[key] !== row.digest)
        )
          throw Error("File mismatch");
      }
    }
    if (restore) {
      const expected = JSON.parse(fs.readFileSync(manifest(source), "utf8"));
      require("node:assert/strict").deepEqual(files, expected.files);
      if ((await digest(dbPath(source))) !== expected.database)
        throw Error("Database mismatch");
    }
    fs.writeFileSync(
      manifest(destination),
      JSON.stringify({ files, database: await digest(dbPath(destination)) }),
    );
    return Object.keys(files).length;
  } finally {
    check.close();
  }
}
if (require.main === module) {
  const [mode, a, b] = process.argv.slice(2);
  if (mode === "backup" && a)
    snapshot(home, a).then((n) => console.log(n, "files copied"));
  else if (mode === "restore" && a && b)
    snapshot(a, b, true).then((n) => console.log(n, "files restored"));
  else throw Error("Specify backup NEW_DIR or restore BACKUP_DIR NEW_DIR");
}
module.exports = snapshot;
