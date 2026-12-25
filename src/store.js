const { DatabaseSync } = require("node:sqlite"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  crypto = require("node:crypto"),
  { z } = require("zod");
const home =
  process.env.SOCIALPULSE_HOME || path.join(os.homedir(), ".socialpulse");
const text = z.string().max(30000),
  name = text.trim().min(1).max(180),
  id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const common = { name, archived: z.boolean().optional() };
const fields = (...keys) =>
  Object.fromEntries(keys.map((k) => [k, text.optional()]));
const optionalTime = z
  .union([z.literal(""), z.iso.datetime({ local: true })])
  .optional();
const lead = z.int().min(0).max(525600).optional();
const schemas = {
  Note: z.strictObject({
    ...common,
    body: text,
    type: name,
    pinned: z.boolean().optional(),
    day: z.iso.date(),
    content: id.optional(),
  }),
  Reminder: z.strictObject({
    ...common,
    planned: z.iso.datetime({ local: true }),
    lead,
    source: id.optional(),
    type: name,
  }),
  Task: z.strictObject({
    lead,
    source: id.optional(),
    ...common,
    type: name,
    planned: optionalTime,
    completed: optionalTime,
    ...fields("description"),
  }),
  Festival: z.strictObject({
    lead,
    ...common,
    day: z.iso.date(),
    ...fields("description"),
  }),
  Content: z.strictObject({
    lead,
    ...common,
    ...fields(
      "caption",
      "hashtags",
      "contributors",
      "platforms",
      "description",
      "feedback",
      "approval",
      "planned",
    ),
    type: name,
    workflow: id,
  }),
  Publication: z.strictObject({
    ...common,
    content: id,
    platform: name,
    outcome: z.enum(["Published", "Failed", "Removed"]),
    actual: z.iso.datetime({ local: true }),
    url: z.union([z.literal(""), z.httpUrl()]).optional(),
  }),
  Client: z.strictObject({
    ...common,
    ...fields(
      "contact",
      "phone",
      "handles",
      "fonts",
      "guidelines",
      "services",
      "industry",
      "description",
      "colors",
    ),
    color: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
    email: z.union([z.literal(""), z.email()]).optional(),
    website: z.union([z.literal(""), z.httpUrl()]).optional(),
    logo: z
      .string()
      .max(400000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/)
      .optional(),
  }),
  Workflow: z.strictObject({
    ...common,
    category: z.enum([
      "Draft",
      "Review",
      "Corrections",
      "Approved",
      "Complete",
    ]),
    position: z.int().min(0),
  }),
};
function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
function open(root = home) {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(root, "workspace.sqlite"));
  db.exec(
    "pragma foreign_keys=on;pragma journal_mode=WAL;pragma busy_timeout=3000",
  );
  const v = db.prepare("pragma user_version").get().user_version;
  if (!v)
    transaction(db, () => {
      db.exec(`create table owner(single integer primary key check(single=1),salt text,hash blob);
 create table records(id text primary key,kind text not null,client text references records(id),data text not null check(json_valid(data)),version integer not null,created text);
 create index scope on records(client,kind);
 create table changes(op text primary key,record text references records(id),version integer,stamp text,data text);
 pragma user_version=1;`);
      ["Draft", "Review", "Corrections", "Approved", "Complete"].forEach(
        (category, position) =>
          save(db, {
            id: category,
            kind: "Workflow",
            version: 0,
            data: { name: category, position, category },
            op: crypto.randomUUID(),
          }),
      );
    });
  if (v < 2)
    transaction(db, () =>
      db.exec(
        `create table files(id text primary key,record text references records(id),client text references records(id),name text,parent text references files(id),bytes integer,mime text,digest text,created text);create index linked on files(record);pragma user_version=2`,
      ),
    );
  if (v < 3)
    transaction(db, () =>
      db.exec(
        `create table alerts(id text primary key,source text references records(id),client text,summary text,due integer,state text);create table outbox(id text primary key,calendar text,body text,attempts integer,retry integer,state text);pragma user_version=3`,
      ),
    );
  if (v > 3) throw Error("Unsupported version");
  return db;
}
function fail(message, status = 400) {
  throw Object.assign(Error(message), { status, public: true });
}
function get(db, key) {
  const r = db.prepare("select * from records where id=?").get(key);
  return r && { ...r, data: JSON.parse(r.data) };
}
function save(db, input) {
  const {
    op,
    id: key,
    kind,
    version,
    client = null,
  } = z
    .object({
      op: id,
      id,
      kind: id,
      version: z.int().nonnegative(),
      client: id.nullish(),
    })
    .parse(input);
  if (!Object.hasOwn(schemas, kind)) fail("Unknown record");
  const data = schemas[kind].parse(input.data);
  const done = db.prepare("select * from changes where op=?").get(op);
  if (done) {
    if (
      done.record !== key ||
      done.data !== JSON.stringify(data) ||
      done.version !== version + 1
    )
      fail("Operation already used", 409);
    return get(db, key);
  }
  const old = get(db, key);
  if (
    (old?.version || 0) !== version ||
    (old && (old.kind !== kind || old.client !== client))
  )
    fail("Record changed. Reload before editing.", 409);
  if (kind === "Workflow" && old && old.data.category !== data.category)
    fail("Category is permanent");
  if (
    ["Workflow", "Client"].includes(kind)
      ? client
      : get(db, client)?.kind !== "Client"
  )
    fail("Choose a valid client");
  if (kind === "Content" && get(db, data.workflow)?.kind !== "Workflow")
    fail("Choose a workflow");
  if (
    kind === "Content" &&
    data.planned &&
    !z.iso.datetime({ local: true }).safeParse(data.planned).success
  )
    fail("Invalid date");
  if (data.source && get(db, data.source)?.client !== client)
    fail("Invalid source");
  if (
    data.content &&
    kind !== "Publication" &&
    (get(db, data.content)?.kind !== "Content" ||
      get(db, data.content)?.client !== client)
  )
    fail("Invalid content");
  if (kind === "Publication") {
    const content = get(db, data.content);
    if (content?.kind !== "Content" || content.client !== client)
      fail("Invalid creative");
  }
  const now = new Date().toISOString();
  db.prepare(
    "insert into records values(?,?,?,?,?,?) on conflict(id) do update set version=excluded.version,data=excluded.data",
  ).run(key, kind, client, JSON.stringify(data), version + 1, now);
  db.prepare("insert into changes values(?,?,?,?,?)").run(
    op,
    key,
    version + 1,
    now,
    JSON.stringify(data),
  );
  return get(db, key);
}
function setup(db, password) {
  if (password.length < 12) fail("Use at least 12 characters");
  const salt = crypto.randomUUID();
  db.prepare("insert into owner values(1,?,?)").run(
    salt,
    crypto.scryptSync(password, salt, 64),
  );
}
module.exports = { open, home, transaction, save, setup, get, fail };
