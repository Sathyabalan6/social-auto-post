import { advance } from "./schedule";
import { money } from "./Payments";
import { creativeState } from "./taskDisplay";
import { taskTime, overdue } from "./taskDisplay";
import React from "react";
import { Avatar } from "./Workspace";
import { today } from "./Agenda";
import type { Row, Data } from "./main";
export function Home({
  online,
  files,
  rows,
  summary,
  events,
  go,
  view,
  add,
}: {
  online: boolean;
  files: Data[];
  rows: Row[];
  summary: Data;
  events: Data[];
  go: (p: string, c?: string) => void;
  view: (r: Row) => void;
  add: (p: string) => void;
}) {
  const [selected, choose] = React.useState("");
  const now = today(),
    date = now.slice(0, 10),
    month = now.slice(0, 7);
  const clients = rows.filter((c) => c.kind === "Client" && !c.data.archived);
  const active = new Set(clients.map((c) => c.id));
  const due = events.filter(
    (e) =>
      (active.has(e.client) || (!e.client && e.kind === "Task")) &&
      e.notify &&
      !e.done,
  );
  const deliveries = (summary.delivered || []).filter(
    (r: Data) =>
      r.delivered.startsWith(month) && r.delivered.slice(0, 10) <= date,
  );
  const posts = (summary.publications || []).filter(
    (r: Data) =>
      r.data.actual.startsWith(month) && r.data.actual.slice(0, 10) <= date,
  );
  const { cancelled, complete, published } = creativeState(rows);
  const finished = rows.filter(
    (r) => complete.has(r.id) && active.has(r.client!) && !r.data.archived,
  );
  const production = finished.filter((r) =>
    r.data.completed?.startsWith(month),
  );
  const unpublished = finished.filter((r) => !published.has(r.id));
  const pending = rows.filter(
    (r) =>
      r.kind === "Content" &&
      !r.data.archived &&
      active.has(r.client!) &&
      !cancelled.has(r.id) &&
      r.data.approval === "Pending",
  );
  const targets = (summary.targets || []).filter(
    (r: Data) => active.has(r.client) && r.data.month === month,
  );
  const last = JSON.parse(localStorage.recentClients || "[]") as string[];
  const order = (id: string) => (last.includes(id) ? last.indexOf(id) : 100);
  const owned = (client: string) =>
    clients.find((c) => c.id === client)?.data.name;
  const work = (items: Data[], empty: string) => (
    <>
      {items.length ? (
        items.map((e) => {
          const r = rows.find((r) => r.id === e.source);
          return (
            r && (
              <button key={e.id} className="workRow" onClick={() => view(r)}>
                <span>
                  {e.title}
                  <small>
                    {e.client ? owned(e.client) : "Personal"} · {e.label} ·{" "}
                    {taskTime(e.time)}
                  </small>
                </span>
              </button>
            )
          );
        })
      ) : (
        <p>{empty}</p>
      )}
    </>
  );
  const late = due.filter((e) => overdue(e, now));
  const weekStart = advance(
    date,
    "Daily",
    -((new Date(date).getUTCDay() + 6) % 7),
  );
  const works = rows.filter(
    (r) => r.kind === "Content" && !r.data.archived && active.has(r.client!),
  );
  const attached = new Set(files.map((f) => f.record));
  const noLinks = new Set(
    rows
      .filter(
        (r) =>
          r.kind === "Publication" &&
          !r.data.archived &&
          r.data.outcome === "Published" &&
          !r.data.url,
      )
      .map((r) => r.data.content),
  );
  const since = advance(date, "Daily", -29);
  const quiet = clients.filter(
    (c) =>
      !rows.some(
        (r) =>
          r.client === c.id &&
          !r.data.archived &&
          [
            r.updated,
            r.created,
            r.data.actual,
            r.data.completed,
            r.data.day,
          ].some((v) => v && v.slice(0, 10) >= since && v.slice(0, 10) <= date),
      ),
  );
  const recent = works
    .slice()
    .sort((a, b) =>
      (b.updated || b.created || "").localeCompare(
        a.updated || a.created || "",
      ),
    )
    .slice(0, 5);
  const groups: Record<string, Row[]> = {
    Yesterday: finished.filter(
      (r) => r.data.completed?.slice(0, 10) === advance(date, "Daily", -1),
    ),
    "This week": finished.filter(
      (r) =>
        r.data.completed?.slice(0, 10) >= weekStart &&
        r.data.completed?.slice(0, 10) <= date,
    ),
    ...(online
      ? { "Missing media": works.filter((r) => !attached.has(r.id)) }
      : {}),
    "Missing links": works.filter((r) => noLinks.has(r.id)),
    "Unknown work date": finished.filter((r) => !r.data.completed),
    "Inactive for 30 days": quiet,
    "Recently edited": recent,
  };
  const balances =
    Object.entries(summary.outstanding || {})
      .map(([code, v]) => money(Number(v), code))
      .join(" · ") || "—";
  const todayItems = due.filter(
    (e) => e.time.startsWith(date) && !overdue(e, now),
  );
  const [expanded, expand] = React.useState(false);
  const matches: Data[] =
    selected === "Today"
      ? todayItems
      : (groups[selected] ??
        (selected === "Completed this month"
          ? production
          : selected === "Completed without publication"
            ? unpublished
            : selected === "Overdue"
              ? late
              : selected === "Awaiting approval"
                ? pending
                : selected === "Delivered this month"
                  ? deliveries
                  : posts));
  return (
    <div className="workspace">
      <section>
        <small>
          {new Date(date).toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}{" "}
          · India
        </small>
        <button
          className="primary"
          onClick={() => (clients.length ? add("Content") : add("Client"))}
        >
          {clients.length ? "+ Add creative" : "+ New client"}
        </button>
      </section>
      <div className="numbers">
        {[
          [todayItems.length, "Today", "Calendar"],
          [late.length, "Overdue", "Calendar"],
          [pending.length, "Awaiting approval", "Content"],
          [production.length, "Completed this month", "Content"],
          ...(expanded
            ? [
                [
                  unpublished.length,
                  "Completed without publication",
                  "Content",
                ],
                [deliveries.length, "Delivered this month", "Analytics"],
                [posts.length, "Platform posts this month", "Analytics"],
              ]
            : []),
        ].map(([n, l, p]) => (
          <button
            key={l}
            aria-expanded={selected === l}
            onClick={() => choose(selected === l ? "" : String(l))}
          >
            <small>{l}</small>
            <strong>{n}</strong>
          </button>
        ))}
      </div>
      <button
        className="moreSummary"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        {expanded ? "Fewer insights" : "More insights"}
      </button>
      <section className="dailyTools" hidden={!expanded}>
        <button onClick={() => go("Billing", "")}>
          Outstanding · {balances}
        </button>
        {Object.entries(groups).map(([label, items]) => (
          <button
            key={label}
            aria-pressed={selected === label}
            onClick={() => choose(selected === label ? "" : label)}
          >
            {label} · {items.length}
          </button>
        ))}
      </section>
      {selected && (
        <article>
          <section>
            <h2>
              {selected} · {matches.length}
            </h2>
            <button onClick={() => choose("")}>Close</button>
          </section>
          {selected === "Overdue"
            ? [
                ["Work", late.filter((e) => e.kind !== "Billing")],
                ["Payments", late.filter((e) => e.kind === "Billing")],
              ].map(
                ([name, items]) =>
                  (items as Data[]).length > 0 && (
                    <div key={String(name)}>
                      <h3>{String(name)}</h3>
                      {work(items as Data[], "")}
                    </div>
                  ),
              )
            : matches.map((item) => (
                <button
                  className="workRow"
                  key={item.id}
                  onClick={() =>
                    view(rows.find((r) => r.id === (item.source || item.id))!)
                  }
                >
                  {item.title || item.data?.name} ·{" "}
                  {item.kind === "Client"
                    ? "Client"
                    : owned(item.client) || "Personal"}{" "}
                  · {item.label || item.data?.platform || item.data?.type}
                </button>
              ))}
          {!matches.length && <p>Nothing here yet.</p>}
        </article>
      )}
      <div className="columns dailyColumns">
        <div>
          <article>
            <section>
              <h2>Clients</h2>
              <button onClick={() => go("Client", "")}>All clients</button>
            </section>
            {clients
              .sort((a, b) => order(a.id) - order(b.id))
              .slice(0, 6)
              .map((c) => (
                <button
                  key={c.id}
                  className="workRow"
                  onClick={() => go("Client", c.id)}
                >
                  <Avatar client={c} />
                  <span>
                    {c.data.name}
                    <small>
                      {deliveries.filter((r: Data) => r.client === c.id).length}{" "}
                      delivered ·{" "}
                      {posts.filter((r: Data) => r.client === c.id).length}{" "}
                      posts this month
                    </small>
                  </span>
                  <span className="arrow">→</span>
                </button>
              ))}
            {!clients.length && (
              <p>Create your first client to start tracking work.</p>
            )}
          </article>

          <article>
            <h2>Monthly targets</h2>
            {!targets.length && <p>No targets set for {month}.</p>}
            {targets.map((t: Data) => (
              <p key={t.id}>
                {owned(t.client)} · {t.data.type} · {t.count}/{t.data.quantity}{" "}
                · {Math.max(0, t.data.quantity - t.count)} remaining{" "}
                <progress max={t.data.quantity || 1} value={t.count} />
              </p>
            ))}
          </article>
        </div>
        <div>
          <article>
            <h2>Today</h2>
            {work(
              due.filter((e) => e.time.startsWith(date) && !overdue(e, now)),
              "Nothing scheduled today.",
            )}
          </article>

          <article>
            <h2>Next 7 days</h2>
            {work(
              due.filter(
                (e) =>
                  e.time.slice(0, 10) > date &&
                  e.time.slice(0, 10) <= advance(date, "Daily", 7),
              ),
              "No upcoming dates.",
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
