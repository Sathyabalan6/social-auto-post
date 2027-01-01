import { DateField } from "./DateField";
import { taskTime } from "./taskDisplay";
import { money, currencyOf } from "./Payments";
import React, { useState, useEffect, useRef } from "react";
import type { Row, Data } from "./main";
type Details = {
  taskActions: React.ReactNode;
  busy: boolean;
  row: Row;
  rows: Row[];
  files: Data[];
  close: () => void;
  edit: (r: Row) => void;
  move: (r: Row) => void;
  link: (r: Row) => void;
  archivePost: (p: Row) => void;
};
export function Detail({
  taskActions,
  archivePost,
  busy,
  row,
  rows,
  files,
  close,
  edit,
  move,
  link,
}: Details) {
  const modal = useRef<HTMLDialogElement>(null);
  const [copied, status] = useState("");
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const d = row.data;
  const finished =
    row.kind === "Content" &&
    rows.some((w) => w.id === d.workflow && w.data.category === "Complete");
  const posts = rows
    .filter(
      (p) =>
        p.kind === "Publication" &&
        !p.data.archived &&
        p.data.content === row.id,
    )
    .sort((a, b) => a.data.actual.localeCompare(b.data.actual));
  const assets = files.filter((f) => f.record === row.id);
  const [chosen, pick] = useState("");
  const primary =
    assets.find((f) => f.id === chosen) ||
    assets.find((f) => f.id === d.cover) ||
    assets.find((f) => f.mime.startsWith("video")) ||
    assets.find((f) => f.mime.startsWith("image"));
  const siblings = rows.filter(
    (r) => r.kind === "Content" && r.client === row.client && !r.data.archived,
  );
  const index = siblings.findIndex((r) => r.id === row.id);
  const client = rows.find((r) => r.id === row.client);
  const src = "/api/files/" + primary?.id;
  const change = (r: Row) => {
    close();
    edit(r);
  };
  return (
    <dialog
      ref={modal}
      aria-label="Record details"
      className="details"
      onCancel={close}
    >
      <section>
        <small>
          {client?.data.name ||
            (!row.client && row.kind === "Task" ? "Personal" : "")}{" "}
          · {d.type || row.kind}
        </small>
        <button onClick={close}>Close</button>
      </section>
      <h2>{d.name}</h2>
      {primary?.mime.startsWith("video") ? (
        <video controls src={src} poster={src + "?preview=1"} />
      ) : primary ? (
        <img src={src + "?preview=1"} alt={d.name} />
      ) : null}
      {assets.length > 1 && (
        <div className="assetStrip">
          {assets
            .filter((f) => f.mime !== "application/pdf")
            .map((f) => (
              <button
                key={f.id}
                aria-pressed={primary?.id === f.id}
                onClick={() => pick(f.id)}
              >
                <img
                  width="64"
                  height="52"
                  alt={f.name}
                  src={"/api/files/" + f.id + "?preview=1"}
                />
              </button>
            ))}
        </div>
      )}
      {row.kind === "Content" && !primary && <p>No local media attached</p>}
      {d.type?.toLowerCase() === "reel" &&
        primary?.mime.startsWith("image") &&
        !assets.some((f) => f.mime.startsWith("video")) && (
          <small>Thumbnail only · No local video</small>
        )}
      {row.kind === "Content" && (
        <>
          <section>
            <h3>Platform publications ({posts.length})</h3>
            <button
              onClick={() => {
                close();
                link(row);
              }}
            >
              Add links
            </button>
          </section>
          {posts.map((p) => (
            <section
              data-outcome={p.data.outcome}
              className="postLine"
              key={p.id}
            >
              <div>
                {p.data.platform}
                <small>
                  {p.data.outcome} · {p.data.actual.replace("T", " ")}
                </small>
              </div>
              {p.data.url ? (
                <a href={p.data.url} target="_blank" rel="noreferrer">
                  Open {p.data.platform} ↗
                </a>
              ) : (
                <small>Link missing</small>
              )}
              <button onClick={() => change(p)}>Edit link</button>
              <button disabled={busy} onClick={() => archivePost(p)}>
                Archive
              </button>
            </section>
          ))}
        </>
      )}
      {taskActions}
      {Object.entries(d)
        .filter(
          ([k, v]) =>
            ![
              "type",
              "archived",
              "name",
              "logo",
              "checklist",
              "cover",
            ].includes(k) &&
            v != null &&
            v !== "",
        )
        .map(([k, v]) => (
          <div key={k}>
            <h4>
              {finished && k === "completed"
                ? "Work date (IST)"
                : k === "day" && row.kind === "Payment"
                  ? "Date received"
                  : k === "bill"
                    ? "Applied to"
                    : k[0].toUpperCase() + k.slice(1)}
            </h4>
            <p>
              {row.kind === "Task" && ["planned", "completed"].includes(k)
                ? taskTime(String(v))
                : k === "amount" || k === "budget"
                  ? money(v, currencyOf(row, rows))
                  : [
                        "workflow",
                        "campaign",
                        "content",
                        "source",
                        "bill",
                      ].includes(k)
                    ? rows.find((r) => r.id === v)?.data.name || "Unavailable"
                    : String(v)}
            </p>
            {["caption", "hashtags"].includes(k) && (
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(String(v));
                    status(k);
                  } catch {
                    status("error");
                  }
                }}
              >
                {copied === k ? "Copied" : "Copy " + k}
              </button>
            )}
          </div>
        ))}
      {copied === "error" && (
        <p>Clipboard unavailable. Select the text to copy it.</p>
      )}
      {assets.map((f) => (
        <p key={f.id}>
          <a href={"/api/files/" + f.id + "?download=1"}>Download {f.name}</a>
        </p>
      ))}
      {rows
        .filter(
          (r) =>
            r.kind === "Metric" &&
            r.data.content === row.id &&
            !r.data.archived,
        )
        .map((r) => (
          <p key={r.id}>
            {r.data.platform} · {r.data.day} · Views {r.data.views ?? "N/A"} ·
            Reach {r.data.reach ?? "N/A"}
          </p>
        ))}
      <section>
        {d.planned &&
          !finished &&
          !d.completed &&
          !d.archived &&
          !posts.some((p) => p.data.outcome === "Published") &&
          !rows.some(
            (w) => w.id === d.workflow && w.data.category === "Cancelled",
          ) && (
            <button
              disabled={busy}
              onClick={() => {
                change(row);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLInputElement>(
                      'dialog[open] [data-field="planned"] input',
                    )
                    ?.focus(),
                );
              }}
            >
              Reschedule
            </button>
          )}
        <button disabled={busy} onClick={() => change(row)}>
          Edit {row.kind === "Content" ? "creative" : row.kind.toLowerCase()}
        </button>
        {index >= 0 && siblings.length > 1 && (
          <>
            <button disabled={!index} onClick={() => move(siblings[index - 1])}>
              Previous creative
            </button>
            <button
              disabled={index === siblings.length - 1}
              onClick={() => move(siblings[index + 1])}
            >
              Next creative
            </button>
          </>
        )}
      </section>
    </dialog>
  );
}
export type Entry = {
  id: string;
  platform: string;
  date: string;
  time: string;
  url: string;
};
export function entry(platform = ""): Entry {
  return { id: crypto.randomUUID(), platform, date: "", time: "", url: "" };
}
import { FieldHint, type Issues } from "./CreativeValidation";
export function Links({
  issues,
  workDay,
  links,
  set,
}: {
  issues: Issues;
  workDay?: string;
  links: Entry[];
  set: (a: Entry[]) => void;
}) {
  const [same, together] = useState(true);
  function update(i: number, key: string, value: string) {
    set(
      links.map((l, j) =>
        j === i || (same && key === "date") ? { ...l, [key]: value } : l,
      ),
    );
  }
  return (
    <fieldset
      className={links.length ? "publicationEditor" : "publicationEmpty"}
    >
      <legend>Publication links</legend>
      <div className="chips">
        {["Instagram", "Facebook", "YouTube", "LinkedIn"].map((platform) => (
          <button
            type="button"
            key={platform}
            disabled={links.some((l) => l.platform === platform)}
            onClick={() => {
              const empty = links.findIndex((l) => !l.platform && !l.url);
              if (empty >= 0) update(empty, "platform", platform);
              else
                set([
                  ...links,
                  {
                    ...entry(platform),
                    date: same ? links[0]?.date || workDay || "" : "",
                  },
                ]);
            }}
          >
            {platform}
          </button>
        ))}
      </div>
      {!!links.length && <small>Record external posts in India time.</small>}
      {links.length > 1 && (
        <label>
          <input
            type="checkbox"
            checked={same}
            onChange={(e) => {
              together(e.target.checked);
              if (e.target.checked)
                set(links.map((l) => ({ ...l, date: links[0].date })));
            }}
          />{" "}
          Use same date for all
        </label>
      )}
      {links.map((l, i) => (
        <div className="linkForm" key={l.id}>
          <label>
            Platform {i + 1}
            <input
              required
              list="platformNames"
              maxLength={180}
              pattern={".*\\S.*"}
              placeholder="Choose or enter a platform"
              aria-label={"Platform " + (i + 1)}
              value={l.platform}
              onChange={(e) => update(i, "platform", e.target.value)}
            />
            <FieldHint issues={issues} field={l.id + "platform"} />
          </label>
          {(!i || !same || !!issues[l.id + "date"]) && (
            <div>
              <DateField
                title="Published date"
                required
                value={l.date}
                change={(v) => update(i, "date", v)}
              />
              <FieldHint issues={issues} field={l.id + "date"} />
            </div>
          )}
          <label>
            Time (optional)
            <input
              type="time"
              aria-label={"Time (optional) " + (i + 1)}
              value={l.time}
              onChange={(e) => update(i, "time", e.target.value)}
            />
            <FieldHint issues={issues} field={l.id + "time"} />
          </label>
          <label>
            Post URL {i + 1}
            <input
              type="url"
              pattern="https?://.+"
              title="Enter a link starting with https:// or http://"
              placeholder="https://"
              required
              aria-label={"Post URL " + (i + 1)}
              value={l.url}
              onChange={(e) => update(i, "url", e.target.value)}
            />
            <FieldHint issues={issues} field={l.id + "url"} />
          </label>
          <button
            type="button"
            onClick={() => set(links.filter((r) => r !== l))}
          >
            Remove row
          </button>
        </div>
      ))}
      <datalist id="platformNames">
        {["Instagram", "Facebook", "YouTube", "LinkedIn", "Threads", "X"].map(
          (s) => (
            <option key={s}>{s}</option>
          ),
        )}
      </datalist>
      <button
        type="button"
        onClick={() =>
          set([
            ...links,
            { ...entry(), date: same ? links[0]?.date || "" : "" },
          ])
        }
      >
        + Add platform
      </button>
    </fieldset>
  );
}

export function LeadPicker({
  value,
  change,
  defaultMinutes = 30,
}: {
  value?: number;
  change: (v: number | undefined) => void;
  defaultMinutes?: number;
}) {
  const presets = new Map([
    [0, "At the scheduled time"],
    [15, "15 minutes before"],
    [30, "30 minutes before"],
    [60, "1 hour before"],
    [1440, "1 day before"],
    [4320, "3 days before"],
    [10080, "1 week before"],
  ]);
  const [custom, setCustom] = useState(false);
  const other = custom || (value !== undefined && !presets.has(value));
  return (
    <div className="leadPicker">
      <label>
        Reminder
        <select
          value={other ? "custom" : (value ?? "")}
          onChange={(e) => {
            const v = e.target.value;
            setCustom(v === "custom");
            if (v !== "custom") change(v === "" ? undefined : Number(v));
          }}
        >
          <option value="">Default · {presets.get(defaultMinutes)}</option>
          {[...presets].map(([n, label]) => (
            <option key={n} value={n}>
              {label}
            </option>
          ))}
          <option value="custom">Custom…</option>
        </select>
      </label>
      {other && (
        <label>
          Minutes before
          <input
            type="number"
            min="0"
            max="525600"
            step="1"
            value={value ?? ""}
            onChange={(e) =>
              change(e.target.value === "" ? undefined : e.target.valueAsNumber)
            }
          />
        </label>
      )}
    </div>
  );
}

export function CreativeExtras({
  row,
  rows,
  files,
  finished,
  change,
}: {
  row: Row;
  rows: Row[];
  files: Data[];
  finished: boolean;
  change: (key: string, value: any) => void;
}) {
  const d = row.data;
  const assets = files.filter(
    (f) => f.record === row.id && f.mime !== "application/pdf",
  );
  const campaigns = rows.filter(
    (r) =>
      r.kind === "Campaign" &&
      r.client === row.client &&
      (!r.data.archived || r.id === d.campaign),
  );
  return (
    <details className="extraFields">
      <summary>More details</summary>
      <div>
        <label>
          Approval
          <select
            value={d.approval || ""}
            onChange={(e) => change("approval", e.target.value || undefined)}
          >
            <option value="">Not recorded</option>
            {Array.from(
              new Set(
                [
                  "Pending",
                  "Approved",
                  "Corrections",
                  "Not required",
                  d.approval,
                ].filter(Boolean),
              ),
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {campaigns.length > 0 && (
          <label>
            Campaign
            <select
              value={d.campaign || ""}
              onChange={(e) => change("campaign", e.target.value || undefined)}
            >
              <option value="">None</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.data.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {assets.length > 0 && (
          <label>
            Cover
            <select
              value={d.cover || ""}
              onChange={(e) => change("cover", e.target.value || undefined)}
            >
              <option value="">Automatic</option>
              {assets.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!finished && (
          <LeadPicker value={d.lead} change={(v) => change("lead", v)} />
        )}
        {Object.entries({
          hashtags: "Hashtags",
          contributors: "Contributors",
          platforms: "Planned platforms",
          description: "Internal description",
          feedback: "Feedback",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            {["description", "feedback"].includes(key) ? (
              <textarea
                value={d[key] ?? ""}
                onChange={(e) => change(key, e.target.value)}
              />
            ) : (
              <input
                value={d[key] ?? ""}
                onChange={(e) => change(key, e.target.value)}
              />
            )}
          </label>
        ))}
      </div>
    </details>
  );
}
export function LocalPreview({ file, known }: { file: File; known: Data[] }) {
  const [src, setSrc] = useState("");
  const [match, setMatch] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    let active = true;
    setMatch("");
    const candidates = known.filter((f) => f.bytes === file.size);
    if (candidates.length && file.size <= 32 * 1024 * 1024)
      void file
        .arrayBuffer()
        .then((bytes) => crypto.subtle.digest("SHA-256", bytes))
        .then((hash) => {
          const digest = Array.from(new Uint8Array(hash), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join("");
          if (active)
            setMatch(candidates.find((f) => f.digest === digest)?.name || "");
        })
        .catch(() => {});
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file, known]);
  return (
    <>
      {src &&
        (/\.(mp4|mov|webm)$/i.test(file.name) ? (
          <video controls preload="metadata" width="144" src={src} />
        ) : (
          <img
            width="76"
            height="64"
            style={{ objectFit: "contain" }}
            src={src}
            alt={file.name}
          />
        ))}
      <span>
        {file.name}
        {match && (
          <small role="status">Identical file already saved as {match}</small>
        )}
      </span>
    </>
  );
}
