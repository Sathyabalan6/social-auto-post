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
};
export function Detail({
  taskActions,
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
              {k === "day" && row.kind === "Payment"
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
        {d.planned && !d.completed && !d.archived && (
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
          Edit {row.kind.toLowerCase()}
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
export function Links({
  links,
  set,
}: {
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
    <fieldset>
      <legend>Manual publication links</legend>
      <small>Only record posts you published externally.</small>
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
      {links.map((l, i) => (
        <div className="linkForm" key={l.id}>
          <label>
            Platform {i + 1}
            <input
              required
              list="platformNames"
              value={l.platform}
              onChange={(e) => update(i, "platform", e.target.value)}
            />
          </label>
          {(!i || !same) && (
            <label>
              Published date
              <input
                type="date"
                required
                value={l.date}
                onChange={(e) => update(i, "date", e.target.value)}
              />
            </label>
          )}
          <label>
            Time (optional)
            <input
              type="time"
              value={l.time}
              onChange={(e) => update(i, "time", e.target.value)}
            />
          </label>
          <label>
            Post URL {i + 1}
            <input
              type="url"
              required
              value={l.url}
              onChange={(e) => update(i, "url", e.target.value)}
            />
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
