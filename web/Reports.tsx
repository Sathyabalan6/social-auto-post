import { overdue } from "./taskDisplay";
import { Backups } from "./Backups";
import { coverFile } from "./media";
import React, { useState, useEffect } from "react";
import { today } from "./Agenda";
import Papa from "papaparse";
type R = Record<string, any>;
type Props = {
  blocked?: boolean;
  api: (p: string, b?: R) => Promise<any>;
  rows: R[];
  scope: string;
  files: R[];
  events: R[];
  load: () => Promise<void>;
};
const amount = (a: R) =>
  Object.entries(a)
    .map(([k, v]) => k + " " + (v / 100).toFixed(2))
    .join(" · ") || "None";
export function Reports({ api, rows, scope, files, events }: Props) {
  const defaults = [
    "Active clients",
    "Planned",
    "Delivered",
    "Platform publications",
    "Pending approval now",
    "Overdue now",
    "Active campaigns",
    "Campaign budgets",
  ];
  const [order, reorder] = useState<string[]>(
    () => JSON.parse(localStorage.widgets || "null") || defaults,
  );
  const [hidden, hide] = useState<string[]>(() =>
    JSON.parse(localStorage.hiddenWidgets || "[]"),
  );
  useEffect(() => {
    localStorage.widgets = JSON.stringify(order);
    localStorage.hiddenWidgets = JSON.stringify(hidden);
  }, [hidden, order]);
  const [from, start] = useState(today().slice(0, 7) + "-01"),
    [to, end] = useState(today().slice(0, 10)),
    [type, filter] = useState(""),
    [billing, include] = useState(false),
    [report, set] = useState<R>(),
    [error, err] = useState("");
  useEffect(() => {
    let live = true;
    set(undefined);
    err("");
    if (!from || !to || to < from) {
      err("Check date range");
      return;
    }
    api("report?" + new URLSearchParams({ from, to, type, client: scope }))
      .then((r) => live && set(r))
      .catch((e) => live && err(e.message));
    return () => {
      live = false;
    };
  }, [from, to, type, scope, rows]);
  const name = (id: string) => rows.find((r) => r.id === id)?.data.name;
  const delivered: R[] = report?.delivered || [];
  const months: string[] = [];
  if (report) {
    let start = Date.parse(from.slice(0, 7) + "-01");
    while (start <= Date.parse(to) && months.length < 120) {
      const date = new Date(start);
      months.push(date.toISOString().slice(0, 7));
      start = date.setUTCMonth(date.getUTCMonth() + 1);
    }
  }
  const late = events.filter(
    (e) =>
      overdue(e, today()) &&
      (!scope || scope === e.client) &&
      (!type || type.toLowerCase() === String(e.type).toLowerCase()),
  );
  const details: Record<string, R[]> = report
    ? {
        "Active clients": report.clients,
        Planned: report.planned,
        Delivered: delivered,
        "Platform publications": report.publications,
        "Pending approval now": report.pending,
        "Overdue now": late,
        "Active campaigns": report.active,
        "Campaign budgets": report.active,
      }
    : {};
  useEffect(() => {
    filter("");
    include(false);
  }, [scope]);

  const trends = (quarter: boolean) =>
    Array.from(
      new Set(
        months.map((m) =>
          quarter
            ? m.slice(0, 4) + " Q" + Math.ceil(Number(m.slice(5)) / 3)
            : m,
        ),
      ),
    ).map((label) => (
      <p key={label}>
        {label} ·{" "}
        {
          delivered.filter(
            (r) =>
              (quarter
                ? r.delivered.slice(0, 4) +
                  " Q" +
                  Math.ceil(Number(r.delivered.slice(5, 7)) / 3)
                : r.delivered.slice(0, 7)) === label,
          ).length
        }
      </p>
    ));
  return (
    <>
      <section className="controls">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Through
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <select
          aria-label="Content type"
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All creative types</option>
          {Array.from(
            new Set(
              rows
                .filter(
                  (r) =>
                    r.kind === "Content" &&
                    !r.data.archived &&
                    (!scope || r.client === scope),
                )
                .map((r) => r.data.type),
            ),
          ).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={billing}
            onChange={(e) => include(e.target.checked)}
          />
          Include billing
        </label>
        <button
          disabled={!report}
          className="primary"
          onClick={() => window.print()}
        >
          Print / Save PDF
        </button>
      </section>
      <p className="controls">
        Print preview · {name(scope) || "All clients"} · {from} – {to} · Billing{" "}
        {billing ? "included" : "excluded"}
      </p>
      <details className="controls">
        <summary>Arrange report cards</summary>
        {order.map((key, i) => (
          <section key={key}>
            <label>
              <input
                type="checkbox"
                checked={!hidden.includes(key)}
                onChange={() =>
                  hide(
                    hidden.includes(key)
                      ? hidden.filter((k) => k !== key)
                      : hidden.concat(key),
                  )
                }
              />
              {key}
            </label>
            <button
              disabled={!i}
              onClick={() => {
                const a = [...order];
                a.splice(i, 1);
                a.splice(i - 1, 0, key);
                reorder(a);
              }}
            >
              Move up
            </button>
          </section>
        ))}
      </details>
      {error}
      {report && (
        <div className="report">
          <small>SocialPulse / Marketing operations</small>
          <h1>{scope ? name(scope) : "All clients"} · Progress report</h1>
          <p>
            {name(scope) || "All clients"} · {from} through {to} ·{" "}
            {type || "All creative types"}
          </p>
          <div className="grid">
            {Object.entries({
              "Active clients": report.clients.length,
              Planned: report.planned.length,
              Delivered: delivered.length,
              "Platform publications": report.publications.length,
              "Pending approval now": report.pending.length,
              "Overdue now": late.length,
              "Active campaigns": report.active.length,
              "Campaign budgets": amount(report.budgets),
            })
              .filter(([k]) => !hidden.includes(k))
              .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
              .map(([k, v]) => (
                <article key={k}>
                  <small>{k}</small>
                  <small className="periodLabel">
                    {k.endsWith("now") || k === "Active clients"
                      ? "As of today"
                      : "Selected period"}
                  </small>
                  <h2>{v}</h2>
                  {details[k]?.length > 0 && (
                    <details className="controls">
                      <summary>View records</summary>
                      {details[k].map((r) => (
                        <p key={r.id}>
                          {r.data?.name || r.title} ·{" "}
                          {name(r.client) || r.label || r.kind}
                        </p>
                      ))}
                    </details>
                  )}
                </article>
              ))}
          </div>
          <h2>Client deliveries</h2>
          <p>
            Each creative counts once on its first published date. Platform
            posts count separately on their actual dates.
          </p>
          {report.clients.map((c: R) => {
            const items = delivered.filter((r) => r.client === c.id);
            return (
              <p key={c.id}>
                {c.data.name} · {items.length} delivered ·{" "}
                {report.publications.filter((p: R) => p.client === c.id).length}{" "}
                platform posts{" "}
                <progress value={items.length} max={delivered.length || 1} />{" "}
                {Array.from(new Set(items.map((i) => i.data.type)))
                  .map(
                    (k) =>
                      k + " " + items.filter((i) => i.data.type === k).length,
                  )
                  .join(" · ")}
              </p>
            );
          })}
          <h2>Monthly targets · full months</h2>
          {report.targets
            .filter(
              (r: R) =>
                r.data.month >= from.slice(0, 7) &&
                r.data.month <= to.slice(0, 7),
            )
            .map((r: R) => (
              <p key={r.id}>
                {name(r.client)} · {r.data.month} · {r.data.type} {r.count}/
                {r.data.quantity} ·{" "}
                {r.percent == null ? "N/A" : r.percent + "%"}{" "}
                <progress value={r.count} max={r.data.quantity || 1} />
              </p>
            ))}
          <h2>Delivery trends</h2>
          {months.length === 120 && <small>Showing the first 120 months</small>}
          {trends(false)}
          {trends(true)}
          <h2>Performance snapshots</h2>
          {report.metrics.length === 0 && <p>No measurements</p>}
          {report.metrics.map(({ id, client, data: d }: R) => {
            const previous = rows
              .filter(
                (r) =>
                  r.kind === "Metric" &&
                  r.client === client &&
                  !r.data.archived &&
                  r.data.content === d.content &&
                  r.data.platform?.toLowerCase() ===
                    d.platform?.toLowerCase() &&
                  r.data.day < d.day,
              )
              .sort((a, b) => b.data.day.localeCompare(a.data.day))[0]?.data;
            return (
              <p key={id}>
                {d.day} · {name(d.content)} · {d.platform} · {d.provenance}
                <br />
                {[
                  "views",
                  "reach",
                  "likes",
                  "shares",
                  "impressions",
                  "reposts",
                  "replies",
                ]
                  .map(
                    (k) =>
                      k +
                      " " +
                      (d[k] ?? "N/A") +
                      (previous?.[k] != null && d[k] != null
                        ? " (" +
                          (d[k] > previous[k] ? "+" : "") +
                          (d[k] - previous[k]) +
                          ")"
                        : ""),
                  )
                  .join(" · ")}
                {previous && <small> Changes from {previous.day}</small>}
              </p>
            );
          })}
          <h2>Contract renewals</h2>
          {report.renewals.map((r: R) => (
            <p key={r.id}>
              {name(r.client)} · {r.data.renewal}
            </p>
          ))}
          {billing && (
            <>
              <h2>Received in period · {amount(report.received)}</h2>
              <h2>Current outstanding · {amount(report.outstanding)}</h2>
            </>
          )}
          <h2>Recent deliveries</h2>
          <div className="grid">
            {[...delivered]
              .sort((a, b) => b.delivered.localeCompare(a.delivered))
              .slice(0, 6)
              .map((r) => {
                const f = coverFile(files, r);
                return (
                  <article key={r.id}>
                    {f && (
                      <img
                        width="100%"
                        src={"/api/files/" + f.id + "?preview=1"}
                      />
                    )}{" "}
                    {r.data.name} · {r.delivered.slice(0, 10)}
                  </article>
                );
              })}
          </div>
        </div>
      )}
    </>
  );
}
export function Importer({ api, rows, load, blocked }: Props) {
  const [items, preview] = useState<R[]>([]),
    [offset, setOffset] = useState(0),
    [error, err] = useState("");
  async function check(file?: File) {
    preview([]);
    err("");
    if (!file) return;
    try {
      if (file.size > 6 * 1024 * 1024)
        throw Error(
          "Maximum import size 6 MB. Split the file into smaller batches.",
        );
      let batch: R[];
      const header = file.name.endsWith(".json") ? 0 : 1;
      setOffset(header);
      if (file.name.endsWith(".json"))
        batch = JSON.parse(await file.text()).map((r: R) => ({
          ...r,
          op: crypto.randomUUID(),
          version: 0,
        }));
      else {
        const table = file.name.endsWith(".xlsx")
          ? await (await import("read-excel-file")).default(file)
          : Papa.parse<string[]>(await file.text(), { skipEmptyLines: true })
              .data;
        const [keys, ...body] = table;
        batch = body.map((line, index) => {
          const entry = Object.fromEntries(
            keys.map((k, i) => [String(k).trim(), line[i]]),
          );
          const { client, content, platform, day, provenance } = entry;
          const data: R = {
            name: String(platform) + " performance",
            content,
            platform,
            day: day instanceof Date ? day.toISOString().slice(0, 10) : day,
            provenance,
          };
          for (const k of [
            "views",
            "reach",
            "likes",
            "shares",
            "impressions",
            "replies",
            "reposts",
          ]) {
            const raw = String(entry[k] ?? "").trim();
            if (
              raw &&
              (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)))
            )
              throw Error(
                "Row " +
                  (index + 2) +
                  " · " +
                  k +
                  " must be a whole number or blank.",
              );
            data[k] = raw ? Number(raw) : null;
          }
          return {
            id: crypto.randomUUID(),
            op: crypto.randomUUID(),
            version: 0,
            kind: "Metric",
            client,
            data,
          };
        });
      }
      if (batch.length > 500 || !batch.length)
        throw Error("Choose 1–500 new records per batch.");
      if (new Blob([JSON.stringify(batch)]).size > 6.9 * 1024 * 1024)
        throw Error("Expanded data exceeds the batch limit. Split the file.");
      const res = await api("import", { items: batch });
      if (res.errors.length)
        throw Error(
          batch.length -
            res.errors.length +
            " valid · " +
            res.errors.length +
            " invalid\n" +
            res.errors
              .map((e: R) => "Row " + (e.row + header) + " · " + e.message)
              .join("\n"),
        );
      preview(batch);
    } catch (e) {
      err((e as Error).message);
    }
  }
  return (
    <article>
      <Backups api={api} blocked={!!blocked} />
      <h2>Export records</h2>
      <button
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(rows)], { type: "application/json" }),
          );
          a.download = "private-records.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Export all private records (JSON)
      </button>
      <h2>Import new records</h2>
      <p>6 MB · 500 records per batch. Existing IDs are never overwritten.</p>
      <p>
        Records only. This export excludes media, receipts and history. It
        cannot restore a workspace. Import adds new records only. New JSON
        records or performance CSV/XLSX. Use client and content IDs from the
        export. Columns
      </p>
      <code>
        client,content,platform,day,provenance,views,reach,likes,shares,impressions,replies,reposts
      </code>
      <input
        type="file"
        accept=".csv,.xlsx,.json"
        onChange={(e) => check(e.target.files?.[0])}
      />
      {error && <p role="alert">{error}</p>}
      {items.length > 0 && (
        <>
          <h3>{items.length} valid · 0 invalid</h3>
          <div className="importPreview">
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Kind</th>
                  <th>Name</th>
                  <th>Client</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r, i) => (
                  <tr key={r.id}>
                    <td>{i + 1 + offset}</td>
                    <td>{r.kind}</td>
                    <td>
                      {r.data.name}
                      {r.kind === "Metric" && (
                        <small>
                          {[
                            "views",
                            "reach",
                            "likes",
                            "shares",
                            "impressions",
                            "reposts",
                            "replies",
                          ]
                            .map((k) => k + " " + (r.data[k] ?? "N/A"))
                            .join(" · ")}
                        </small>
                      )}
                    </td>
                    <td>
                      {rows.find((c) => c.id === r.client)?.data.name ||
                        r.client ||
                        "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            onClick={async () => {
              try {
                const r = await api("import", { items, commit: true });
                if (!r.applied)
                  throw Error(
                    r.errors
                      .map((e: R) => "Row " + e.row + " · " + e.message)
                      .join("\n"),
                  );
                preview([]);
                await load();
              } catch (e) {
                err((e as Error).message);
              }
            }}
          >
            Import {items.length} records
          </button>
        </>
      )}
    </article>
  );
}
