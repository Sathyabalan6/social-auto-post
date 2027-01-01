import React, { useState } from "react";
import type { Row, Data } from "./main";
import { creativeState, taskTime } from "./taskDisplay";
import { today } from "./Agenda";
import { advance } from "./schedule";

export const roles = ["assignee", "designer", "editor", "writer", "reviewer"];
export function Assignment({
  history,
  row,
  rows,
  change,
}: {
  history: (path: string) => Promise<Data[]>;
  row: Row;
  rows: Row[];
  change: (k: string, v: any) => void;
}) {
  const d = row.data,
    creative = row.kind === "Content";
  const [versions, loadVersions] = useState<Data[]>([]),
    [message, status] = useState("");
  const [note, setNote] = useState("");
  const members = rows.filter((x) => x.kind === "Member");
  const select = (key: string, label: string, items: Row[]) => (
    <label key={key}>
      {label}
      <select
        value={d[key] || ""}
        onChange={(e) => change(key, e.target.value || undefined)}
      >
        <option value="">None</option>
        {items
          .filter((x) => !x.data.archived || x.id === d[key])
          .map((x) => (
            <option key={x.id} value={x.id}>
              {x.data.name}
              {x.data.role ? " · " + x.data.role : ""}
              {x.data.archived ? " (archived)" : ""}
            </option>
          ))}
      </select>
    </label>
  );
  return (
    <details className="teamFields">
      <summary>
        {members.find((m) => m.id === d.assignee)?.data.name || "Assignment"} ·{" "}
        {creative ? "Production & revisions" : "Priority & repeat"}
      </summary>
      {row.client &&
        members.length > 0 &&
        (creative ? roles : ["assignee"]).map((key) =>
          select(
            key,
            key === "assignee"
              ? "Assigned to"
              : key[0].toUpperCase() + key.slice(1),
            members,
          ),
        )}
      {!row.client && <small>Choose a client to assign team work.</small>}
      <label>
        Priority
        <select
          value={d.priority || "Normal"}
          onChange={(e) => change("priority", e.target.value)}
        >
          {["Low", "Normal", "High", "Urgent"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Work started
        <input
          type="date"
          max={today().slice(0, 10)}
          value={d.started || ""}
          onChange={(e) => change("started", e.target.value || undefined)}
        />
      </label>
      {creative && d.approval === "Pending" && (
        <label>
          Approval requested
          <input
            type="date"
            max={today().slice(0, 10)}
            value={d.approvalRequested || ""}
            onChange={(e) =>
              change("approvalRequested", e.target.value || undefined)
            }
          />
        </label>
      )}
      {row.version > 0 && (
        <details
          onToggle={async (e) => {
            if (e.currentTarget.open && !versions.length) {
              status("Loading…");
              try {
                loadVersions(await history("work-history/" + row.id));
                status("");
              } catch {
                status("Reconnect to view saved versions.");
              }
            }
          }}
        >
          <summary>Saved versions</summary>
          {message}
          {versions.map((v) => (
            <details key={v.version}>
              <summary>
                v{v.version} ·{" "}
                {new Date(v.stamp).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </summary>
              {Object.entries(v.data).map(([key, value]) => (
                <p key={key}>
                  <strong>{key}</strong>{" "}
                  {typeof value === "object"
                    ? JSON.stringify(value)
                    : rows.find((x) => x.id === value)?.data.name ||
                      String(value)}
                </p>
              ))}
            </details>
          ))}
        </details>
      )}
      {creative ? (
        <>
          <strong>Revisions ({d.revisions?.length || 0})</strong>
          {d.revisions?.map((v: Data, i: number) => (
            <p key={i}>
              {v.day} · {v.note}
            </p>
          ))}
          <label>
            Revision note
            <textarea value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={!note.trim()}
            onClick={() => {
              change("revisions", [
                ...(d.revisions || []),
                { day: today().slice(0, 10), note: note.trim() },
              ]);
              setNote("");
            }}
          >
            Add revision to draft
          </button>
        </>
      ) : (
        <>
          {row.client &&
            select(
              "content",
              "Linked creative",
              rows.filter(
                (x) => x.client === row.client && x.kind === "Content",
              ),
            )}
          {select(
            "dependsOn",
            "Depends on",
            rows.filter(
              (x) =>
                x.client === row.client && x.kind === "Task" && x.id !== row.id,
            ),
          )}
          {row.client && (
            <label>
              Repeat
              <select
                value={d.repeat || ""}
                onChange={(e) => change("repeat", e.target.value || undefined)}
              >
                <option value="">Never</option>
                {["Daily", "Weekly", "Monthly"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <small>After completion, create the next task from Team.</small>
            </label>
          )}
        </>
      )}
    </details>
  );
}

export function Team({
  performance,
  blocked,
  apply,
  rows,
  edit,
  query,
  add,
}: {
  rows: Row[];
  performance: boolean;
  blocked: boolean;
  apply: (body: Data) => Promise<boolean>;
  edit: (r: Row) => void;
  query: string;
  add: (kind: string, data: Data, owner?: string) => void;
}) {
  const [picked, pick] = useState<string[]>([]),
    [lead, setLead] = useState("");
  const [who, setWho] = useState(""),
    [filter, setFilter] = useState("Open");
  const { closed, cancelled } = creativeState(rows);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const now = today(),
    day = now.slice(0, 10);
  const all = rows.filter(
    (r) =>
      ["Content", "Task"].includes(r.kind) &&
      r.client &&
      !byId.get(r.client)?.data.archived &&
      !r.data.archived &&
      !cancelled.has(r.id),
  );
  const members = rows.filter(
    (r) =>
      r.kind === "Member" &&
      (!r.data.archived ||
        all.some((x) => roles.some((k) => x.data[k] === r.id))),
  );
  const late = (r: Row) => !closed(r) && r.data.planned && r.data.planned < now;
  const assigned = (r: Row, id: string) =>
    !id ||
    (id === "-" ? !r.data.assignee : roles.some((k) => r.data[k] === id));
  const work = all.filter((r) => assigned(r, who));
  const visible = work
    .filter((r) => {
      const d = r.data;
      if (
        ![
          d.name,
          byId.get(r.client!)?.data.name,
          ...roles.map((k) => byId.get(d[k])?.data.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        return false;
      if (filter === "Completed") return closed(r);
      if (filter === "Approval") return d.approval === "Pending";
      if (closed(r)) return false;
      if (filter === "Overdue") return late(r);
      if (filter === "Open") return true;
      const date = d.planned?.slice(0, 10);
      return filter === "Next 7 days"
        ? date >= day && date < advance(day, "Daily", 7)
        : date === (filter === "Today" ? day : advance(day, "Daily", 1));
    })
    .sort((a, b) =>
      (a.data.planned || "z").localeCompare(b.data.planned || "z"),
    );
  const completed = work.filter(closed),
    timed = completed.filter((r) => r.data.completed && r.data.planned);
  const onTime = timed.filter(({ data: d }) =>
    d.completed.length === 10
      ? d.completed <= d.planned.slice(0, 10)
      : d.completed <= d.planned,
  );
  const spans = completed
    .filter(
      (r) =>
        r.data.started &&
        r.data.completed &&
        r.data.completed.slice(0, 10) >= r.data.started,
    )
    .map(
      (r) =>
        (Date.parse(r.data.completed.slice(0, 10)) -
          Date.parse(r.data.started)) /
        86400000,
    );
  const [month, setMonth] = useState(day.slice(0, 7));
  const items = visible
    .filter((r) => picked.includes(r.id) && !closed(r))
    .map(({ id, version }) => ({ id, version }));
  async function batch(complete: boolean) {
    if (
      !confirm(
        (complete ? "Mark complete today" : "Change lead") +
          " for " +
          items.length +
          " selected items?",
      )
    )
      return;
    if (
      await apply({ items, ...(complete ? { complete } : { assignee: lead }) })
    )
      pick([]);
  }
  return (
    <section className="teamBoard">
      <h2 className="sr">{performance ? "Performance" : "Workload"}</h2>
      <div className="teamChoices">
        {[
          ["", "Everyone"],
          ["-", "No lead"],
          ...members.map((m) => [
            m.id,
            m.data.name + (m.data.archived ? " (archived)" : ""),
          ]),
        ].map(([id, name]) => {
          const open = all.filter((x) => assigned(x, id) && !closed(x));
          return (
            <button
              key={id}
              aria-pressed={who === id}
              onClick={() => setWho(id)}
            >
              {byId.has(id) && (
                <span className="personInitials" aria-hidden="true">
                  {name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part: string) => part[0])
                    .join("")
                    .toUpperCase()}
                </span>
              )}
              {name}
              <small>
                {byId.get(id)?.data.availability &&
                  byId.get(id)?.data.availability + " · "}
                {open.length} open · {open.filter(late).length} overdue
              </small>
            </button>
          );
        })}
      </div>
      {performance ? (
        <article className="performance">
          <h2>Performance · all dates</h2>
          <p>
            {work.length} assignments · {completed.length} finished ·{" "}
            {onTime.length}/{timed.length} on time with known dates ·{" "}
            {work.reduce((n, r) => n + (r.data.revisions?.length || 0), 0)}{" "}
            revisions
          </p>
          <p>
            Average turnaround ·{" "}
            {spans.length
              ? (spans.reduce((a, b) => a + b, 0) / spans.length).toFixed(1) +
                " days (" +
                spans.length +
                " dated items)"
              : "No start and end dates"}
          </p>
          <label>
            Production month
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          {rows
            .filter(
              (c) => c.kind === "Client" && work.some((x) => x.client === c.id),
            )
            .map((c) => (
              <p key={c.id}>
                {c.data.name} ·{" "}
                {work.filter((x) => x.client === c.id && !closed(x)).length}{" "}
                open now ·{" "}
                {
                  completed.filter(
                    (x) =>
                      x.client === c.id &&
                      x.kind === "Content" &&
                      month &&
                      x.data.completed?.startsWith(month),
                  ).length
                }{" "}
                creatives finished in {month || "—"}
              </p>
            ))}
          <small>Includes all roles. Date-only completions count by day.</small>
        </article>
      ) : (
        <>
          <div className="teamChoices">
            {[
              "Open",
              "Today",
              "Tomorrow",
              "Next 7 days",
              "Overdue",
              "Approval",
              "Completed",
            ].map((v) => (
              <button
                key={v}
                aria-pressed={v === filter}
                onClick={() => setFilter(v)}
              >
                {v}
              </button>
            ))}
          </div>
          {items.length > 0 && (
            <div className="teamChoices">
              <strong>{items.length} selected</strong>
              <select
                aria-label="New lead"
                value={lead}
                onChange={(e) => setLead(e.target.value)}
              >
                <option value="">Choose lead</option>
                {members
                  .filter((m) => !m.data.archived)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.data.name}
                    </option>
                  ))}
              </select>
              <button disabled={blocked || !lead} onClick={() => batch(false)}>
                Assign
              </button>
              <button disabled={blocked} onClick={() => batch(true)}>
                Complete today
              </button>
              <button onClick={() => pick([])}>Clear selection</button>
            </div>
          )}
          {!visible.length && <p>No matching work.</p>}
          {visible.map((r) => {
            const d = r.data,
              next = advance(d.planned || d.completed, d.repeat, 1);
            return (
              <div className="teamItem" key={r.id}>
                {!closed(r) && (
                  <input
                    type="checkbox"
                    aria-label={"Select " + d.name}
                    checked={picked.includes(r.id)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...picked, r.id]
                          : picked.filter((v) => v !== r.id),
                      )
                    }
                  />
                )}
                <button className="teamLine" onClick={() => edit(r)}>
                  {d.approval === "Pending" &&
                    d.approvalRequested &&
                    d.approvalRequested <= day &&
                    "Approval pending " +
                      (Date.parse(day) - Date.parse(d.approvalRequested)) /
                        86400000 +
                      " days · "}
                  <strong>{d.name}</strong> {byId.get(r.client!)?.data.name} ·{" "}
                  {byId.get(d.assignee)?.data.name || "No lead"} ·{" "}
                  {d.priority || "Normal"} ·{" "}
                  <time>
                    {closed(r)
                      ? d.completed
                        ? d.completed.length === 10
                          ? new Date(d.completed).toLocaleDateString("en-IN", {
                              dateStyle: "medium",
                              timeZone: "UTC",
                            })
                          : taskTime(d.completed)
                        : "Finished"
                      : d.planned
                        ? taskTime(d.planned)
                        : "No deadline"}
                  </time>{" "}
                  {late(r) && " · Overdue"}{" "}
                  {d.dependsOn &&
                    !byId.get(d.dependsOn)?.data.completed &&
                    " · Waiting on " + byId.get(d.dependsOn)?.data.name}
                </button>
                {d.repeat &&
                  d.completed &&
                  next &&
                  !all.some(
                    (x) =>
                      x.data.source === r.id &&
                      x.kind === "Task" &&
                      x.data.planned === next,
                  ) && (
                    <button
                      onClick={() =>
                        add(
                          "Task",
                          {
                            ...d,
                            source: r.id,
                            started: undefined,
                            completed: undefined,
                            planned: next,
                            dependsOn: undefined,
                            checklist: d.checklist?.map((x: Data) => ({
                              ...x,
                              done: false,
                            })),
                          },
                          r.client!,
                        )
                      }
                    >
                      Create next · {next.slice(0, 10)}
                    </button>
                  )}
              </div>
            );
          })}
          <details>
            <summary>Reuse task checklists</summary>
            {all
              .filter((x) => x.kind === "Task" && x.data.checklist)
              .map((x) => (
                <button
                  key={x.id}
                  onClick={() =>
                    add(
                      "Task",
                      {
                        name: x.data.name,
                        description: x.data.description,
                        checklist: x.data.checklist.map((v: Data) => ({
                          ...v,
                          done: false,
                        })),
                      },
                      x.client!,
                    )
                  }
                >
                  {byId.get(x.client!)?.data.name} · {x.data.name}
                </button>
              ))}
          </details>
        </>
      )}
    </section>
  );
}
