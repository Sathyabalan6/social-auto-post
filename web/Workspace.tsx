import { creativeState } from "./taskDisplay";
import { coverFile } from "./media";
import { taskTime } from "./taskDisplay";
import { ContactActions, BrandCard } from "./ClientTools";
import { ProfileList } from "./SocialProfiles";
import React from "react";
import { Account, ledger, money } from "./Payments";
import { today } from "./Agenda";
import type { Row, Data } from "./main";
export const sections: Record<string, string[]> = {
  Dashboard: ["Dashboard"],
  Clients: [
    "Client",
    "ClientSettings",
    "Timeline",
    "Contract",
    "Target",
    "Campaign",
  ],
  Calendar: ["Calendar", "Festival"],
  Creatives: ["Content", "Media", "Publication"],
  Team: ["Member"],
  Tasks: ["Task", "Note", "Reminder"],
  Payments: ["Billing", "Payment"],
  Reports: ["Analytics", "Metric"],
  Settings: ["Workflow", "Import"],
};
export const clientPages = ["Client", "Content", "Calendar", "Task", "Billing"];
export const title = (p: string) =>
  (
    ({
      Client: "Overview",
      Content: "Creatives",
      Media: "Creatives",
      ClientSettings: "Client settings",
      Import: "Advanced",
      Analytics: "Reports",
      Billing: "Payments",
      Note: "Notes",
      Task: "Tasks",
      Reminder: "Reminders",
      Campaign: "Campaigns",
      Contract: "Contracts",
      Target: "Targets",
      Metric: "Metrics",
      Payment: "Payments",
      Publication: "Publications",
    }) as Record<string, string>
  )[p] || p;
type Props = {
  client: Row;
  rows: Row[];
  files: Data[];
  summary: Data;
  go: (p: string, c?: string, group?: string) => void;
  edit: (r: Row) => void;
  view: (r: Row) => void;
  add: (p: string) => void;
};
export function Avatar({ client }: { client: Row }) {
  const d = client.data;
  return d.logo ? (
    <img className="avatar" src={d.logo} alt="" />
  ) : (
    <span className="avatar" style={{ background: d.color || "var(--blue)" }}>
      {d.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s: string) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Directory({
  list,
  rows,
  go,
  arch,
  archive,
}: {
  list: Row[];
  rows: Row[];
  go: Props["go"];
  arch: boolean;
  archive: (v: boolean) => void;
}) {
  const { closed } = creativeState(rows);
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={arch}
          onChange={(e) => archive(e.target.checked)}
        />{" "}
        Archived clients
      </label>
      <div className="grid">
        {list.map((c) => {
          const owned = rows.filter(
            (r) => r.client === c.id && !r.data.archived,
          );
          const totals = new Map<string, number>();
          for (const b of ledger(owned, c.id).dues)
            totals.set(
              b.data.currency,
              (totals.get(b.data.currency) || 0) + b.balance,
            );
          const next = owned
            .filter(
              (w) => w.data.planned && !closed(w) && w.data.planned >= today(),
            )
            .sort((a, b) => a.data.planned.localeCompare(b.data.planned))[0];
          return (
            <a
              className="clientTile"
              key={c.id}
              href={"#" + c.id + "/Client"}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  go("Client", c.id);
                }
              }}
            >
              <Avatar client={c} />
              <h2>{c.data.name}</h2>
              <p>{c.data.industry || c.data.contact}</p>
              <small>
                {owned.filter((r) => r.kind === "Content").length} creatives ·{" "}
                {
                  owned.filter(
                    (r) =>
                      r.kind === "Publication" &&
                      r.data.outcome === "Published" &&
                      owned.some(
                        (w) => w.kind === "Content" && w.id === r.data.content,
                      ),
                  ).length
                }{" "}
                publications
              </small>
              <small>
                {arch
                  ? "Archived"
                  : totals.size
                    ? "Outstanding · " +
                      Array.from(totals, ([code, n]) => money(n, code)).join(
                        " + ",
                      )
                    : "No outstanding balance"}
              </small>
              {next && (
                <small>
                  Next · {next.data.name} · {taskTime(next.data.planned)}
                </small>
              )}
              <span>Open workspace →</span>
            </a>
          );
        })}
      </div>
      {!list.length && (
        <p>
          {arch
            ? "No archived clients."
            : "No matching clients. Add a client or clear the search."}
        </p>
      )}
    </>
  );
}
export function Workspace({
  client,
  rows,
  files,
  summary,
  go,
  edit,
  view,
  add,
  archive,
  settings,
}: { archive: () => void; settings: boolean } & Props) {
  const d = client.data;
  if (settings)
    return (
      <div className="workspace">
        <section>
          <h2>Client settings</h2>
          <button className="primary" onClick={() => edit(client)}>
            Edit profile
          </button>
        </section>
        <div className="columns clientColumns">
          <div>
            <article className="clientContact">
              <h2>Client details</h2>
              <ContactActions data={d} />
              {[
                "industry",
                "contact",
                "phone",
                "email",
                "website",
                "description",
                "services",
              ].map(
                (k) =>
                  d[k] && (
                    <p key={k}>
                      <small>{k[0].toUpperCase() + k.slice(1)}</small>
                      <br />
                      {String(d[k])
                        .split("\n")
                        .map((v, i) => (
                          <span key={i}>
                            {/^https?:\/\/\S+$/.test(v) ? (
                              <a href={v} target="_blank" rel="noreferrer">
                                {v}
                              </a>
                            ) : (
                              v
                            )}
                            <br />
                          </span>
                        ))}
                    </p>
                  ),
              )}
            </article>
            <article className="clientNetworks">
              <ProfileList text={d.handles} edit={() => edit(client)} />
            </article>
          </div>
          <div>
            <BrandCard data={d} edit={() => edit(client)} />
            <button onClick={archive}>
              {d.archived ? "Restore client" : "Archive client"}
            </button>
          </div>
        </div>
      </div>
    );
  const local = rows.filter((r) => r.client === client.id && !r.data.archived);
  const works = local.filter((r) => r.kind === "Content");
  const links = local.filter(
    (r) =>
      r.kind === "Publication" &&
      r.data.outcome === "Published" &&
      works.some((w) => w.id === r.data.content),
  );
  const ids = new Set(links.map((r) => r.data.content));
  const assets = files.filter((f) => f.client === client.id);
  const targets = (summary.targets || []).filter(
    (t: Data) => t.client === client.id && t.data.month === today().slice(0, 7),
  );
  const recent = works
    .map((r) => ({
      r,
      day:
        links
          .filter((l) => l.data.content === r.id)
          .map((l) => l.data.actual)
          .sort()
          .at(-1) || "",
    }))
    .sort((a, b) =>
      (b.day || b.r.data.completed || b.r.created || "").localeCompare(
        a.day || a.r.data.completed || a.r.created || "",
      ),
    );
  const { closed, complete } = creativeState(rows);
  const tasks = local
    .filter(
      (r) =>
        r.kind !== "Reminder" && r.data.planned && !closed(r) && !ids.has(r.id),
    )
    .sort((a, b) => a.data.planned.localeCompare(b.data.planned));
  return (
    <div className="workspace">
      <section>
        <h2>Overview</h2>

        <button className="primary" onClick={() => add("Content")}>
          + Add creative
        </button>
      </section>
      <div className="numbers">
        {[
          [works.length, "Creatives", "Content"],
          [
            works.filter((r) => complete.has(r.id)).length,
            "Completed creatives",
            "Content",
            "completed",
          ],
          [ids.size, "Published creatives", "Content", "published"],
          [links.length, "Platform posts", "Publication", "published"],
          [assets.length, "Media files", "Media"],
        ].map(([value, label, p, group]) => (
          <button
            key={label}
            onClick={() => go(String(p), client.id, group ? String(group) : "")}
          >
            <small>{label}</small>
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      <div className="columns clientColumns">
        <div>
          {" "}
          <article>
            <Account rows={rows} client={client.id} />
            {!d.archived && (
              <button className="primary" onClick={() => add("Payment")}>
                Record payment
              </button>
            )}
            <button onClick={() => go("Contract")}>Contracts</button>{" "}
            <button onClick={() => go("Billing")}>Payment history</button>
          </article>
          <article>
            <section>
              <h2>Recent creatives</h2>
              <button onClick={() => go("Content")}>View all</button>
            </section>
            {!recent.length && <p>No creatives yet.</p>}
            {recent.slice(0, 5).map(({ r, day }) => {
              const f = coverFile(assets, r);
              return (
                <button key={r.id} className="workRow" onClick={() => view(r)}>
                  {f ? (
                    <img alt="" src={"/api/files/" + f.id + "?preview=1"} />
                  ) : (
                    <span className="missing">{r.data.type}</span>
                  )}
                  <span>
                    {r.data.name}
                    <small>
                      {complete.has(r.id) ? "Completed · " : ""}
                      {!f ? "No local media · " : ""}
                      {links.some((l) => l.data.content === r.id && !l.data.url)
                        ? "Link missing · "
                        : ""}
                      {day
                        ? day.slice(0, 10) +
                          " · " +
                          links
                            .filter((l) => l.data.content === r.id)
                            .map((l) => l.data.platform)
                            .join(" / ")
                        : (r.data.completed
                            ? r.data.completed.slice(0, 10) + " · "
                            : "") + "No publication recorded"}
                    </small>
                  </span>
                </button>
              );
            })}
          </article>
          <article>
            <section>
              <h2>Work due</h2>
              {!d.archived && (
                <button onClick={() => add("Task")}>+ Task</button>
              )}
              <button onClick={() => go("Calendar")}>Calendar</button>
            </section>
            {!tasks.length && <p>No outstanding scheduled work.</p>}
            {tasks.slice(0, 5).map((r) => (
              <button key={r.id} className="workRow" onClick={() => view(r)}>
                {r.data.name} ·{" "}
                {r.kind === "Task"
                  ? taskTime(r.data.planned)
                  : r.data.planned.replace("T", " ")}
              </button>
            ))}
          </article>
        </div>
        <div>
          <article>
            <h2>Monthly targets</h2>
            {targets.length === 0 && (
              <p>No targets set for {today().slice(0, 7)}.</p>
            )}
            {targets.map((t: Data) => (
              <p key={t.id}>
                {t.data.type} · {t.count}/{t.data.quantity} ·{" "}
                {Math.max(0, t.data.quantity - t.count)} remaining{" "}
                <progress max={t.data.quantity || 1} value={t.count} />
              </p>
            ))}
            <button onClick={() => go("Target")}>Manage targets</button>
          </article>
        </div>
      </div>
    </div>
  );
}
