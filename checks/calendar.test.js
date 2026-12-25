const test = require("node:test"),
  assert = require("node:assert/strict");
test("Google authorization and delivery through mock HTTP only", async (t) => {
  const config = {
    GOOGLE_CLIENT_ID: "fixture",
    GOOGLE_CLIENT_SECRET: "fixture",
    CALENDAR_KEY: crypto.randomUUID().replaceAll("-", "").repeat(2),
  };
  const calls = [];
  async function request(url, options) {
    if (url.endsWith("/token"))
      return {
        ok: true,
        json: async () => ({
          refresh_token: "private-refresh",
          access_token: "mock",
        }),
      };
    calls.push(options);
    return { status: calls.length === 1 ? 404 : 200 };
  }
  const { app, db, call, save } = await require("./helper")(t, undefined, {
    config,
    request,
  });
  const client = (await save("Client", { name: "Private client" })).id;
  const task = await save(
    "Task",
    { name: "Private project", type: "Meeting", planned: "2027-01-01T10:00" },
    client,
  );
  const { url } = await call("calendar/connect", {
    calendar: "fixture",
    selected: ["Task"],
  });
  const state = new URL(url).searchParams.get("state");
  await call("calendar/finish", { code: "fixture", state: "wrong" }, 400);
  await call("calendar/finish", { code: "fixture", state });
  assert.ok(
    !Buffer.from(db.prepare("select secret from calendar").get().secret)
      .toString()
      .includes("private-refresh"),
  );
  await app.locals.calendarSync();
  assert.equal(calls[1].method, "POST");
  assert.ok(!calls[1].body.includes("Private"));
  await call("records", {
    ...task,
    data: { ...task.data, lead: 60 },
    op: crypto.randomUUID(),
  });
  await app.locals.calendarSync();
  assert.equal(calls[2].method, "PUT");
  await call("calendar/disconnect", {});
  await app.locals.calendarSync();
  assert.equal(calls.length, 3);
  assert.equal(db.prepare("select secret from calendar").get().secret, null);
});
