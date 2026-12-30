import { get, set } from "idb-keyval";
const encoder = new TextEncoder();
function access() {
  const { secret, workspace } = JSON.parse(sessionStorage.access || "{}");
  if (!secret) throw Error("Reconnect to the local workspace");
  return {
    workspace,
    key: crypto.subtle.importKey(
      "raw",
      Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)),
      "AES-GCM",
      false,
      ["encrypt", "decrypt"],
    ),
  };
}
export async function read() {
  const { workspace, key } = access();
  const blob = await get(workspace);
  if (!blob) return { rows: [], pending: [] };
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.iv },
    await key,
    blob.bytes,
  );
  return JSON.parse(new TextDecoder().decode(data));
}
export async function write(data: unknown) {
  const { workspace, key } = access(),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key,
    encoder.encode(JSON.stringify(data)),
  );
  await set(workspace, { iv, bytes });
}

import type { Data, Row } from "./main";
import { creativeState } from "./taskDisplay";

// Only derived events are replaced. Authoritative rows and historical timestamps stay intact.
export function queuedEvents(events: Data[], rows: Row[], pending: Data[]) {
  const changed = new Set(
    pending
      .filter((p) =>
        [
          "Task",
          "Reminder",
          "Content",
          "Publication",
          "Note",
          "Festival",
          "Contract",
          "Campaign",
        ].includes(p.kind),
      )
      .map((p) => p.id),
  );
  if (!changed.size) return events;
  const { complete, cancelled, published } = creativeState(rows);
  const stages = new Map(
    rows.filter((r) => r.kind === "Workflow").map((r) => [r.id, r.data.name]),
  );
  const archived = new Set(
    rows.filter((r) => r.data.archived).map((r) => r.id),
  );
  for (const op of pending)
    if (op.kind === "Publication") changed.add(op.data.content);
  const result = events.filter(
    (e) =>
      !archived.has(e.client) &&
      !archived.has(e.source) &&
      (!changed.has(e.source) ||
        e.historyOnly ||
        ["Created", "Uploaded", "Feedback", "Approved"].includes(e.label)),
  );
  for (const row of rows) {
    if (
      !changed.has(row.id) ||
      archived.has(row.id) ||
      (row.client && archived.has(row.client))
    )
      continue;
    const { id, kind, client, data: d } = row;
    const done =
      complete.has(id) ||
      cancelled.has(id) ||
      published.has(id) ||
      !!d.completed;
    const status =
      stages.get(d.workflow) || d.outcome || (done ? "Completed" : "Open");
    function emit(key: string, label: string, time: string, extra: Data = {}) {
      if (time)
        result.push({
          id: id + ":" + key,
          source: id,
          client,
          kind,
          type: d.type || kind,
          title: d.name,
          time,
          label,
          status,
          ...extra,
        });
    }
    if (["Task", "Reminder", "Content"].includes(kind)) {
      emit(
        "plan",
        complete.has(id)
          ? "Completed"
          : cancelled.has(id)
            ? "Cancelled"
            : kind === "Reminder"
              ? "Reminder"
              : "Planned",
        complete.has(id) ? d.completed || d.planned : d.planned,
        { done, editable: !done, notify: !done },
      );
      if (kind !== "Content")
        emit("completed", "Completed", d.completed, {
          calendarOnly: kind === "Task",
        });
    }
    if (kind === "Publication") emit("actual", d.outcome, d.actual);
    if (kind === "Note" || kind === "Festival")
      emit("day", kind, d.day, { notify: kind === "Festival" });
    if (kind === "Contract" || kind === "Campaign") {
      emit("Start", "Start", d.start);
      emit("end", "End", d.end, {
        notify: kind === "Contract" && d.end !== d.renewal,
      });
      emit("renewal", "Renewal", d.renewal, { notify: true });
    }
  }
  return result.sort((a, b) => a.time.localeCompare(b.time));
}
export async function exclusive<T>(fn: () => Promise<T>) {
  return navigator.locks
    ? await navigator.locks.request("socialpulse-vault", fn)
    : await fn();
}
