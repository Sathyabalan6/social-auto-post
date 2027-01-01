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
const logoBytes = 2 * 1024 * 1024;
const clientLogo = z
  .string()
  .max(23 + 4 * Math.ceil(logoBytes / 3), "Each logo must be 2 MB or smaller.")
  .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/)
  .refine(
    (value) =>
      Buffer.byteLength(value.slice(value.indexOf(",") + 1), "base64") <=
      logoBytes,
    "Each logo must be 2 MB or smaller.",
  )
  .optional();
const money = z.int().min(0).max(1000000000000),
  currency = z.string().regex(/^[A-Z]{3}$/),
  period = { start: z.iso.date(), end: z.iso.date() };
const metric = z.int().nonnegative().nullable().optional();
const assignment = {
  started: z.iso.date().optional(),
  approvalRequested: z.iso.date().optional(),
  assignee: id.optional(),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]).optional(),
};
const schemas = {
  Member: z.strictObject({ ...common, ...fields("role", "availability") }),
  Metric: z.strictObject({
    ...common,
    content: id,
    platform: name,
    day: z.iso.date(),
    provenance: name,
    basis: z.enum(["Cumulative", "Interval", "Unknown"]).optional(),
    captured: z.iso.datetime().optional(),
    impressions: metric,
    replies: metric,
    reposts: metric,
    views: metric,
    reach: metric,
    likes: metric,
    shares: metric,
  }),
  Contract: z.strictObject({
    ...common,
    ...period,
    services: name,
    renewal: z.iso.date(),
    lead,
    ...fields("description"),
  }),
  Target: z.strictObject({
    ...common,
    type: name,
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    quantity: z.int().min(0),
    lead,
  }),
  Campaign: z.strictObject({
    ...common,
    ...period,
    budget: money,
    currency,
    objective: name,
    platform: name,
    status: z.enum(["Active", "Paused", "Complete", "Planned"]),
    ...fields("description"),
  }),
  Billing: z.strictObject({
    ...common,
    due: z.iso.date(),
    currency,
    amount: money,
    lead,
  }),
  Payment: z.strictObject({
    ...common,
    bill: id.optional(),
    method: name.optional(),
    notes: text.optional(),
    currency: currency.optional(),
    day: z.iso.date(),
    amount: money.positive(),
  }),
  Note: z.strictObject({
    ...common,
    body: text,
    type: name,
    pinned: z.boolean().optional(),
    day: z.iso.date(),
    content: id.optional(),
  }),
  Reminder: z.strictObject({
    snoozeUntil: optionalTime,
    completed: optionalTime,
    ...common,
    planned: z.iso.datetime({ local: true }),
    lead,
    source: id.optional(),
    type: name,
  }),
  Task: z.strictObject({
    ...assignment,
    dependsOn: id.optional(),
    repeat: z.enum(["Daily", "Weekly", "Monthly"]).optional(),
    campaign: id.optional(),
    content: id.optional(),
    lead,
    source: id.optional(),
    ...common,
    type: z
      .string()
      .trim()
      .max(180)
      .optional()
      .transform((v) => v || "Task"),
    checklist: z
      .array(
        z.strictObject({
          text: z.string().trim().min(1).max(500),
          done: z.boolean(),
        }),
      )
      .min(1)
      .max(100)
      .optional(),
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
    ...assignment,
    designer: id.optional(),
    editor: id.optional(),
    writer: id.optional(),
    reviewer: id.optional(),
    revisions: z
      .array(z.strictObject({ day: z.iso.date(), note: text.trim().min(1) }))
      .max(500)
      .optional(),
    completed: z
      .union([z.literal(""), z.iso.date(), z.iso.datetime({ local: true })])
      .optional(),
    campaign: id.optional(),
    cover: id.optional(),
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
    actual: z.union([z.iso.date(), z.iso.datetime({ local: true })]),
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
    logo: clientLogo,
    landscapeLogo: clientLogo,
  }),
  Workflow: z.strictObject({
    ...common,
    category: z.enum([
      "Draft",
      "Review",
      "Corrections",
      "Approved",
      "Complete",
      "Cancelled",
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
  if (v < 4)
    transaction(db, () =>
      db.exec(
        "create table calendar(id integer primary key,name text,kinds text,secret blob);pragma user_version=4",
      ),
    );
  if (v < 5)
    transaction(db, () =>
      db.exec(
        "create table removed(file text primary key references files(id),stamp text);pragma user_version=5",
      ),
    );
  if (v > 5) throw Error("Unsupported version");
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
  const parsed = schemas[kind].safeParse(input.data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue.path[0] || "");
    if (kind === "Content" || kind === "Publication") {
      if (issue.code === "unrecognized_keys")
        fail(
          "Unsupported " +
            (kind === "Content" ? "creative" : "post") +
            " fields (" +
            issue.keys.filter((k) => /^[a-zA-Z_]{1,40}$/.test(k)).join(", ") +
            "). Check that the app and local server are running the same version.",
        );
      const help = {
        name: "Enter a name of 1 to 180 characters.",
        type: "Choose or enter a creative type of 1 to 180 characters.",
        workflow: "Choose a status.",
        completed: "Choose a valid work date and optional time.",
        planned: "Choose a valid planned date and time.",
        caption: "Shorten the caption to 30,000 characters.",
        actual: "Choose a published date and optional time.",
        platform: "Enter a platform of 1 to 180 characters.",
        url: "Enter a complete post URL starting with https:// or http://.",
        content: "Select the creative for this post.",
        lead: "Enter reminder minutes between 0 and 525600.",
        revisions: "Check the revision date and note.",
      };
      fail(
        help[field] ||
          "Check " +
            (field || "the selected values") +
            " in " +
            (kind === "Content" ? "creative details." : "the post."),
      );
    }
    if (kind === "Target")
      fail(
        "Check the target " +
          field +
          ". Choose a month and creative type, then enter a whole quantity.",
      );
    if (kind === "Campaign")
      fail(
        "Check the campaign " +
          field +
          ". Enter the budget in currency units and use a three-letter currency code.",
      );
    if (kind === "Task")
      fail(
        {
          name: "Enter a task name of up to 180 characters.",
          type: "Keep the task category under 181 characters.",
          planned: "Choose a planned date and time or leave it blank.",
          completed: "Choose a completion date and time or leave it blank.",
          description: "Shorten the task description to 30,000 characters.",
          lead: "Enter whole reminder minutes from 0 to 525600, or leave it blank for 30 minutes.",
          checklist:
            "Enter 1 to 100 checklist items, each up to 500 characters.",
        }[field] || "Check the task details and try again.",
      );
    if (kind === "Payment" || kind === "Billing")
      fail(
        {
          day: "Choose the date you received the payment.",
          due: "Choose the next payment date.",
          amount: "Enter a valid amount greater than zero.",
          name: "Enter what the payment is for.",
          method: "Choose a payment method.",
          currency: "Choose a three-letter currency code.",
          bill: "Select an existing payment due.",
        }[field] || "Check the payment details and try again.",
      );
    fail(
      "Check " +
        (field || "the form") +
        " for this " +
        kind.toLowerCase() +
        ". Enter a valid value before saving.",
    );
  }
  const data = parsed.data;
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
    ["Workflow", "Client", "Member"].includes(kind) ||
    (kind === "Task" && data.checklist && client === null)
      ? client
      : get(db, client)?.kind !== "Client"
  )
    fail("Choose a valid client");
  if (kind === "Task" || kind === "Content") {
    for (const field of [
      "assignee",
      "designer",
      "editor",
      "writer",
      "reviewer",
    ]) {
      if (!data[field]) continue;
      const person = get(db, data[field]);
      if (
        !client ||
        person?.kind !== "Member" ||
        (person.data.archived && old?.data[field] !== person.id)
      )
        fail("Choose an active team member for client work");
    }
    const seen = new Set([key]);
    for (let next = data.dependsOn; next;) {
      const task = get(db, next);
      if (seen.has(next) || task?.kind !== "Task" || task.client !== client)
        fail(
          "Choose a task from the same client without circular dependencies",
        );
      seen.add(next);
      next = task.data.dependsOn;
    }
  }
  if (kind === "Content" && get(db, data.workflow)?.kind !== "Workflow")
    fail("Choose a workflow");
  if (
    kind === "Content" &&
    data.planned &&
    !z.iso.datetime({ local: true }).safeParse(data.planned).success
  )
    fail("Choose a valid planned date and time.");
  if (
    data.campaign &&
    (get(db, data.campaign)?.kind !== "Campaign" ||
      get(db, data.campaign)?.client !== client)
  )
    fail("Invalid campaign");
  if (data.source && get(db, data.source)?.client !== client)
    fail("Invalid source");
  if (
    data.content &&
    kind !== "Publication" &&
    (get(db, data.content)?.kind !== "Content" ||
      get(db, data.content)?.client !== client)
  )
    fail("Invalid content");
  if (
    kind === "Festival" &&
    !data.archived &&
    db
      .prepare(
        "select 1 from records where kind='Festival' and client=? and id!=? and lower(json_extract(data,'$.name'))=lower(?) and json_extract(data,'$.day')=? and coalesce(json_extract(data,'$.archived'),0)=0",
      )
      .get(client, key, data.name, data.day)
  )
    fail("This festival is already scheduled for this client and date.");
  if (
    kind === "Content" &&
    data.cover &&
    data.cover !== old?.data.cover &&
    !db
      .prepare(
        "select 1 from files where record=? and id=? and mime!='application/pdf' and id not in(select file from removed)",
      )
      .get(key, data.cover)
  )
    fail("Choose an active cover for this creative.");
  const nowIST = require("./events").ist();
  if (kind === "Content" && data.completed && !data.archived) {
    if (get(db, data.workflow)?.data.category !== "Complete")
      fail("Choose a complete workflow for finished work.");
    if (data.completed.slice(0, 16) > nowIST)
      fail("Completion cannot be in the future.");
  }
  if (kind === "Publication") {
    if (
      !data.archived &&
      data.outcome === "Published" &&
      data.actual.slice(0, 16) > nowIST
    )
      fail("Publication cannot be in the future. Use a planned date instead.");
    if (
      !data.archived &&
      data.url &&
      db
        .prepare(
          "select 1 from records where kind='Publication' and id!=? and json_extract(data,'$.content')=? and trim(json_extract(data,'$.url'))=? and coalesce(json_extract(data,'$.archived'),0)=0",
        )
        .get(key, data.content, data.url.trim())
    )
      fail(
        "This link already belongs to the creative. Open its publication list to edit the existing entry.",
      );
    const content = get(db, data.content);
    if (content?.kind !== "Content" || content.client !== client)
      fail(
        "Select a saved creative for this client before adding a publication.",
      );
  }
  if (
    kind === "Metric" &&
    !data.archived &&
    db
      .prepare(
        "select 1 from records where kind='Metric' and id!=? and json_extract(data,'$.content')=? and lower(json_extract(data,'$.platform'))=lower(?) and json_extract(data,'$.day')=? and coalesce(json_extract(data,'$.captured'),'')=? and coalesce(json_extract(data,'$.archived'),0)=0",
      )
      .get(key, data.content, data.platform, data.day, data.captured || "")
  )
    fail("Duplicate performance snapshot");
  if (
    (kind === "Task" || kind === "Reminder" || kind === "Content") &&
    client &&
    get(db, client)?.data.archived &&
    !old
  )
    fail("Restore the archived client before adding work.");
  if (data.start > data.end) fail("End precedes start");
  if (
    kind === "Target" &&
    !data.archived &&
    db
      .prepare(
        "select 1 from records where client=? and id!=? and kind='Target' and json_extract(data,'$.month')=? and lower(trim(json_extract(data,'$.type')))=lower(trim(?)) and coalesce(json_extract(data,'$.archived'),0)=0",
      )
      .get(client, key, data.month, data.type)
  )
    fail("Target already exists");
  if (kind === "Payment" && !data.bill) {
    if (!data.method) fail("Choose a payment method.");
    if (!data.currency) fail("Choose a currency.");
  }
  if (kind === "Billing" || (kind === "Payment" && data.bill)) {
    const bill = kind === "Billing" ? key : data.bill;
    const obligation =
      kind === "Billing" ? { kind, client, data } : get(db, bill);
    if (
      obligation?.kind !== "Billing" ||
      obligation.client !== client ||
      (kind === "Payment" && obligation.data.archived)
    )
      fail("Choose an open payment due for this client.");
    if (
      kind === "Payment" &&
      data.currency &&
      data.currency !== obligation.data.currency
    )
      fail("Use the same currency as the payment due.");
    const paid = db
      .prepare(
        "select coalesce(sum(json_extract(data,'$.amount')),0) n from records where kind='Payment' and id!=? and json_extract(data,'$.bill')=? and coalesce(json_extract(data,'$.archived'),0)=0",
      )
      .get(key, bill).n;
    if (
      paid + (kind === "Payment" && !data.archived ? data.amount : 0) >
      obligation.data.amount
    )
      fail(
        "Amount exceeds outstanding balance. Check the amount or record a separate payment.",
      );
    if (
      kind === "Billing" &&
      paid &&
      (data.archived || old.data.currency !== data.currency)
    )
      fail(
        "This payment due already has receipts. Keep its currency and leave it active.",
      );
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
module.exports = { open, home, transaction, save, get, fail };
