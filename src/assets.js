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
  async put(req, key, ext) {
    const file = this.file(key),
      hash = crypto.createHash("sha256");
    let bytes = 0;
    const limit = 512 * 1024 * 1024;
    if (Number(req.headers["content-length"]) > limit)
      fail("Maximum upload is 512 MB", 413);
    await pipeline(
      req,
      async function* (stream) {
        for await (const buf of stream) {
          bytes += buf.length;
          if (bytes > limit) fail("Maximum upload is 512 MB", 413);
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
    }
    return { bytes, mime, digest: hash.digest("hex") };
  }
}
module.exports = function assets(app, db, root) {
  const disk = new Disk(root);
  app.get("/api/files", (_, res) =>
    res.json(db.prepare("select * from files order by created desc").all()),
  );
  app.post("/api/files/:record", async (req, res) => {
    const r = get(db, req.params.record);
    if (!r || !["Content", "Note"].includes(r.kind))
      fail("Select content or a note");
    const { name, parent } = req.query;
    if (
      typeof name !== "string" ||
      !name ||
      name.length > 180 ||
      /[\\/:\x00-\x1f]/.test(name)
    )
      fail("Invalid filename");
    const ext = path.extname(name).slice(1).toLowerCase();
    if (!Object.hasOwn(formats, ext)) fail("Unsupported format");
    if (
      parent &&
      !db
        .prepare("select 1 from files where id=? and record=?")
        .get(parent, r.id)
    )
      fail("Wrong revision");
    const id = crypto.randomUUID();
    let info;
    try {
      info = await disk.put(req, id, ext);
    } catch (e) {
      if (e.code === "ENOSPC") fail("Insufficient disk space", 507);
      throw e;
    }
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
    res.json({ id });
  });
  app.get("/api/files/:id", (req, res) => {
    const f = db.prepare("select * from files where id=?").get(req.params.id);
    if (!f) return res.sendStatus(404);
    const thumb = req.query.preview && f.mime !== "application/pdf";
    if (!thumb && (req.query.download || f.mime === "application/pdf"))
      res.attachment(f.name);
    res
      .type(thumb ? "image/jpeg" : f.mime)
      .sendFile(disk.file(f.id + (thumb ? ".jpg" : "")), {
        cacheControl: false,
      });
  });
};
