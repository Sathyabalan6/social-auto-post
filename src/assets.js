const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises"),
  { execFile } = require("node:child_process");
const { get, fail, transaction } = require("./store");
const formats = {
  png: ["image/png", "png_pipe"],
  jpg: ["image/jpeg", "jpeg_pipe"],
  jpeg: ["image/jpeg", "jpeg_pipe"],
  webp: ["image/webp", "webp_pipe"],
  mp4: ["video/mp4", "mov"],
  mov: ["video/quicktime", "mov"],
  webm: ["video/webm", "matroska"],
  pdf: ["application/pdf"],
};
class Disk {
  constructor(root) {
    this.dir = path.resolve(root, "originals");
    fs.mkdirSync(this.dir, { recursive: true });
  }
  file(key) {
    if (!/^[a-f0-9-]{36}(\.jpg)?$/.test(key)) fail("Invalid storage key");
    return path.join(this.dir, key);
  }
  async put(req, key, ext, proof = false) {
    const file = this.file(key),
      hash = crypto.createHash("sha256");
    let bytes = 0;
    const limit = (proof || ext === "pdf" ? 20 : 512) * 1024 * 1024;
    const space = fs.statfsSync(this.dir);
    if (
      space.bavail * space.bsize <
      Number(req.headers["content-length"] || 0) + 1024 * 1024
    )
      fail("Insufficient disk space", 507);
    if (Number(req.headers["content-length"]) > limit)
      fail("Upload exceeds " + limit / 1048576 + " MiB", 413);
    await pipeline(
      req,
      async function* (stream) {
        for await (const buf of stream) {
          bytes += buf.length;
          if (bytes > limit)
            fail("Upload exceeds " + limit / 1048576 + " MiB", 413);
          hash.update(buf);
          yield buf;
        }
      },
      fs.createWriteStream(file, { flags: "wx", mode: 0o600 }),
    );
    const [mime, format] = formats[ext];
    if (format) {
      try {
        await require("node:util").promisify(execFile)(
          "ffmpeg",
          [
            "-nostdin",
            "-v",
            "error",
            "-protocol_whitelist",
            "file",
            "-f",
            format,
            "-i",
            file,
            "-frames:v",
            "1",
            "-vf",
            "scale=480:-2",
            "-f",
            "image2",
            this.file(key + ".jpg"),
          ],
          { timeout: 30000, windowsHide: true },
        );
      } catch (e) {
        fail(
          e.code === "ENOENT"
            ? "Install FFmpeg for image and video validation"
            : "Cannot decode file",
        );
      }
      if (!fs.existsSync(this.file(key + ".jpg"))) fail("No preview frame");
    } else {
      const start = Buffer.alloc(5),
        fd = fs.openSync(file, "r");
      try {
        fs.readSync(fd, start);
      } finally {
        fs.closeSync(fd);
      }
      if (start.toString() !== "%PDF-") fail("Invalid PDF");
      try {
        const document = await require("pdf-lib").PDFDocument.load(
          await fs.promises.readFile(file),
          { throwOnInvalidObject: true },
        );
        if (!document.getPageCount()) fail("Empty PDF");
      } catch {
        fail("Cannot open PDF");
      }
    }
    return { bytes, mime, digest: hash.digest("hex") };
  }
}
module.exports = function assets(app, db, root) {
  const disk = new Disk(root);
  app.get("/api/usage", (_, res) => {
    const s = fs.statfsSync(disk.dir);
    res.json({
      free: s.bavail * s.bsize,
      clients: db
        .prepare("select client,sum(bytes) bytes from files group by client")
        .all(),
    });
  });
  app.post("/api/files/:id/archive", (req, res) => {
    const id = req.params.id;
    if (req.body?.confirm !== id) fail("Confirmation required");
    if (!db.prepare("select id from files where id=?").get(id))
      fail("Unknown file");
    if (db.prepare("select 1 from files where parent=?").get(id))
      fail("Revisions depend on this file", 409);
    db.prepare("insert or ignore into removed values(?,?)").run(
      id,
      new Date().toISOString(),
    );
    res.json({});
  });
  app.post("/api/files/:id/restore", (req, res) => {
    db.prepare("delete from removed where file=?").run(req.params.id);
    res.json({});
  });
  app.get("/api/removed", (_, res) =>
    res.json(
      db
        .prepare("select * from files where id in(select file from removed)")
        .all(),
    ),
  );
  app.get("/api/files", (_, res) =>
    res.json(
      db
        .prepare(
          "select files.*, records.kind='Payment' as paymentProof from files join records on records.id=files.record where files.id not in(select file from removed) order by files.created desc",
        )
        .all(),
    ),
  );
  app.post("/api/files/:record", async (req, res) => {
    const r = get(db, req.params.record);
    if (!r || !["Content", "Note", "Payment"].includes(r.kind))
      fail("Select content, a note or a payment.");
    const { name, parent } = req.query;
    if (
      typeof name !== "string" ||
      !name ||
      name.length > 180 ||
      /[\\/:\x00-\x1f]/.test(name)
    )
      fail("Invalid filename");
    const ext = path.extname(name).slice(1).toLowerCase();
    const proof = r.kind === "Payment";
    if (proof && (r.data.archived || parent))
      fail("Choose an active payment for this receipt.");
    if (proof && !["png", "jpg", "jpeg", "webp", "pdf"].includes(ext))
      fail("Choose a PNG, JPG, WebP or PDF receipt.");
    if (!Object.hasOwn(formats, ext)) fail("Unsupported format");
    if (
      parent &&
      !db
        .prepare(
          "select 1 from files where id=? and record=? and id not in(select file from removed)",
        )
        .get(parent, r.id)
    )
      fail("Wrong revision");
    const id = crypto.randomUUID();
    try {
      const info = await disk.put(req, id, ext, proof);
      transaction(db, () =>
        db
          .prepare("insert into files values(?,?,?,?,?,?,?,?,?)")
          .run(
            id,
            r.id,
            r.client,
            name,
            parent || null,
            info.bytes,
            info.mime,
            info.digest,
            new Date().toISOString(),
          ),
      );
    } catch (e) {
      // Only discard the uncommitted upload for this fresh, server-generated ID.
      if (
        proof &&
        e.code !== "EEXIST" &&
        !db.prepare("select 1 from files where id=?").get(id)
      ) {
        for (const key of [id, id + ".jpg"]) {
          await fs.promises.unlink(disk.file(key)).catch((error) => {
            if (error.code !== "ENOENT")
              console.error("Receipt cleanup", error.code);
          });
        }
      }
      if (e.code === "ENOSPC") fail("Insufficient disk space", 507);
      throw e;
    }
    res.json({ id });
  });
  app.get("/api/files/:id", (req, res) => {
    const f = db
      .prepare(
        "select * from files where id=? and id not in(select file from removed)",
      )
      .get(req.params.id);
    if (!f) return res.sendStatus(404);
    const thumb = req.query.preview && f.mime !== "application/pdf";
    if (!thumb && (req.query.download || f.mime === "application/pdf"))
      res.attachment(f.name);
    res
      .type(thumb ? "image/jpeg" : f.mime)
      .sendFile(path.basename(disk.file(f.id + (thumb ? ".jpg" : ""))), {
        root: disk.dir,
        cacheControl: false,
      });
  });
};
module.exports.Disk = Disk;
