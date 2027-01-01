import { DateField } from "./DateField";
import { advance, noteItems } from "./schedule";
import { indiaDate, size, coverFile, families, sendFile } from "./media";
import { creativeState, compareTasks, taskTime } from "./taskDisplay";
import {
  emptyChecklist,
  ChecklistEditor,
  TaskActions,
  withItems,
  type Item,
} from "./Tasks";
import { readLogo } from "./ClientTools";
import { Fragment } from "react";
import { ProfileFields } from "./SocialProfiles";
import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Google } from "./Google";
import * as vault from "./offline";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
import { Reports, Importer } from "./Reports";
import { Payments, PaymentForm, money } from "./Payments";
import { Home } from "./Home";
import {
  LocalPreview,
  CreativeExtras,
  LeadPicker,
  Detail,
  Links,
  entry,
  type Entry,
} from "./Creative";
import { Agenda, today } from "./Agenda";
import {
  Directory,
  Workspace,
  Avatar,
  sections,
  title,
  clientPages,
} from "./Workspace";
import "./workspace.css";
import "./design.css";
import { creativeIssues, FieldHint } from "./CreativeValidation";
import { Icon } from "./Icon";
export type Data = Record<string, any>;
export type Row = {
  kind: string;
  id: string;
  client: string | null;
  version: number;
  data: Data;
  created?: string;
  updated?: string;
};
import { Team, Assignment } from "./Team";
const tabs = [
  "Member",
  "Dashboard",
  "ClientSettings",
  "Client",
  "Analytics",
  "Timeline",
  "Calendar",
  "Task",
  "Festival",
  "Content",
  "Publication",
  "Media",
  "Note",
  "Campaign",
  "Reminder",
  "Contract",
  "Target",
  "Billing",
  "Payment",
  "Metric",
  "Import",
  "Workflow",
];
const forms: Record<string, string> = {
  Member: "name role availability",
  Note: "name type day body pinned content",
  Metric:
    "name content platform day provenance basis views reach likes shares impressions replies reposts",
  Contract: "name services start end renewal description lead",
  Target: "name type month quantity lead",
  Campaign:
    "name objective platform start end budget currency status description",
  Billing: "name currency amount due lead",
  Payment: "name bill amount day",
  Reminder: "name type planned lead",
  Task: "name checklist description planned completed lead type",
  Festival: "name day description lead",
  Content: "name type workflow planned caption",
  Publication: "name content platform outcome actual url",
  Client:
    "name industry contact phone email website description services handles logo landscapeLogo color colors fonts guidelines",
  Workflow: "name category position",
};
const options: Record<string, string[]> = {
  basis: ["Cumulative", "Interval", "Unknown"],
  status: ["Planned", "Active", "Paused", "Complete"],
  outcome: ["Published", "Failed", "Removed"],
  approval: ["Pending", "Approved", "Corrections", "Not required"],
  category: [
    "Draft",
    "Review",
    "Corrections",
    "Approved",
    "Complete",
    "Cancelled",
  ],
};
const labels: Record<string, string> = {
  handles: "Social handles and URLs",
  colors: "Brand colours",
  color: "Calendar colour",
  amount: "Amount in minor units (paise for INR)",
  budget: "Campaign budget",
  currency: "Currency code (INR, USD, …)",
  bill: "Obligation",
  lead: "Remind minutes before (default 30)",
  body: "Notes · # heading, - list, [ ] task, [x] done",
  position: "Display order",
  landscapeLogo: "Landscape logo",
  logo: "Standard logo",
};
const label = (s: string) =>
  labels[s] ||
  s[0].toUpperCase() +
    s.slice(1).replace(/[A-Z]/g, (m) => " " + m.toLowerCase());
async function api(path: string, body?: Data) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : path === "access"
        ? { headers: { "X-SocialPulse": "workspace" } }
        : {},
  );
  if (path === "access" && r.ok && r.headers.get("X-SocialPulse-API") !== "2")
    throw Error(
      "The local SocialPulse server is out of date. Protect any unsaved drafts, restart the server, then choose Retry. Your records have not been changed.",
    );
  if (r.status === 401) throw Error("Reconnect to the local workspace");
  if (r.status === 413)
    throw Error(
      "The server rejected the upload size. Refresh SocialPulse and check that each logo is 2 MB or smaller.",
    );
  const json = await r.json();
  if (!r.ok) throw Error(json.error);
  return json;
}
function App() {
  const [rows, set] = state<Row[]>([]),
    [ready, setReady] = state(false),
    [error, err] = state(""),
    [page, tab] = state("Dashboard"),
    [scope, select] = state(""),
    [q, search] = state(""),
    [arch, archive] = state(false),
    [edit, open] = state<Row | null>(null),
    [slim, collapse] = state(localStorage.nav === "slim"),
    [dark, theme] = state(
      localStorage.theme
        ? localStorage.theme === "dark"
        : matchMedia("(prefers-color-scheme:dark)").matches,
    );
  const [online, connected] = state(true),
    [pending, queued] = state<Data[]>([]),
    [conflict, compare] = state<Data | null>(null);
  const [detail, inspect] = state<string>(""),
    [linkOnly, linkMode] = state(false),
    [links, setLinks] = state<Entry[]>([]),
    [busy, saving] = state(false),
    [media, attach] = state<File[]>([]);
  const dirty = useRef(false),
    [everywhere, globalSearch] = state(false),
    [keep, chooseSaved] = state<string[]>([]);
  useEffect(() => {
    globalSearch(false);
  }, [scope, page]);
  useEffect(() => {
    chooseSaved([]);
  }, [conflict?.op.op]);
  useEffect(() => {
    dirty.current = false;
    if (!edit) return;
    const previous = document.activeElement;
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [edit?.id]);
  function cancelEditor() {
    if (
      !busy &&
      (!dirty.current ||
        confirm("Discard unsaved changes? Choose Cancel to keep editing."))
    ) {
      open(null);
      err("");
    }
  }
  function navigate(key: string) {
    go(
      sections[key][0],
      ["Dashboard", "Clients", "Settings", "Team"].includes(key) ? "" : scope,
    );
  }
  const focused = rows.find((r) => r.id === detail);
  useEffect(() => {
    if (!edit) {
      chooseClients([]);
      setLinks([]);
      linkMode(false);
      attach([]);
    }
  }, [edit?.id]);
  const palette = useRef<HTMLDialogElement>(null);
  const [action, command] = state("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [attempted, attempt] = state(0);
  useEffect(() => attempt(0), [edit?.id, linkOnly]);
  React.useLayoutEffect(() => {
    if (!attempted) return;
    const first = dialog.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    if (first) {
      first.closest("details")?.setAttribute("open", "");
      first.focus({ preventScroll: true });
      first.scrollIntoView({ block: "center" });
    }
  }, [attempted]);
  const [rawAlerts, notify] = state<Data[]>([]);
  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(
      () => api("alerts").then(notify).catch(report),
      30000,
    );
    return () => clearInterval(timer);
  }, [ready]);
  const [summary, stats] = state<Data>({});
  const [rawEvents, setEvents] = state<Data[]>([]);
  // Refresh the plan state from the current rows even with older or queued event data.
  const {
    complete: completedCreatives,
    cancelled,
    published,
  } = React.useMemo(() => creativeState(rows), [rows]);
  const events = React.useMemo(
    () =>
      vault.queuedEvents(rawEvents, rows, pending).map((e) =>
        (completedCreatives.has(e.source) ||
          cancelled.has(e.source) ||
          published.has(e.source)) &&
        e.id === e.source + ":plan"
          ? {
              ...e,
              label: cancelled.has(e.source)
                ? "Cancelled"
                : completedCreatives.has(e.source)
                  ? "Completed"
                  : e.label,
              done: true,
              editable: false,
              notify: false,
            }
          : e,
      ),
    [rawEvents, rows, pending, completedCreatives, cancelled, published],
  );
  const alerts = rawAlerts.filter(
    (a) =>
      a.state !== "Pending" &&
      !completedCreatives.has(a.source) &&
      !published.has(a.source) &&
      !cancelled.has(a.source),
  );
  const [removed, trash] = state<Data[]>([]);
  const [storage, usage] = state<Data>({});
  const [allFiles, setFiles] = state<Data[]>([]),
    [progress, percent] = state(""),
    [failedUploads, retryFiles] = state<
      { record: string; file: File; parent: string; message: string }[]
    >([]),
    [month, filterMonth] = state(""),
    [mime, filterMime] = state("");
  const files = allFiles.filter((f) => !f.paymentProof),
    proofs = allFiles.filter((f) => f.paymentProof);
  const knownFiles = React.useMemo(
    () => allFiles.filter((f) => !f.paymentProof && f.client === edit?.client),
    [allFiles, edit?.client],
  );
  const clients = rows.filter((r) => r.kind === "Client"),
    current = clients.find((r) => r.id === scope);
  useEffect(() => {
    if (!current) return;
    const ids = JSON.parse(localStorage.recentClients || "[]");
    localStorage.recentClients = JSON.stringify(
      [current.id, ...ids.filter((id: string) => id !== current.id)].slice(
        0,
        6,
      ),
    );
  }, [current?.id]);
  function report(e: Error) {
    if (e.message === "Reconnect to the local workspace") {
      sessionStorage.removeItem("access");
      setReady(false);
      set([]);
      open(null);
    }
    err(e.message);
  }
  function load() {
    return vault.exclusive(refresh);
  }
  function restoreCached(local: Data) {
    set(local.rows);
    queued(local.pending);
    setEvents(local.events || []);
    stats(local.summary || {});
    notify(local.alerts || []);
    setReady(true);
  }
  async function refresh() {
    try {
      const access = await api("access");
      sessionStorage.access = JSON.stringify(access);
      connected(true);
      const local = await vault.read();
      while (local.pending.length) {
        const op = local.pending[0];
        try {
          await api("records", op);
        } catch (e) {
          if (e instanceof TypeError) throw e;
          if ((e as Error).message === "Reconnect to the local workspace")
            throw e;
          const server = (await api("records")).find(
            (r: Row) => r.id === op.id,
          );
          compare({ op, server });
          restoreCached(local);
          err((e as Error).message);
          return;
        }
        local.pending.shift();
        await vault.write(local);
      }
      queued([]);
      compare(null);
      const [fresh, alerts, summary, events, removed, usageInfo, files] =
        await Promise.all(
          [
            "records",
            "alerts",
            "report",
            "events",
            "removed",
            "usage",
            "files",
          ].map((p) => api(p)),
        );
      await vault.write({ rows: fresh, pending: [], events, summary, alerts });
      set(fresh);
      notify(alerts);
      stats(summary);
      setEvents(events);
      trash(removed);
      usage(usageInfo);
      setFiles(files);
      setReady(true);
      err("");
    } catch (e) {
      if (e instanceof TypeError) {
        connected(false);
        try {
          const local = await vault.read();
          if (local.rows.length) {
            restoreCached(local);
            err("");
            return;
          }
        } catch {}
      }
      report(e as Error);
    }
  }
  useEffect(() => {
    const sync = () => load();
    window.addEventListener("online", sync);
    const timer = setInterval(() => {
      if (!online || (pending.length && !conflict)) sync();
    }, 15000);
    return () => {
      window.removeEventListener("online", sync);
      clearInterval(timer);
    };
  }, [online, pending, conflict]);
  useEffect(() => {
    if (location.pathname === "/calendar-return") {
      const params = new URLSearchParams(location.search);
      history.replaceState(null, "", "/#/Reminder");
      api("calendar/finish", {
        code: params.get("code"),
        state: params.get("state"),
      })
        .then(load)
        .catch((e) => load().then(() => report(e)));
    } else load();
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) {
          command("");
          palette.current?.showModal();
          palette.current?.querySelector("input")?.focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (edit) dialog.current?.showModal();
  }, [edit]);
  const [subset, filterSubset] = state("");
  function go(p: string, c = scope, group = "") {
    filterSubset(group);
    window.scrollTo(0, 0);
    tab(p);
    select(c);
    archive(false);
    search("");
    err("");
    const next = "#" + [c, p, ...(group ? [group] : [])].join("/");
    if (location.hash !== next) window.history.pushState(null, "", next);
  }
  useEffect(() => {
    function route() {
      const [c, p, group] = location.hash.slice(1).split("/");
      filterSubset(group || "");
      archive(false);
      search("");
      window.scrollTo(0, 0);
      if (!location.hash) {
        tab("Dashboard");
        select("");
        return;
      }
      if (tabs.includes(p)) {
        tab(p);
        select(c);
      }
    }
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const [extraClients, chooseClients] = state<string[]>([]);
  const [layout, setLayout] = state<"Gallery" | "List">("Gallery");
  const [teamView, teamTab] = state("Workload");
  const [taskFilter, filterTasks] = state("All"),
    [scopeTasks, taskScope] = state("Everyone"),
    [showDone, setDoneVisible] = state(sessionStorage.showDone === "yes");
  function revealDone(v: boolean) {
    sessionStorage.showDone = v ? "yes" : "no";
    setDoneVisible(v);
  }
  const taskGroup = (r: Row) =>
    r.data.completed
      ? "Completed"
      : !r.data.planned
        ? "Unscheduled"
        : r.data.planned < today()
          ? "Overdue"
          : r.data.planned.startsWith(today().slice(0, 10))
            ? "Today"
            : "Upcoming";
  const billingPage = page === "Billing" || page === "Payment";
  const draftStage = rows.find(
    (w) =>
      w.kind === "Workflow" && !w.data.archived && w.data.category === "Draft",
  )?.id;
  const completeStage = rows.find(
    (w) =>
      w.kind === "Workflow" &&
      !w.data.archived &&
      w.data.category === "Complete",
  )?.id;
  function completeAction(row: Row) {
    if (
      !completeStage ||
      row.data.archived ||
      completedCreatives.has(row.id) ||
      cancelled.has(row.id)
    )
      return null;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          err("");
          saving(true);
          try {
            await save({
              ...row,
              data: {
                ...row.data,
                workflow: completeStage,
                completed: today(),
              },
            });
          } finally {
            saving(false);
          }
        }}
      >
        Mark complete
      </button>
    );
  }
  function add(kind = page, data: Data = {}, owner?: string) {
    err("");
    if (kind === "Content")
      data = {
        type: localStorage.recentCreativeType || undefined,
        workflow: completeStage ?? draftStage,
        approval: completeStage ? undefined : "Pending",
        completed:
          completeStage && (!data.workflow || data.workflow === completeStage)
            ? today().slice(0, 10)
            : undefined,
        ...data,
      };
    if (kind === "Note")
      data = { day: today().slice(0, 10), type: "General", ...data };
    if (kind === "Workflow")
      data = {
        position:
          1 +
          Math.max(
            0,
            ...rows
              .filter((r) => r.kind === "Workflow")
              .map((r) => r.data.position),
          ),
        ...data,
      };
    if (kind === "Reminder") data = { type: "Reminder", ...data };
    if (
      kind === "Task" &&
      !clients.some((c) => !c.data.archived) &&
      !scope &&
      !data.checklist
    )
      data = { ...data, checklist: emptyChecklist() };
    if (
      (!clients.some((c) => !c.data.archived) || current?.data.archived) &&
      !["Client", "Member", "Workflow"].includes(kind) &&
      !data.checklist
    )
      return err(
        "Choose an active client or restore an archived client first.",
      );
    if (
      !clients.length &&
      !["Client", "Member", "Workflow", "Task"].includes(kind)
    )
      return err("Create a client first");
    open({
      id: crypto.randomUUID(),
      kind,
      version: 0,
      client:
        owner ||
        (["Workflow", "Member", "Client"].includes(kind) ||
        (kind === "Task" && data.checklist)
          ? null
          : scope ||
            (clients.filter((c) => !c.data.archived).length === 1
              ? clients.find((c) => !c.data.archived)?.id
              : null) ||
            null),
      data: {
        color: undefined,
        ...(kind === "Campaign" ? { currency: "INR", status: "Planned" } : {}),
        ...data,
      },
    });
  }
  async function save(r: Row) {
    try {
      if (conflict) return err("Resolve the pending edit first");
      const op = { ...r, op: crypto.randomUUID() };
      try {
        if (pending.length) throw new TypeError();
        await api("records", op);
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        await vault.exclusive(async () => {
          const local = await vault.read();
          local.pending.push(op);
          local.rows = [
            ...local.rows.filter((v: Row) => v.id !== r.id),
            { ...r, version: r.version + 1 },
          ];
          await vault.write(local);
          queued(local.pending);
          set(local.rows);
        });
        connected(false);
        if (r.kind === "Task" && !r.client && scope && !r.version)
          go("Task", "");
        open(null);
        return;
      }
      if (r.kind === "Content" && !r.version && r.data.type)
        localStorage.recentCreativeType = r.data.type;
      open(null);
      if (r.kind === "Task" && !r.client && scope && !r.version) go("Task", "");
      await load();
    } catch (e) {
      report(e as Error);
    }
  }
  function taskActionsFor(row: Row) {
    if (row.kind !== "Task") return null;
    return (
      <TaskActions
        row={row}
        disabled={busy}
        queued={pending.some((op) => op.id === row.id)}
        error={error}
        save={async (next) => {
          if (busy) return;
          err("");
          saving(true);
          try {
            await save(next);
            if (next.data.completed) revealDone(true);
          } finally {
            saving(false);
          }
        }}
      />
    );
  }
  function view(r: Row) {
    if (!r) return;
    if (r.kind === "Client") go("Client", r.id);
    else inspect(r.kind === "Publication" ? r.data.content : r.id);
  }
  async function uploadProof(row: Row, file: File) {
    if (!online || pending.length || conflict)
      throw Error("Reconnect and sync your changes before attaching proof.");
    const response = await fetch(
      "/api/files/" + row.id + "?" + new URLSearchParams({ name: file.name }),
      {
        method: "POST",
        body: file,
        headers: { "Content-Type": "application/octet-stream" },
      },
    );
    if (!response.ok)
      throw Error(
        (await response.json().catch(() => null))?.error ||
          "Could not upload this receipt.",
      );
  }
  async function savePayment(row: Row, next?: Row, proof?: File) {
    err("");
    if (!next && !proof) return save(row);
    if (!online || pending.length || conflict)
      return err(
        proof
          ? "Reconnect to save with proof, or clear the file and attach it later."
          : "Reconnect and sync pending changes to save both payments together.",
      );
    saving(true);
    try {
      if (next) {
        const result = await api("import", {
          items: [row, next].map((item) => ({
            ...item,
            op: crypto.randomUUID(),
          })),
          commit: true,
        });
        if (!result.applied)
          return err(
            result.errors
              .map(
                (e: Data) =>
                  (e.row === 2 ? "Next payment — " : "Payment received — ") +
                  e.message,
              )
              .join(" "),
          );
      } else await api("records", { ...row, op: crypto.randomUUID() });
      let warning = "";
      if (proof)
        try {
          await uploadProof(row, proof);
        } catch (e) {
          warning =
            "Payment saved. " +
            (e instanceof TypeError
              ? "Receipt upload could not be confirmed."
              : (e as Error).message) +
            " Check payment history and use Add proof if needed.";
        }
      open(null);
      await load();
      if (warning) err(warning);
    } catch (e) {
      if (e instanceof TypeError)
        err(
          "Connection interrupted. Check payment history before trying again.",
        );
      else report(e as Error);
    } finally {
      saving(false);
    }
  }
  function addLinks(r: Row) {
    linkMode(true);
    setLinks([entry()]);
    open(r);
  }
  async function submit(r: Row, again = false) {
    if (r.kind === "Content" && !linkOnly && !finished && r.data.completed)
      r = { ...r, data: { ...r.data, completed: undefined } };
    if (busy) return;
    if (r.kind === "Festival" && !r.version && extraClients.length) {
      if (!online || pending.length || conflict)
        return err("Sync before adding dates to multiple clients.");
      const items = [...new Set([r.client, ...extraClients])].map(
        (client, i) => ({
          ...r,
          id: i ? crypto.randomUUID() : r.id,
          client,
          op: crypto.randomUUID(),
        }),
      );
      saving(true);
      try {
        const result = await api("import", { items, commit: true });
        if (!result.applied)
          return err(
            result.errors
              .map(
                (e: Data) =>
                  clients.find((c) => c.id === items[e.row - 1].client)?.data
                    .name +
                  " · " +
                  e.message,
              )
              .join(" "),
          );
        open(null);
        await load();
      } catch (e) {
        report(e as Error);
      } finally {
        saving(false);
      }
      return;
    }
    if (r.kind === "Reminder") {
      const { repeat, count, ...data } = r.data;
      if (!data.planned) return err("Choose a reminder date and time.");
      if (!r.version && repeat && repeat !== "Once") {
        if (!online || pending.length || conflict)
          return err("Reconnect and sync before scheduling a series.");
        if (!Number.isInteger(count) || count < 2 || count > 52)
          return err("Choose 2 to 52 occurrences.");
        saving(true);
        try {
          const items = Array.from({ length: count }, (_, i) => ({
            ...r,
            id: i ? crypto.randomUUID() : r.id,
            op: crypto.randomUUID(),
            data: { ...data, planned: advance(data.planned, repeat, i) },
          }));
          const result = await api("import", { items, commit: true });
          if (!result.applied)
            return err(result.errors[0]?.message || "Check reminder details.");
          open(null);
          await load();
        } catch (e) {
          report(e as Error);
        } finally {
          saving(false);
        }
        return;
      }
      return save({ ...r, data });
    }
    if (r.kind === "Note" && !r.data.body?.trim())
      return err("Enter the note text.");
    if (r.kind === "Task") {
      const d = r.data;
      if (!d.name?.trim()) return err("Enter a task name.");
      if (!r.client && !d.checklist)
        return err(
          "Choose a client for a regular task or select Checklist for personal items.",
        );
      if (d.name.trim().length > 180)
        return err("Shorten the task name to 180 characters.");
      if (
        d.lead != null &&
        (!Number.isInteger(d.lead) || d.lead < 0 || d.lead > 525600)
      )
        return err("Enter whole reminder minutes from 0 to 525600.");
      if (d.checklist) {
        if (!d.checklist.some((item: Item) => item.text.trim()))
          return err(
            "Enter at least one checklist item or choose Regular task.",
          );
        const old = rows.find((x) => x.id === r.id)?.data.checklist;
        if (
          old &&
          d.checklist.filter((x: Item) => x.text.trim()).length < old.length &&
          !window.confirm("Remove saved checklist items?")
        )
          return;
        r = withItems(r, d.checklist);
      }
      saving(true);
      try {
        return await save({
          ...r,
          data: { ...r.data, type: d.type?.trim() || "Task" },
        });
      } finally {
        saving(false);
      }
    }
    if (!again && !linkOnly && !links.length && !media.length) return save(r);
    if (!online || pending.length || conflict)
      return err(
        "Reconnect and resolve pending changes before adding files or links.",
      );
    if (linkOnly && !links.length) return err("Add a platform first.");
    const known = new Set(
      rows
        .filter(
          (p) =>
            p.kind === "Publication" &&
            p.data.content === r.id &&
            !p.data.archived,
        )
        .map((p) => p.data.url),
    );
    for (const l of links) {
      if (known.has(l.url.trim()))
        return err(
          "Post URL " +
            (links.indexOf(l) + 1) +
            " is already listed. Enter a different link or remove the row.",
        );
      known.add(l.url.trim());
    }
    saving(true);
    try {
      const items: Row[] = links.map((l) => ({
        id: l.id,
        client: r.client,
        version: 0,
        kind: "Publication",
        data: {
          name: r.data.name,
          content: r.id,
          outcome: "Published",
          actual: l.date + (l.time ? "T" + l.time : ""),
          platform: l.platform.trim(),
          url: l.url.trim(),
        },
      }));
      if (!linkOnly)
        items.unshift({
          ...r,
          data: {
            ...r.data,
            platforms:
              r.data.platforms ||
              Array.from(new Set(links.map((l) => l.platform.trim()))).join(
                ", ",
              ),
          },
        });
      if (media.length && progress)
        return err("Wait for the current upload to finish.");
      if (r.version && !linkOnly) {
        await api("records", { ...r, op: crypto.randomUUID() });
      } else {
        const result = await api("import", {
          items: items.map((item) => ({ ...item, op: crypto.randomUUID() })),
          commit: true,
        });
        if (!result.applied)
          return err(
            result.errors
              .filter(
                (e: Data) =>
                  linkOnly ||
                  !result.errors.some((x: Data) => x.row === 1) ||
                  e.row === 1,
              )
              .map((e: Data) => {
                const index = e.row - (linkOnly ? 1 : 2);
                return index < 0
                  ? e.message
                  : "Post " +
                      (index + 1) +
                      " (" +
                      links[index]?.platform +
                      "): " +
                      e.message;
              })
              .join(" · "),
          );
      }
      if (!r.version && r.data.type)
        localStorage.recentCreativeType = r.data.type;
      open(null);
      if (media.length) {
        if (!(await upload(r.id, media)))
          return err(
            "Creative saved. Check the failed attachments below and retry.",
          );
      } else await load();
      if (again) {
        setLinks([]);
        attach([]);
        dirty.current = false;
        open({
          id: crypto.randomUUID(),
          version: 0,
          kind: "Content",
          client: r.client,
          data: {
            type: r.data.type,
            workflow: r.data.workflow,
            ...(finished
              ? { completed: r.data.completed?.slice(0, 10) }
              : { planned: r.data.planned }),
          },
        });
        requestAnimationFrame(() =>
          dialog.current
            ?.querySelector<HTMLInputElement>('[data-field="name"] input')
            ?.focus(),
        );
      } else inspect(r.id);
    } catch (e) {
      report(e as Error);
    } finally {
      saving(false);
    }
  }
  const list = rows
    .filter(
      (r) =>
        r.kind === page &&
        (page !== "Content" ||
          (subset === "completed"
            ? completedCreatives.has(r.id)
            : subset === "published"
              ? published.has(r.id)
              : true)) &&
        (page !== "Publication" ||
          subset !== "published" ||
          (r.data.outcome === "Published" &&
            rows.some((c) => c.id === r.data.content && !c.data.archived))) &&
        (page !== "Task" ||
          !!scope ||
          scopeTasks === "Everyone" ||
          (scopeTasks === "Personal" ? !r.client : !!r.client)) &&
        (page !== "Task" ||
          taskFilter === "All" ||
          (taskFilter === "Completed"
            ? !!r.data.completed
            : !r.data.completed &&
              (taskFilter !== "Overdue" ||
                (!!r.data.planned && r.data.planned < today())))) &&
        (!scope ||
          page === "Workflow" ||
          r.client === scope ||
          r.id === scope) &&
        !!r.data.archived === arch &&
        (JSON.stringify({
          ...r.data,
          logo: undefined,
          landscapeLogo: undefined,
        })
          .toLowerCase()
          .includes(q.toLowerCase()) ||
          (page === "Content" &&
            files.some(
              (f) =>
                f.record === r.id &&
                f.name.toLowerCase().includes(q.toLowerCase()),
            ))),
    )
    .sort((a, b) =>
      page === "Note"
        ? Number(!!b.data.pinned) - Number(!!a.data.pinned) ||
          b.data.day.localeCompare(a.data.day)
        : page === "Task"
          ? compareTasks(a, b)
          : page === "Content"
            ? String(
                b.data.completed || b.data.planned || b.created,
              ).localeCompare(
                String(a.data.completed || a.data.planned || a.created),
              )
            : a.data.position - b.data.position,
    );
  const [picked, pick] = state<string[] | null>(null),
    [newLead, setLead] = state("");
  useEffect(() => {
    pick(null);
    setLead("");
  }, [page, scope, q, arch, subset]);
  const assignable = (r: Row) =>
    r.kind === "Content" &&
    !r.data.archived &&
    !r.data.completed &&
    !completedCreatives.has(r.id) &&
    !cancelled.has(r.id) &&
    !published.has(r.id) &&
    clients.some((c) => c.id === r.client && !c.data.archived);
  const selection = picked
    ? list
        .filter((r) => picked.includes(r.id) && assignable(r))
        .map(({ id, version }) => ({ id, version }))
    : [];
  const blockedBatch = busy || !online || !!pending.length || !!conflict;
  async function batchWork(body: Data) {
    saving(true);
    try {
      await api("team-work", body);
      await load();
      return true;
    } catch (e) {
      report(e as Error);
      return false;
    } finally {
      saving(false);
    }
  }
  async function changeSelected(done: boolean) {
    if (
      !confirm(
        (done ? "Complete today" : "Assign lead") +
          " for " +
          selection.length +
          " creatives?",
      )
    )
      return;
    if (
      await batchWork({
        items: selection,
        ...(done ? { complete: true } : { assignee: newLead }),
      })
    )
      pick(null);
  }
  const choices: Record<string, string> = {
    assignee: "Member",
    dependsOn: "Task",
    bill: "Billing",
    campaign: "Campaign",
    workflow: "Workflow",
    content: "Content",
  };
  const visible = files.filter(
    (f) =>
      (!scope || scope === f.client) &&
      f.name.toLowerCase().includes(q.toLowerCase()) &&
      indiaDate(f.created).startsWith(month) &&
      f.mime.startsWith(mime),
  );
  async function upload(record: string, queue: File[], parent = "") {
    if (!queue.length || progress) return false;
    let ok = true;
    for (const [index, file] of queue.entries()) {
      const note = (v: string) =>
        percent(
          index + 1 + " of " + queue.length + " · " + file.name + " · " + v,
        );
      note("Uploading");
      try {
        await sendFile(record, file, parent, note);
      } catch (e) {
        ok = false;
        retryFiles((old) => [
          ...old,
          { record, file, parent, message: (e as Error).message },
        ]);
      }
    }
    percent("");
    await load();
    return ok;
  }
  function picker(record: string, parent = "") {
    return (
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(record, Array.from(e.dataTransfer.files), parent);
        }}
      >
        {parent ? "Add revision" : "Drop or attach a file"}
        <input
          type="file"
          multiple
          disabled={!!progress}
          onChange={(e) => {
            upload(record, Array.from(e.target.files || []), parent);
            e.target.value = "";
          }}
        />
      </label>
    );
  }
  function preview(f: Data) {
    const src = "/api/files/" + f.id;
    return (
      <div key={f.id}>
        {f.mime.startsWith("video") ? (
          <video
            width="100%"
            controls
            preload="none"
            poster={src + "?preview=1"}
            src={src}
          />
        ) : f.mime.startsWith("image") ? (
          <img width="100%" alt={f.name} src={src + "?preview=1"} />
        ) : null}
        <a href={src + "?download=1"}>{f.name}</a> · {size(f.bytes)} ·{" "}
        {f.parent ? "Revision" : "Original"} {indiaDate(f.created)}
        <button onClick={() => view(rows.find((r) => r.id === f.record)!)}>
          Open source
        </button>
        {picker(f.record, f.id)}
        <button
          onClick={async () => {
            if (
              !window.confirm(
                "Remove " +
                  f.name +
                  " from " +
                  rows.find((r) => r.id === f.record)?.data.name +
                  "? Original bytes are retained in private storage. Linked revisions block removal.",
              )
            )
              return;
            try {
              await api("files/" + f.id + "/archive", { confirm: f.id });
              await load();
            } catch (e) {
              report(e as Error);
            }
          }}
        >
          Remove from library
        </button>
      </div>
    );
  }
  const notice = error && (
    <p id="formError" role="alert">
      {error}
    </p>
  );
  const brand = (
    <h2>
      <b>
        <Icon name="pulse" />
      </b>{" "}
      <span>SocialPulse</span>
    </h2>
  );
  if (!ready)
    return (
      <main className="login">
        {brand}
        {error ? (
          <>
            {notice}
            <button onClick={load}>Retry</button>
          </>
        ) : (
          <p>Opening workspace…</p>
        )}
      </main>
    );
  const section =
    Object.keys(sections).find((k) => sections[k].includes(page)) || "Clients";
  const creativePage = ["Content", "Media", "Publication"].includes(page);
  const taskPage = ["Task", "Reminder"].includes(page);
  const related = current
    ? clientPages
    : creativePage || billingPage || taskPage
      ? []
      : sections[section].filter(
          (p) => !["ClientSettings", "Reminder"].includes(p),
        );
  const activePage = creativePage ? "Content" : taskPage ? "Task" : page;
  const more = current
    ? [
        "Note",
        "Campaign",
        "Timeline",
        "Contract",
        "Target",
        "Analytics",
        "Metric",
        "Festival",
        "ClientSettings",
      ]
    : [];
  const d = edit?.data || {};
  const finished =
    edit?.kind === "Content" &&
    rows.some(
      (w) =>
        w.kind === "Workflow" &&
        w.id === d.workflow &&
        w.data.category === "Complete",
    );
  const requireDate = !!(
    finished &&
    !linkOnly &&
    edit &&
    (!edit.version ||
      !completedCreatives.has(edit.id) ||
      rows.find((r) => r.id === edit.id)?.data.completed)
  );
  const issues =
    edit?.kind === "Content" && attempted
      ? creativeIssues(
          edit,
          links,
          rows,
          today(),
          linkOnly,
          !!finished,
          requireDate,
        )
      : {};
  const invalid = Object.keys(issues).length;
  const sameWork =
    edit?.kind === "Content" && d.name?.trim()
      ? rows.find(
          (r) =>
            r.kind === "Content" &&
            r.id !== edit.id &&
            !r.data.archived &&
            r.client === edit.client &&
            r.data.name.trim().toLowerCase().replace(/\s+/g, " ") ===
              d.name.trim().toLowerCase().replace(/\s+/g, " "),
        )
      : undefined;
  function queueCreativeFiles(files: File[]) {
    dirty.current = true;
    const invalid = files.find(
      (f) =>
        !f.size ||
        f.size > 512 * 1024 * 1024 ||
        !/\.(png|jpe?g|webp|mp4|mov|webm)$/i.test(f.name),
    );
    if (invalid)
      return err(
        invalid.name +
          " was not added. Choose a supported, non-empty file up to 512 MiB.",
      );
    err("");
    const next = [...media];
    for (const f of files)
      if (
        !next.some(
          (m) =>
            m.name === f.name &&
            m.size === f.size &&
            m.lastModified === f.lastModified,
        )
      )
        next.push(f);
    attach(next);
  }
  function change(k: string, v: any) {
    if (edit) {
      dirty.current = true;

      open({
        ...edit,
        data: {
          ...d,
          ...(edit.kind === "Reminder" &&
          ["planned", "lead", "completed"].includes(k)
            ? { snoozeUntil: undefined }
            : {}),
          [k]: v,
        },
      });
    }
  }
  return (
    <div
      data-page={page}
      className={"shell" + (dark ? " night" : "") + (slim ? " slim" : "")}
    >
      {" "}
      <button
        className="skip"
        onClick={() => document.querySelector("main")?.focus()}
      >
        Skip to content
      </button>
      <aside>
        {brand}
        <select
          className="mobileMenu"
          aria-label="Go to section"
          value={section}
          onChange={(e) => navigate(e.target.value)}
        >
          {Object.keys(sections).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <nav aria-label="Workspace">
          {[
            "Dashboard",
            "Calendar",
            "Creatives",
            "Tasks",
            "Clients",
            "Team",
            "Payments",
            "Reports",
            "Settings",
          ].map((key) => (
            <React.Fragment key={key}>
              {["Dashboard", "Clients", "Reports"].includes(key) && (
                <small>
                  {key === "Dashboard"
                    ? "Workspace"
                    : key === "Clients"
                      ? "Management"
                      : "Insights"}
                </small>
              )}
              <button
                title={key}
                aria-label={key}
                aria-current={section === key ? "page" : undefined}
                onClick={() => navigate(key)}
              >
                <Icon name={key} />
                <span>{key}</span>
              </button>
            </React.Fragment>
          ))}
        </nav>
        <footer>
          <button
            className="collapse"
            aria-label={slim ? "Expand sidebar" : "Collapse sidebar"}
            title="Toggle sidebar"
            onClick={() => {
              localStorage.nav = slim ? "full" : "slim";
              collapse(!slim);
            }}
          >
            <Icon name="panel" />
          </button>
          <button
            className="appearance"
            title={dark ? "Light mode" : "Dark mode"}
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              theme(!dark);
            }}
          >
            <Icon name={dark ? "sun" : "moon"} />
          </button>
        </footer>
      </aside>
      <dialog ref={palette} className="palette">
        <section>
          <h2>Find or create</h2>
          <button onClick={() => palette.current?.close()}>Close</button>
        </section>
        <input
          autoFocus
          aria-label="Search commands and records"
          value={action}
          onChange={(e) => command(e.target.value)}
          placeholder="Search commands and records"
        />
        {rows
          .filter(
            (r) =>
              action &&
              (JSON.stringify({
                ...r.data,
                logo: undefined,
                landscapeLogo: undefined,
              })
                .toLowerCase()
                .includes(action.toLowerCase()) ||
                files.some(
                  (f) =>
                    f.record === r.id &&
                    f.name.toLowerCase().includes(action.toLowerCase()),
                )),
          )
          .slice(0, 12)
          .map((r) => (
            <button
              key={r.id}
              onClick={() => {
                palette.current?.close();
                view(r);
              }}
            >
              {r.kind} · {r.data.name}
            </button>
          ))}
        {Object.keys(forms)
          .filter(
            (p) =>
              p !== "Publication" &&
              ("new " + (p === "Content" ? "creative" : p))
                .toLowerCase()
                .includes(action.toLowerCase()),
          )
          .map((p) => (
            <button
              key={p}
              onClick={() => {
                palette.current?.close();
                add(p);
              }}
            >
              {p === "Payment"
                ? "Record payment"
                : p === "Billing"
                  ? "Schedule next payment"
                  : "New " + (p === "Content" ? "creative" : p)}
            </button>
          ))}
      </dialog>
      <main tabIndex={-1}>
        <header>
          <select
            aria-label="Client scope"
            value={scope}
            onChange={(e) =>
              go(
                [
                  "Dashboard",
                  "Member",
                  "ClientSettings",
                  "Workflow",
                  "Import",
                ].includes(page)
                  ? "Client"
                  : page,
                e.target.value,
              )
            }
          >
            <option value="">All clients</option>
            {clients.map((r) => (
              <option key={r.id} value={r.id}>
                {r.data.name}
                {r.data.archived ? " (archived)" : ""}
              </option>
            ))}
          </select>
          <input
            id="search"
            aria-label="Search records"
            placeholder={current ? "Search client" : "Search all · Ctrl K"}
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Quick add"
            value=""
            onChange={(e) => add(e.target.value)}
          >
            <option value="">Quick add</option>
            {Object.keys(forms)
              .filter(
                (k) =>
                  ![
                    "Publication",
                    page,
                    ...(creativePage ||
                    page === "Dashboard" ||
                    page === "Client"
                      ? ["Content"]
                      : []),
                    ...(billingPage ? ["Payment", "Billing"] : []),
                  ].includes(k),
              )
              .map((k) => (
                <option key={k} value={k}>
                  {k === "Payment"
                    ? "Record payment"
                    : k === "Billing"
                      ? "Schedule next payment"
                      : k === "Content"
                        ? "Creative"
                        : k}
                </option>
              ))}
          </select>
        </header>
        {(!online || pending.length > 0) && (
          <article>
            {online
              ? "Connected"
              : "Offline · cached calendar and records. Reconnect for files, reports and live totals"}{" "}
            · {pending.length} pending{" "}
            <button onClick={load}>Retry sync</button>
          </article>
        )}
        {conflict && (
          <article>
            <h2>Review pending edit</h2>
            <p>
              {conflict.op.kind} · {conflict.op.data.name}
            </p>
            {Array.from(
              new Set([
                ...Object.keys(conflict.op.data),
                ...Object.keys(conflict.server?.data || {}),
              ]),
            )
              .filter(
                (k) =>
                  JSON.stringify(conflict.op.data[k]) !==
                  JSON.stringify(conflict.server?.data[k]),
              )
              .map((k) => {
                const render = (value: any) =>
                  typeof value === "string" &&
                  value.startsWith("data:image/") ? (
                    <img width="96" src={value} alt={k} />
                  ) : value == null ? (
                    "Empty"
                  ) : typeof value === "object" ? (
                    JSON.stringify(value)
                  ) : (
                    String(value)
                  );
                return (
                  <fieldset className="mergeField" key={k}>
                    <legend>{label(k)}</legend>
                    {[false, true]
                      .filter((saved) => !saved || conflict.server)
                      .map((saved) => (
                        <label key={String(saved)}>
                          <input
                            type="radio"
                            name={"merge-" + k}
                            checked={keep.includes(k) === saved}
                            onChange={() =>
                              chooseSaved(
                                saved
                                  ? [...keep, k]
                                  : keep.filter((f) => f !== k),
                              )
                            }
                          />
                          {saved ? "Saved" : "Local"}
                          <span>
                            {render(
                              (saved ? conflict.server : conflict.op).data[k],
                            )}
                          </span>
                        </label>
                      ))}
                  </fieldset>
                );
              })}
            <button
              onClick={async () => {
                const local = await vault.read();
                if (local.pending[0]?.op !== conflict.op.op) return load();
                local.pending.shift();
                await vault.write(local);
                await load();
              }}
            >
              Discard this local edit
            </button>
            {conflict.server && (
              <button
                onClick={async () => {
                  const local = await vault.read();
                  if (local.pending[0]?.op !== conflict.op.op) return load();
                  for (const k of keep) {
                    if (k in conflict.server.data)
                      local.pending[0].data[k] = conflict.server.data[k];
                    else delete local.pending[0].data[k];
                  }
                  local.pending[0].version = conflict.server.version;
                  local.pending[0].op = crypto.randomUUID();
                  await vault.write(local);
                  await load();
                }}
              >
                Save selected values
              </button>
            )}
          </article>
        )}
        {q && (
          <article className="recordSearch">
            <section>
              <strong>
                {current && !everywhere
                  ? current.data.name
                  : "Across all clients"}
              </strong>
              {current && (
                <button onClick={() => globalSearch(!everywhere)}>
                  {everywhere ? "Search this client" : "Search everywhere"}
                </button>
              )}
              <button onClick={() => search("")}>Clear search</button>
            </section>
            {rows
              .filter(
                (r) =>
                  !current ||
                  everywhere ||
                  r.client === scope ||
                  r.id === scope,
              )
              .filter(
                (r) =>
                  JSON.stringify({
                    ...r.data,
                    logo: undefined,
                    landscapeLogo: undefined,
                  })
                    .toLowerCase()
                    .includes(q.toLowerCase()) ||
                  files.some(
                    (f) =>
                      f.record === r.id &&
                      f.name.toLowerCase().includes(q.toLowerCase()),
                  ),
              )
              .slice(0, 25)
              .map((r) => (
                <button key={r.id} onClick={() => view(r)}>
                  {r.kind} · {r.data.name}
                  <small>
                    {clients.find((c) => c.id === r.client)?.data.name ||
                      (r.kind === "Task" ? "Personal" : "")}{" "}
                    {r.data.archived ? "(archived)" : ""}
                  </small>
                </button>
              ))}
            <p>No matching records</p>
          </article>
        )}
        {!edit && notice}
        <button
          className="bell"
          onClick={() => {
            go("Reminder");
            requestAnimationFrame(() => {
              const box =
                document.querySelector<HTMLDetailsElement>(".notificationList");
              if (box) box.open = true;
            });
          }}
        >
          {
            alerts.filter(
              (a) => a.state === "Unread" && (!scope || a.client === scope),
            ).length
          }{" "}
          unread
        </button>
        {current && (
          <>
            <button className="backClients" onClick={() => go("Client", "")}>
              ← All clients
            </button>
            <div className="profile">
              <Avatar client={current} />
              <div>
                <h1>{current.data.name}</h1>
                <small>
                  {current.data.archived ? "Archived · " : ""}
                  {current.data.industry}
                </small>
              </div>
            </div>
          </>
        )}
        {related.length > 1 && (
          <div className="subnav">
            {related.map((p) => (
              <button
                key={p}
                aria-current={activePage === p}
                onClick={() => go(p)}
              >
                {p === "Client" && !current ? "Directory" : title(p)}
              </button>
            ))}

            {current && (
              <select
                aria-label="More client pages"
                value={more.includes(page) ? page : ""}
                onChange={(e) => go(e.target.value)}
              >
                <option value="" disabled>
                  More
                </option>
                {more.map((p) => (
                  <option key={p} value={p}>
                    {title(p)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {page === "Reminder" && (
          <details>
            <summary>Report preparation</summary>
            {["Weekly", "Monthly"].map((period) => (
              <button
                key={period}
                onClick={() =>
                  add("Reminder", {
                    name: period + " CEO report",
                    type: "Report",
                    repeat: period,
                    count: 4,
                    planned: advance(
                      today().slice(0, 10) + "T17:00",
                      "Daily",
                      today().slice(11) >= "17:00" ? 1 : 0,
                    ),
                    lead: 60,
                  })
                }
              >
                {period} report reminder
              </button>
            ))}
          </details>
        )}
        {page === "Import" && online && <Google api={api} />}
        <details className="notificationList" hidden={page !== "Reminder"}>
          <summary>
            Notifications ·{" "}
            {alerts.filter((a) => !scope || a.client === scope).length}
          </summary>
          {page === "Reminder" &&
            alerts
              .filter((a) => !scope || a.client === scope)
              .map((a) => (
                <article key={a.id}>
                  <button
                    onClick={() => view(rows.find((r) => r.id === a.source)!)}
                  >
                    {a.summary}
                  </button>{" "}
                  {a.state} ·{" "}
                  {new Date(a.due).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  {(a.state === "Read"
                    ? ["Dismissed"]
                    : ["Read", "Dismissed"]
                  ).map((state) => (
                    <button
                      key={state}
                      onClick={() =>
                        api("alerts", { id: a.id, state })
                          .then(load)
                          .catch(report)
                      }
                    >
                      {state === "Read" ? "Mark read" : "Dismiss"}
                    </button>
                  ))}
                </article>
              ))}
        </details>{" "}
        <span role="status">{progress}</span>
        {failedUploads.map((x, i) => (
          <p key={i} role="alert">
            {x.file.name} · {x.message}{" "}
            <button
              disabled={!!progress}
              onClick={() => {
                retryFiles((old) => old.filter((y) => y !== x));
                upload(x.record, [x.file], x.parent);
              }}
            >
              Retry
            </button>
            <button
              onClick={() => retryFiles((old) => old.filter((y) => y !== x))}
            >
              Dismiss
            </button>
          </p>
        ))}
        {page === "Festival" && (
          <details>
            <summary>Indian special days · review dates before saving</summary>
            {[
              ["Republic Day", "01-26"],
              ["Independence Day", "08-15"],
              ["Gandhi Jayanti", "10-02"],
            ].map(([name, day]) => (
              <button
                key={name}
                onClick={() =>
                  add("Festival", {
                    name,
                    day:
                      String(
                        Number(today().slice(0, 4)) +
                          (day < today().slice(5, 10) ? 1 : 0),
                      ) +
                      "-" +
                      day,
                  })
                }
              >
                {name}
              </button>
            ))}
            <p>Enter regional and movable dates from your approved calendar.</p>
          </details>
        )}
        {!billingPage &&
          !["ClientSettings"].includes(page) &&
          !(page === "Client" && current) && (
            <section>
              <h1>
                {page === "Client"
                  ? "Clients"
                  : page === "Member"
                    ? "Team"
                    : creativePage
                      ? "Creatives"
                      : taskPage
                        ? "Tasks"
                        : title(page)}
              </h1>
              {creativePage && (
                <div
                  className="viewChoice"
                  role="group"
                  aria-label="Creative view"
                >
                  {(["Gallery", "List"] as const).map((v) => (
                    <button
                      key={v}
                      aria-pressed={page === "Content" && layout === v}
                      onClick={() => {
                        setLayout(v);
                        if (page !== "Content") go("Content");
                      }}
                    >
                      {v}
                    </button>
                  ))}
                  <button
                    aria-pressed={page === "Media"}
                    onClick={() => go("Media")}
                  >
                    Files
                  </button>
                </div>
              )}
              {taskPage && (
                <div className="viewChoice" role="group" aria-label="Task view">
                  {(current
                    ? ["Task", "Reminder"]
                    : ["Task", "Reminder", "Note"]
                  ).map((v) => (
                    <button
                      key={v}
                      aria-pressed={page === v}
                      onClick={() => go(v)}
                    >
                      {v === "Task" ? "To-do" : title(v)}
                    </button>
                  ))}
                </div>
              )}
              {page === "Task" && (
                <button
                  onClick={() => add("Task", { checklist: emptyChecklist() })}
                >
                  + Personal checklist
                </button>
              )}
              {creativePage ? (
                <button className="primary" onClick={() => add("Content")}>
                  + Add creative
                </button>
              ) : (
                forms[page] && (
                  <button className="primary" onClick={() => add()}>
                    + New {page.toLowerCase()}
                  </button>
                )
              )}
            </section>
          )}
        {page === "Member" && (
          <div className="teamTabs" role="group" aria-label="Team view">
            {["Workload", "Members", "Performance"].map((v) => (
              <button
                key={v}
                aria-pressed={teamView === v}
                onClick={() => {
                  archive(false);
                  teamTab(v);
                }}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        {page === "Member" && teamView !== "Members" && (
          <Team
            performance={teamView === "Performance"}
            blocked={busy || !online || !!pending.length || !!conflict}
            apply={batchWork}
            rows={rows}
            edit={open}
            query={q}
            add={add}
          />
        )}
        {creativePage && subset && (
          <section>
            <strong>
              {page === "Publication"
                ? "Platform posts"
                : subset === "completed"
                  ? "Completed creatives"
                  : "Published creatives"}{" "}
              · {list.length}
            </strong>
            <button onClick={() => go("Content")}>Show all creatives</button>
          </section>
        )}
        {scope && !current ? (
          <p>Client not found.</p>
        ) : page === "Client" || page === "ClientSettings" ? (
          current ? (
            <Workspace
              settings={page === "ClientSettings"}
              client={current}
              {...{ rows, files, summary, go, view, add }}
              edit={open}
              archive={() =>
                save({
                  ...current,
                  data: { ...current.data, archived: !current.data.archived },
                })
              }
            />
          ) : (
            <Directory {...{ list, rows, go, arch, archive }} />
          )
        ) : billingPage ? (
          <Payments
            proofs={proofs}
            removed={removed}
            manageProof={async (f, restore) => {
              await api(
                "files/" + f.id + (restore ? "/restore" : "/archive"),
                restore ? {} : { confirm: f.id },
              );
              await load();
            }}
            attachProof={async (row, file) => {
              await uploadProof(row, file);
              setFiles(await api("files"));
            }}
            rows={rows}
            scope={scope}
            edit={(r) => {
              err("");
              open(r);
            }}
            add={add}
            save={save}
          />
        ) : page === "Dashboard" ? (
          <Home {...{ online, rows, summary, events, go, view, add, files }} />
        ) : page === "Analytics" ? (
          <Reports
            openRecord={(id) => {
              const r = rows.find((x) => x.id === id);
              if (r) view(r);
            }}
            {...{ api, rows, scope, files, events, load }}
          />
        ) : page === "Import" ? (
          <Importer
            blocked={!online || !!pending.length || !!conflict}
            {...{ api, rows, scope, files, events, load }}
          />
        ) : ["Timeline", "Calendar"].includes(page) ? (
          <Agenda
            key={page + scope}
            rows={rows}
            files={files}
            timeline={page === "Timeline"}
            blocked={busy || !online || !!pending.length || !!conflict}
            profile={current ? () => open(current) : undefined}
            reschedule={async (items, day) => {
              saving(true);
              try {
                await api("reschedule", { items, day });
                await load();
                return true;
              } catch (e) {
                report(e as Error);
                return false;
              } finally {
                saving(false);
              }
            }}
            events={events.filter(
              (e) =>
                (!scope || scope === e.client) &&
                e.title.toLowerCase().includes(q.toLowerCase()),
            )}
            clients={clients}
            view={(id) => view(rows.find((r) => r.id === id)!)}
            add={(day) => add("Task", { planned: day + "T09:00" })}
            creative={(day) =>
              add(
                "Content",
                day <= today().slice(0, 10) && completeStage
                  ? { completed: day }
                  : {
                      workflow: draftStage,
                      planned: day + "T09:00",
                      approval: "Pending",
                    },
              )
            }
            move={(id, day) => {
              const r = rows.find((r) => r.id === id);
              if (
                r?.data.planned &&
                !r.data.completed &&
                !completedCreatives.has(r.id) &&
                !published.has(r.id) &&
                !cancelled.has(r.id)
              )
                save({
                  ...r,
                  data: { ...r.data, planned: day + r.data.planned.slice(10) },
                });
            }}
          />
        ) : page === "Media" ? (
          <>
            <section>
              <input
                aria-label="Month"
                type="month"
                value={month}
                onChange={(e) => filterMonth(e.target.value)}
              />
              <select value={mime} onChange={(e) => filterMime(e.target.value)}>
                <option value="">All files</option>
                {["image", "video", "application"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </section>
            <p>
              {Math.floor(storage.free / 1048576)} MiB free · Local storage ·{" "}
              {size(visible.reduce((n, f) => n + f.bytes, 0))} shown
            </p>
            <details>
              <summary>Storage by client · includes removed originals</summary>
              {storage.clients
                ?.filter((f: Data) => !scope || f.client === scope)
                .map((f: Data) => (
                  <p key={f.client}>
                    {clients.find((r) => r.id === f.client)?.data.name} ·{" "}
                    {size(f.bytes)} total ·{" "}
                    {size(
                      proofs
                        .filter((p) => p.client === f.client)
                        .reduce((n, p) => n + p.bytes, 0),
                    )}{" "}
                    payment proof ·{" "}
                    {size(
                      removed
                        .filter((p) => p.client === f.client)
                        .reduce((n, p) => n + p.bytes, 0),
                    )}{" "}
                    retained
                  </p>
                ))}
              {removed
                .filter(
                  (f) =>
                    (!scope || scope === f.client) &&
                    !rows.some(
                      (r) => r.kind === "Payment" && r.id === f.record,
                    ),
                )
                .map((f) => (
                  <button
                    key={f.id}
                    onClick={() =>
                      api("files/" + f.id + "/restore", {})
                        .then(load)
                        .catch(report)
                    }
                  >
                    Restore {f.name}
                  </button>
                ))}
            </details>
            {!visible.length && <p>No matching media files.</p>}
            {rows.some(
              (r) =>
                r.kind === "Content" &&
                !r.data.archived &&
                (!scope || r.client === scope) &&
                !files.some((f) => f.record === r.id),
            ) && (
              <details>
                <summary>Creatives without local files</summary>
                {rows
                  .filter(
                    (r) =>
                      r.kind === "Content" &&
                      !r.data.archived &&
                      (!scope || r.client === scope) &&
                      !files.some((f) => f.record === r.id),
                  )
                  .map((r) => (
                    <button key={r.id} onClick={() => view(r)}>
                      {r.data.name}
                    </button>
                  ))}
              </details>
            )}
            {Array.from(
              new Set(
                visible.map(
                  (f) => f.client + "/" + indiaDate(f.created).slice(0, 7),
                ),
              ),
            ).map((key) => {
              const group = visible.filter(
                (f) =>
                  f.client + "/" + indiaDate(f.created).slice(0, 7) === key,
              );
              return (
                <div key={key}>
                  <h2>
                    {clients.find((c) => c.id === group[0].client)?.data.name} ·{" "}
                    {key.split("/")[1]} ·{" "}
                    {size(group.reduce((n, f) => n + f.bytes, 0))}
                  </h2>
                  <div className="grid">
                    {families(group).map(({ original: f, revisions }) => (
                      <article className="asset" key={f.id}>
                        <button
                          className="recordTitle"
                          onClick={() =>
                            view(rows.find((r) => r.id === f.record)!)
                          }
                        >
                          {rows.find((r) => r.id === f.record)?.data.name}
                        </button>
                        {preview(f)}
                        {revisions.length > 0 && (
                          <details>
                            <summary>{revisions.length} revisions</summary>
                            {revisions.map(preview)}
                          </details>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        ) : page === "Member" && teamView !== "Members" ? null : forms[page] ? (
          <>
            <select
              aria-label="Record visibility"
              value={arch ? "archived" : "current"}
              onChange={(e) => archive(e.target.value === "archived")}
            >
              <option value="current">Current</option>
              <option value="archived">Archived</option>
            </select>
            {page === "Content" && !arch && list.some(assignable) && (
              <button
                className="selectWork"
                aria-pressed={!!picked}
                onClick={() => pick(picked ? null : [])}
              >
                {picked ? "Cancel selection" : "Select open work"}
              </button>
            )}
            {page === "Content" && picked && (
              <section className="batchBar">
                <strong>{selection.length} selected</strong>
                <select
                  aria-label="New lead"
                  value={newLead}
                  onChange={(e) => setLead(e.target.value)}
                >
                  <option value="">Choose lead</option>
                  {rows
                    .filter((m) => m.kind === "Member" && !m.data.archived)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.data.name}
                      </option>
                    ))}
                </select>
                <button
                  disabled={
                    blockedBatch ||
                    !selection.length ||
                    !newLead ||
                    selection.length > 100
                  }
                  onClick={() => changeSelected(false)}
                >
                  Assign
                </button>
                <button
                  disabled={
                    blockedBatch || !selection.length || selection.length > 100
                  }
                  onClick={() => changeSelected(true)}
                >
                  Complete today
                </button>
                {selection.length > 100 && (
                  <small>Select up to 100 creatives.</small>
                )}
              </section>
            )}
            {page === "Task" && !scope && (
              <select
                aria-label="Task owner"
                value={scopeTasks}
                onChange={(e) => taskScope(e.target.value)}
              >
                {["Everyone", "Personal", "Client work"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            {page === "Task" && (
              <select
                aria-label="Task status"
                value={taskFilter}
                onChange={(e) => filterTasks(e.target.value)}
              >
                {["All", "Open", "Overdue", "Completed"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            <div
              className={
                page === "Content"
                  ? "creativeLibrary " + layout
                  : page === "Task"
                    ? "grid taskList"
                    : "grid"
              }
            >
              {list.map((r, index) => (
                <Fragment key={r.id}>
                  {page === "Task" &&
                    (index === 0 ||
                      taskGroup(list[index - 1]) !== taskGroup(r)) && (
                      <h3 className="taskHeading">
                        {taskGroup(r) === "Completed" &&
                        taskFilter === "All" &&
                        !q &&
                        !arch ? (
                          <button
                            aria-expanded={showDone}
                            onClick={() => revealDone(!showDone)}
                          >
                            Completed · {list.length - index}{" "}
                            {showDone ? "−" : "+"}
                          </button>
                        ) : (
                          taskGroup(r)
                        )}
                      </h3>
                    )}
                  <article
                    hidden={
                      page === "Task" &&
                      !!r.data.completed &&
                      taskFilter === "All" &&
                      !showDone &&
                      !q &&
                      !arch
                    }
                    key={r.id}
                    style={{ borderTopColor: r.data.color }}
                    onClick={
                      page === "Content"
                        ? (e) => {
                            if (
                              !(e.target as Element).closest(
                                "button,details,a,input,label",
                              )
                            )
                              view(r);
                          }
                        : undefined
                    }
                  >
                    {picked && assignable(r) && (
                      <label className="pickWork">
                        <input
                          type="checkbox"
                          aria-label={"Select " + r.data.name}
                          checked={picked.includes(r.id)}
                          onChange={(e) =>
                            pick(
                              e.target.checked
                                ? [...picked, r.id]
                                : picked.filter((id) => id !== r.id),
                            )
                          }
                        />{" "}
                        Select
                      </label>
                    )}
                    {r.data.logo && <img width="56" src={r.data.logo} alt="" />}
                    <h2>
                      <button className="recordTitle" onClick={() => view(r)}>
                        {r.data.name}
                      </button>
                    </h2>
                    {page === "Content" && (
                      <>
                        <small className="creativeMeta">
                          {clients.find((c) => c.id === r.client)?.data.name} ·{" "}
                          {r.data.type} ·{" "}
                          {rows.find((w) => w.id === r.data.workflow)?.data
                            .name || "Unknown status"}
                          {r.data.completed || r.data.planned
                            ? " · " +
                              new Date(
                                (r.data.completed || r.data.planned).slice(
                                  0,
                                  10,
                                ),
                              ).toLocaleDateString("en-IN", {
                                dateStyle: "medium",
                                timeZone: "UTC",
                              })
                            : ""}
                        </small>
                        {(() => {
                          const f = coverFile(files, r);
                          return f ? (
                            <div className="cover">
                              <img
                                loading="lazy"
                                src={"/api/files/" + f.id + "?preview=1"}
                                alt={r.data.name}
                              />
                            </div>
                          ) : (
                            <span
                              className="missingPreview"
                              title="No local preview"
                            >
                              <Icon name="Creatives" />
                              <span className="sr">No local preview</span>
                            </span>
                          );
                        })()}

                        {completedCreatives.has(r.id) &&
                          !published.has(r.id) && (
                            <small>No publication recorded</small>
                          )}
                        <details className="creativeExtras">
                          <summary>Actions</summary>
                          <button disabled={busy} onClick={() => open(r)}>
                            Edit
                          </button>
                          {completeAction(r)}
                          <button
                            onClick={() =>
                              open({
                                id: crypto.randomUUID(),
                                kind: "Content",
                                version: 0,
                                client: r.client,
                                data: {
                                  name: r.data.name + " copy",
                                  type: r.data.type,
                                  caption: r.data.caption,
                                  hashtags: r.data.hashtags,
                                  workflow: draftStage,
                                  approval: "Pending",
                                },
                              })
                            }
                          >
                            Duplicate creative
                          </button>
                          <button onClick={() => addLinks(r)}>
                            Record publication
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              save({
                                ...r,
                                data: { ...r.data, archived: !arch },
                              })
                            }
                          >
                            {arch ? "Restore" : "Archive"}
                          </button>
                        </details>
                      </>
                    )}
                    {page === "Task" && (
                      <small>
                        {r.client
                          ? clients.find((c) => c.id === r.client)?.data.name
                          : "Personal"}
                      </small>
                    )}
                    {page === "Festival" && !arch && (
                      <button
                        onClick={() =>
                          open({
                            kind: "Content",
                            id: crypto.randomUUID(),
                            version: 0,
                            client: r.client,
                            data: {
                              name: r.data.name,
                              type: "Poster",
                              planned: r.data.day + "T09:00",
                              workflow: draftStage,
                              approval: "Pending",
                            },
                          })
                        }
                      >
                        Create festival creative
                      </button>
                    )}
                    {page === "Task" && !arch && (
                      <label className="inlinePriority">
                        Priority
                        <select
                          value={r.data.priority || "Normal"}
                          disabled={busy}
                          onChange={async (e) => {
                            const priority = e.target.value;
                            saving(true);
                            try {
                              await save({
                                ...r,
                                data: { ...r.data, priority },
                              });
                            } finally {
                              saving(false);
                            }
                          }}
                        >
                          {["Low", "Normal", "High", "Urgent"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    {taskActionsFor(r)}
                    {page === "Reminder" && !arch && (
                      <section>
                        <button
                          onClick={() =>
                            save({
                              ...r,
                              data: {
                                ...r.data,
                                snoozeUntil: undefined,
                                completed: r.data.completed
                                  ? undefined
                                  : today(),
                              },
                            })
                          }
                        >
                          {r.data.completed ? "Reopen" : "Complete"}
                        </button>
                        {!r.data.completed && (
                          <button
                            onClick={() =>
                              save({
                                ...r,
                                data: {
                                  ...r.data,
                                  snoozeUntil: new Date(
                                    Date.now() + 19800000 + 900000,
                                  )
                                    .toISOString()
                                    .slice(0, 16),
                                },
                              })
                            }
                          >
                            Remind in 15 minutes
                          </button>
                        )}
                      </section>
                    )}
                    {page !== "Content" &&
                      Object.entries(r.data)
                        .filter(
                          ([k, v]) =>
                            ![
                              "logo",
                              "landscapeLogo",
                              "checklist",
                              ...(page === "Task" && !arch ? ["priority"] : []),
                              "color",
                              "name",
                              "archived",
                            ].includes(k) &&
                            v !== "" &&
                            v != null,
                        )
                        .map(([k, v]) => (
                          <p key={k}>
                            <small>{label(k)}</small>
                            <br />
                            {k === "body"
                              ? String(v)
                                  .split("\n")
                                  .map((s, i) => (
                                    <span style={{ display: "block" }} key={i}>
                                      {s.startsWith("# ") ? (
                                        <strong>{s.slice(2)}</strong>
                                      ) : s.startsWith("- ") ? (
                                        "• " + s.slice(2)
                                      ) : /^\[[ x]\]/.test(s) ? (
                                        <>
                                          <input
                                            type="checkbox"
                                            checked={s[1] === "x"}
                                            onChange={() =>
                                              save({
                                                ...r,
                                                data: {
                                                  ...r.data,
                                                  body: String(v)
                                                    .split("\n")
                                                    .map((line, j) =>
                                                      j === i
                                                        ? (s[1] === "x"
                                                            ? "[ ]"
                                                            : "[x]") +
                                                          s.slice(3)
                                                        : line,
                                                    )
                                                    .join("\n"),
                                                },
                                              })
                                            }
                                          />
                                          {s.slice(3)}
                                        </>
                                      ) : (
                                        s
                                      )}
                                    </span>
                                  ))
                              : r.kind === "Task" &&
                                  ["planned", "completed"].includes(k)
                                ? taskTime(String(v))
                                : k === "budget"
                                  ? money(Number(v), r.data.currency)
                                  : choices[k]
                                    ? rows.find((o) => o.id === v)?.data.name
                                    : String(v)}
                          </p>
                        ))}
                    {page === "Note" && (
                      <>
                        {page === "Note" &&
                          files.filter((f) => f.record === r.id).map(preview)}
                        {picker(r.id)}
                      </>
                    )}
                    {page === "Content" && (
                      <div
                        className="creativePosts"
                        aria-label="Recorded publications"
                      >
                        {rows
                          .filter(
                            (p) =>
                              p.kind === "Publication" &&
                              !p.data.archived &&
                              p.data.content === r.id,
                          )
                          .map((p) => (
                            <span key={p.id}>
                              {p.data.platform} · {p.data.outcome}
                            </span>
                          ))}
                      </div>
                    )}
                    {page === "Note" &&
                      ["Task", "Reminder"].map((kind) => (
                        <button
                          key={kind}
                          onClick={() =>
                            open({
                              id: crypto.randomUUID(),
                              kind,
                              version: 0,
                              client: r.client,
                              data: {
                                name: r.data.name,
                                type: r.data.type,
                                source: r.id,
                                ...(kind === "Task"
                                  ? {
                                      description: r.data.body,
                                      checklist: noteItems(r.data.body),
                                    }
                                  : {}),
                              },
                            })
                          }
                        >
                          Create {kind}
                        </button>
                      ))}
                    {summary.bills
                      ?.filter(
                        (b: Data) =>
                          b.id === r.id ||
                          (r.kind === "Client" && b.client === r.id),
                      )
                      .map((b: Data) => (
                        <p key={b.id}>
                          {b.data.name} ·{" "}
                          {b.balance
                            ? b.data.due < today().slice(0, 10)
                              ? "Overdue"
                              : "Outstanding"
                            : "Paid"}{" "}
                          · {b.data.currency} {b.balance / 100}
                        </p>
                      ))}
                    {summary.targets
                      ?.filter(
                        (b: Data) =>
                          b.id === r.id ||
                          (r.kind === "Client" && b.client === r.id),
                      )
                      .map((b: Data) => (
                        <p key={b.id}>
                          {b.data.month} · {b.data.type} · {b.count}/
                          {b.data.quantity} ·{" "}
                          {b.percent == null ? "N/A" : b.percent + "%"}
                        </p>
                      ))}
                    {page === "Contract" && !arch && (
                      <div>
                        <p>
                          {Math.round(
                            (Date.parse(r.data.end) -
                              Date.parse(today().slice(0, 10))) /
                              86400000,
                          )}{" "}
                          days to end
                        </p>
                        <button
                          onClick={() =>
                            open({
                              id: crypto.randomUUID(),
                              client: r.client,
                              kind: "Contract",
                              version: 0,
                              data: {
                                ...r.data,
                                start: advance(r.data.end, "Daily", 1),
                                end: advance(r.data.end, "Monthly", 12),
                                renewal: advance(r.data.renewal, "Monthly", 12),
                              },
                            })
                          }
                        >
                          Renew as new contract
                        </button>
                      </div>
                    )}
                    {page === "Campaign" && (
                      <div>
                        {r.data.status === "Active" &&
                          r.data.end < today().slice(0, 10) && (
                            <strong>End date passed · Review status</strong>
                          )}
                        <h3>Linked work</h3>
                        {rows
                          .filter(
                            (w) => w.data.campaign === r.id && !w.data.archived,
                          )
                          .map((w) => (
                            <button
                              className="workRow"
                              key={w.id}
                              onClick={() => view(w)}
                            >
                              {w.data.name} ·{" "}
                              {w.kind === "Content"
                                ? w.data.workflow
                                : w.data.completed
                                  ? "Completed"
                                  : "Open"}
                            </button>
                          ))}
                        {!arch && (
                          <button
                            onClick={() =>
                              open({
                                id: crypto.randomUUID(),
                                kind: "Content",
                                version: 0,
                                client: r.client,
                                data: {
                                  campaign: r.id,
                                  name: r.data.name,
                                  type:
                                    localStorage.recentCreativeType ||
                                    undefined,
                                  workflow: completeStage ?? draftStage,
                                  completed: completeStage
                                    ? today().slice(0, 10)
                                    : undefined,
                                  approval: completeStage
                                    ? undefined
                                    : "Pending",
                                },
                              })
                            }
                          >
                            Add campaign creative
                          </button>
                        )}
                      </div>
                    )}
                    {page === "Campaign" && !arch && (
                      <button
                        onClick={() =>
                          open({
                            id: crypto.randomUUID(),
                            version: 0,
                            client: r.client,
                            kind: "Task",
                            data: {
                              campaign: r.id,
                              name: r.data.name,
                              type: "Campaign",
                            },
                          })
                        }
                      >
                        Link task
                      </button>
                    )}
                    {page !== "Content" && (
                      <button disabled={busy} onClick={() => open(r)}>
                        Edit
                      </button>
                    )}{" "}
                    {page !== "Content" && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          (arch ||
                            r.kind !== "Workflow" ||
                            confirm(
                              "Archive " +
                                r.data.name +
                                "? " +
                                rows.filter(
                                  (x) =>
                                    x.kind === "Content" &&
                                    x.data.workflow === r.id,
                                ).length +
                                " creatives use this workflow.",
                            )) &&
                          save({ ...r, data: { ...r.data, archived: !arch } })
                        }
                      >
                        {arch ? "Restore" : "Archive"}
                      </button>
                    )}
                  </article>
                </Fragment>
              ))}
            </div>
            {!list.length && (
              <article className="empty">
                <h2>
                  {q || arch
                    ? "No matching records"
                    : page === "Content"
                      ? "No creatives yet"
                      : "Your " + page.toLowerCase() + " list is empty"}
                </h2>
                <p>
                  {q || arch
                    ? "Try another filter."
                    : page === "Content"
                      ? "Choose Add creative to record work or attach media."
                      : "Use the new " +
                        page.toLowerCase() +
                        " button to add your first record."}
                </p>
              </article>
            )}
          </>
        ) : (
          <p>Planned for a later phase.</p>
        )}
      </main>
      {focused && (
        <Detail
          key={focused.id}
          archivePost={async (p) => {
            saving(true);
            try {
              await save({ ...p, data: { ...p.data, archived: true } });
            } finally {
              saving(false);
            }
          }}
          taskActions={
            focused.kind === "Content" ? (
              <>
                {completeAction(focused)}
                <details>
                  <summary>Manage publication history</summary>
                  <button
                    disabled={busy || focused.data.archived}
                    onClick={() => {
                      inspect("");
                      open({
                        kind: "Publication",
                        version: 0,
                        id: crypto.randomUUID(),
                        client: focused.client,
                        data: { content: focused.id, name: focused.data.name },
                      });
                    }}
                  >
                    Record outcome
                  </button>
                  {rows
                    .filter(
                      (p) =>
                        p.kind === "Publication" &&
                        p.data.content === focused.id &&
                        p.data.archived,
                    )
                    .map((p) => (
                      <section key={p.id}>
                        <span>
                          {p.data.platform} · {p.data.actual.replace("T", " ")}{" "}
                          · {p.data.outcome}
                        </span>
                        <button
                          disabled={busy}
                          onClick={async () => {
                            saving(true);
                            try {
                              await save({
                                ...p,
                                data: { ...p.data, archived: !p.data.archived },
                              });
                            } finally {
                              saving(false);
                            }
                          }}
                        >
                          {p.data.archived ? "Restore" : "Archive"}
                        </button>
                      </section>
                    ))}
                </details>
                {notice}
              </>
            ) : (
              taskActionsFor(focused)
            )
          }
          busy={busy}
          row={focused}
          rows={rows}
          files={files}
          close={() => inspect("")}
          edit={open}
          move={view}
          link={addLinks}
        />
      )}
      {edit && (
        <dialog
          ref={dialog}
          className={
            edit.kind === "Client"
              ? "clientEditor"
              : edit.kind === "Task"
                ? "taskEditor"
                : edit.kind === "Content"
                  ? "creativeEditor"
                  : undefined
          }
          aria-labelledby={
            !["Billing", "Payment"].includes(edit.kind)
              ? "editorTitle"
              : undefined
          }
          onChangeCapture={() => {
            if (edit.kind === "Content" && error) err("");
            dirty.current = true;
          }}
          onCancel={(e) => {
            e.preventDefault();
            cancelEditor();
          }}
        >
          {["Payment", "Billing"].includes(edit.kind) ? (
            <PaymentForm
              key={edit.id}
              row={edit}
              rows={rows}
              error={error}
              cancel={cancelEditor}
              submit={savePayment}
            />
          ) : (
            <form
              noValidate={edit.kind === "Content"}
              onSubmit={(e) => {
                e.preventDefault();
                if (edit.kind === "Content") {
                  err("");
                  const errors = creativeIssues(
                    edit,
                    links,
                    rows,
                    today(),
                    linkOnly,
                    !!finished,
                    requireDate,
                  );
                  if (Object.keys(errors).length) {
                    attempt((v) => v + 1);
                    return;
                  }
                  if (!e.currentTarget.reportValidity()) return;
                }
                submit(
                  edit,
                  (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                    "value",
                  ) === "another",
                );
              }}
            >
              <h2 id="editorTitle">
                {linkOnly
                  ? "Add links · " + d.name
                  : edit.kind === "Content"
                    ? edit.version
                      ? "Edit creative"
                      : "Add creative"
                    : (edit.version ? "Edit " : "New ") +
                      edit.kind.toLowerCase()}
              </h2>
              {edit.kind === "Content" && (
                <small className="requiredNote">
                  <span aria-hidden="true">*</span> Required fields
                  {!linkOnly
                    ? " · Media and publication links are optional."
                    : ""}
                </small>
              )}
              {edit.kind === "Client" && (
                <div className="clientJump">
                  {["Details", "Social", "Branding"].map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        const area =
                          dialog.current?.querySelector<HTMLElement>(
                            ".clientFields",
                          );
                        const target = area?.querySelector<HTMLElement>(
                          ["input", ".socialProfiles", ".logoHeading"][i],
                        );
                        if (area && target) {
                          area.scrollTop = i
                            ? target.getBoundingClientRect().top -
                              area.getBoundingClientRect().top +
                              area.scrollTop -
                              12
                            : 0;
                          target.focus({ preventScroll: true });
                        }
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <div
                className={
                  edit.kind === "Content"
                    ? "creativeFields"
                    : edit.kind === "Client"
                      ? "clientFields"
                      : "plainFields"
                }
              >
                {edit.kind === "Content" && !linkOnly && (
                  <>
                    {(edit.version > 0 ||
                      (!!scope && edit.client === scope)) && (
                      <small>
                        {clients.find((c) => c.id === edit.client)?.data.name}
                      </small>
                    )}
                    {sameWork && (
                      <small role="status">
                        Similar creative for this client · {sameWork.data.name}{" "}
                        · {sameWork.data.type} ·{" "}
                        {(
                          sameWork.data.completed ||
                          sameWork.data.planned ||
                          "No date"
                        ).slice(0, 10)}
                        . Check before saving a second copy.
                      </small>
                    )}
                    {finished && d.planned && (
                      <small>
                        Original deadline · {taskTime(d.planned)}. Record the
                        actual work date separately.
                      </small>
                    )}
                    {finished && !d.completed && !requireDate && (
                      <small>
                        Enter the work date to include this creative in monthly
                        production totals.
                      </small>
                    )}
                  </>
                )}
                {!linkOnly && edit.kind === "Task" && edit.version > 0 ? (
                  <p className="taskOwner">
                    <small>Owner</small>{" "}
                    {edit.client
                      ? clients.find((c) => c.id === edit.client)?.data.name ||
                        "Unavailable client"
                      : "Personal"}
                  </p>
                ) : (
                  !linkOnly &&
                  !["Workflow", "Member", "Client"].includes(edit.kind) &&
                  !(
                    edit.kind === "Content" &&
                    (edit.version > 0 || edit.client === scope)
                  ) && (
                    <label>
                      {edit.kind === "Task" && d.checklist
                        ? "Client (optional)"
                        : "Client"}
                      <select
                        aria-label={
                          edit.kind === "Content" ? "Client" : undefined
                        }
                        required={!(edit.kind === "Task" && d.checklist)}
                        disabled={!!edit.version || !!d.source || !!d.campaign}
                        value={edit.client || ""}
                        onChange={(e) =>
                          open({
                            ...edit,
                            client: e.target.value || null,
                            data: {
                              ...d,
                              dependsOn: undefined,
                              content: undefined,
                              ...(!e.target.value
                                ? { assignee: undefined, repeat: undefined }
                                : {}),
                            },
                          })
                        }
                      >
                        {edit.kind !== "Task" && !edit.client && (
                          <option value="">Choose a client</option>
                        )}
                        {edit.kind === "Task" &&
                          !d.source &&
                          !d.campaign &&
                          !d.content &&
                          (d.checklist || !edit.client) && (
                            <option value="">
                              {d.checklist
                                ? "Personal · No client"
                                : "Choose a client"}
                            </option>
                          )}
                        {clients
                          .filter(
                            (c) =>
                              !c.data.archived ||
                              (edit.version && c.id === edit.client),
                          )
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.data.name}
                            </option>
                          ))}
                      </select>
                      {edit.kind === "Content" && (
                        <FieldHint issues={issues} field="client" />
                      )}
                    </label>
                  )
                )}
                {edit.kind === "Contract" && d.renewal && (
                  <p>
                    Renewal reminder · {d.renewal}.{" "}
                    {d.end === d.renewal
                      ? "One alert covers renewal and end."
                      : "End reminder · " + (d.end || "Choose an end date")}
                    {d.renewal > d.end && d.end
                      ? " · Renewal is after the contract ends. Check dates."
                      : ""}
                  </p>
                )}
                {edit.kind === "Festival" && !edit.version && (
                  <details>
                    <summary>Also schedule for other clients</summary>
                    {clients
                      .filter((c) => !c.data.archived && c.id !== edit.client)
                      .map((c) => (
                        <label key={c.id}>
                          <input
                            type="checkbox"
                            checked={extraClients.includes(c.id)}
                            onChange={(e) =>
                              chooseClients(
                                e.target.checked
                                  ? [...extraClients, c.id]
                                  : extraClients.filter((x) => x !== c.id),
                              )
                            }
                          />
                          {c.data.name}
                        </label>
                      ))}
                  </details>
                )}
                {!linkOnly &&
                  forms[edit.kind].split(" ").map((k) =>
                    k === "lead" ? (
                      <LeadPicker
                        key={k}
                        value={d.lead}
                        defaultMinutes={edit.kind === "Target" ? 4320 : 30}
                        change={(v) => change("lead", v)}
                      />
                    ) : k === "checklist" ? (
                      <ChecklistEditor
                        key={k}
                        fixed={!!edit.version && !edit.client}
                        items={d.checklist}
                        change={(items) => {
                          err("");
                          change("checklist", items);
                        }}
                      />
                    ) : edit.kind === "Task" &&
                      ((k === "completed" && d.checklist) ||
                        (k === "type" &&
                          !edit.version &&
                          !d.type)) ? null : k === "handles" ? (
                      <ProfileFields
                        key={edit.id}
                        text={d.handles || ""}
                        onChange={(v) => change("handles", v)}
                      />
                    ) : (
                      <Fragment key={k}>
                        {k === "logo" && (
                          <h3 className="logoHeading" tabIndex={-1}>
                            Brand logos{" "}
                            <small>PNG, JPEG or WebP · Up to 2 MB each</small>
                          </h3>
                        )}
                        <div className="fieldSlot" data-field={k}>
                          {[
                            "planned",
                            "day",
                            "start",
                            "end",
                            "renewal",
                            "due",
                            "actual",
                            "completed",
                          ].includes(k) ? (
                            <DateField
                              title={
                                edit.kind === "Content" && k === "planned"
                                  ? finished
                                    ? "Work date and time (IST)"
                                    : "Planned date and time (IST)"
                                  : label(k)
                              }
                              value={
                                finished && k === "planned"
                                  ? d.completed || ""
                                  : (d[k] ?? "")
                              }
                              allowDateOnly={finished && k === "planned"}
                              timed={
                                k === "planned" ||
                                k === "completed" ||
                                (k === "actual" && d.actual?.length !== 10)
                              }
                              required={
                                [
                                  "day",
                                  "start",
                                  "end",
                                  "renewal",
                                  "actual",
                                ].includes(k) ||
                                (k === "planned" &&
                                  (edit.kind === "Reminder" || requireDate))
                              }
                              change={(v) =>
                                change(
                                  finished && k === "planned" ? "completed" : k,
                                  v,
                                )
                              }
                            />
                          ) : (
                            <label>
                              {edit.kind === "Content" && k === "workflow"
                                ? "Status"
                                : edit.kind === "Task" && k === "type"
                                  ? "Category (optional)"
                                  : label(k)}
                              {k === "color" && (
                                <output>{d.color || "#4058da"}</output>
                              )}
                              {k === "pinned" ? (
                                <input
                                  type="checkbox"
                                  checked={!!d[k]}
                                  onChange={(e) => change(k, e.target.checked)}
                                />
                              ) : choices[k] ? (
                                <select
                                  required={
                                    !["Task", "Note"].includes(edit.kind)
                                  }
                                  value={d[k] || ""}
                                  onChange={(e) =>
                                    change(k, e.target.value || undefined)
                                  }
                                >
                                  <option value="">Choose…</option>
                                  {rows
                                    .filter(
                                      (r) =>
                                        r.kind === choices[k] &&
                                        (!r.client ||
                                          r.client === edit.client) &&
                                        (!r.data.archived || r.id === d[k]),
                                    )
                                    .sort(
                                      (a, b) =>
                                        a.data.position - b.data.position,
                                    )
                                    .map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.data.name}
                                      </option>
                                    ))}
                                </select>
                              ) : k === "logo" || k === "landscapeLogo" ? (
                                <>
                                  <span className="logoBox">
                                    {d[k] ? (
                                      <img
                                        className="brandPreview"
                                        src={d[k]}
                                        alt=""
                                      />
                                    ) : (
                                      <svg
                                        width="34"
                                        height="34"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        aria-hidden="true"
                                      >
                                        <rect
                                          x="3"
                                          y="3"
                                          width="18"
                                          height="18"
                                          rx="3"
                                        />
                                        <circle cx="9" cy="9" r="2" />
                                        <path d="m3 18 5-5 4 4 5-6 4 5" />
                                      </svg>
                                    )}
                                    <span>
                                      {d[k] ? "Replace logo" : "Choose logo"}
                                    </span>
                                  </span>
                                  <input
                                    type="file"
                                    aria-label={label(k)}
                                    disabled={busy}
                                    accept=".png,.jpg,.jpeg,.jfif,.webp,image/jpeg,image/png,image/webp"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      e.target.value = "";
                                      err("");
                                      saving(true);
                                      try {
                                        const src = await readLogo(file);
                                        open((current) =>
                                          current && current.id === edit.id
                                            ? {
                                                ...current,
                                                data: {
                                                  ...current.data,
                                                  [k]: src,
                                                },
                                              }
                                            : current,
                                        );
                                      } catch (error) {
                                        err(
                                          label(k) +
                                            " · " +
                                            (error as Error).message,
                                        );
                                      } finally {
                                        saving(false);
                                      }
                                    }}
                                  />
                                </>
                              ) : k === "budget" ? (
                                <>
                                  <input
                                    name="budget"
                                    type="number"
                                    required
                                    min="0"
                                    max="10000000000"
                                    step="0.01"
                                    defaultValue={
                                      d.budget == null ? "" : d.budget / 100
                                    }
                                    onChange={(e) =>
                                      change(
                                        k,
                                        e.target.value === ""
                                          ? undefined
                                          : Math.round(
                                              e.target.valueAsNumber * 100,
                                            ),
                                      )
                                    }
                                  />
                                  <small>
                                    Enter whole currency units and decimals ·{" "}
                                    {money(
                                      d.budget || 0,
                                      /^[A-Z]{3}$/.test(d.currency)
                                        ? d.currency
                                        : "INR",
                                    )}
                                  </small>
                                </>
                              ) : options[k] ? (
                                <select
                                  required={!["approval", "basis"].includes(k)}
                                  disabled={k === "category" && !!edit.version}
                                  value={d[k] || ""}
                                  onChange={(e) => change(k, e.target.value)}
                                >
                                  <option value="">
                                    {k === "approval"
                                      ? "Not recorded"
                                      : "Choose…"}
                                  </option>
                                  {options[k].map((o) => (
                                    <option key={o}>{o}</option>
                                  ))}
                                </select>
                              ) : [
                                  "description",
                                  "guidelines",
                                  "caption",
                                  "feedback",
                                  "body",
                                ].includes(k) ? (
                                <textarea
                                  aria-label={
                                    k === "caption" ? "Caption" : undefined
                                  }
                                  required={
                                    edit.kind === "Note" && k === "body"
                                  }
                                  value={d[k] || ""}
                                  onChange={(e) => change(k, e.target.value)}
                                />
                              ) : (
                                <input
                                  maxLength={
                                    edit.kind === "Content" &&
                                    ["name", "type"].includes(k)
                                      ? 180
                                      : undefined
                                  }
                                  pattern={
                                    edit.kind === "Content" &&
                                    ["name", "type"].includes(k)
                                      ? ".*\\S.*"
                                      : undefined
                                  }
                                  min={
                                    edit.kind === "Content" && k === "lead"
                                      ? 0
                                      : undefined
                                  }
                                  max={
                                    edit.kind === "Content" && k === "lead"
                                      ? 525600
                                      : undefined
                                  }
                                  list={
                                    k === "type" &&
                                    ["Target", "Content"].includes(edit.kind)
                                      ? "creativeTypes"
                                      : undefined
                                  }
                                  required={
                                    [
                                      "name",
                                      "position",
                                      "month",
                                      "quantity",
                                      "platform",
                                      "objective",
                                      "provenance",
                                    ].includes(k) ||
                                    (k === "type" && edit.kind !== "Task") ||
                                    (k === "services" &&
                                      edit.kind === "Contract")
                                  }
                                  aria-describedby={
                                    error ? "formError" : undefined
                                  }
                                  type={
                                    k === "month"
                                      ? "month"
                                      : [
                                            "views",
                                            "likes",
                                            "reach",
                                            "shares",
                                            "impressions",
                                            "replies",
                                            "reposts",
                                            "amount",
                                            "budget",
                                            "quantity",
                                            "position",
                                            "lead",
                                          ].includes(k)
                                        ? "number"
                                        : k === "website"
                                          ? "url"
                                          : ["email", "color"].includes(k)
                                            ? k
                                            : "text"
                                  }
                                  placeholder={
                                    edit.kind === "Content"
                                      ? (
                                          {
                                            name: "Give this creative a title",
                                            type: "Reel, Poster or custom type",
                                            platforms: "Instagram, Facebook",
                                            lead: "30",
                                          } as Record<string, string>
                                        )[k]
                                      : edit.kind === "Client"
                                        ? (
                                            {
                                              colors: "#4058DA, #FFFFFF",
                                              fonts: "e.g. Inter, Lora",
                                              website: "https://",
                                              services:
                                                "e.g. Reels, photography",
                                            } as Record<string, string>
                                          )[k]
                                        : undefined
                                  }
                                  value={
                                    d[k] ?? (k === "color" ? "#4058da" : "")
                                  }
                                  onChange={(e) =>
                                    change(
                                      k,
                                      e.target.type === "number"
                                        ? e.target.value === ""
                                          ? undefined
                                          : e.target.valueAsNumber
                                        : e.target.value,
                                    )
                                  }
                                />
                              )}
                            </label>
                          )}
                          {edit.kind === "Content" && k === "type" && (
                            <div className="chips">
                              {["Poster", "Reel", "Banner", "Story"].map(
                                (t) => (
                                  <button
                                    type="button"
                                    key={t}
                                    aria-pressed={d.type === t}
                                    onClick={() => change(k, t)}
                                  >
                                    {t}
                                  </button>
                                ),
                              )}
                            </div>
                          )}
                          {edit.kind === "Content" &&
                            k === "planned" &&
                            finished && (
                              <div className="workDates">
                                {["Today", "Yesterday"].map((name, i) => {
                                  const day = advance(
                                    today().slice(0, 10),
                                    "Daily",
                                    -i,
                                  );
                                  return (
                                    <button
                                      type="button"
                                      key={name}
                                      aria-pressed={
                                        d.completed?.startsWith(day) || false
                                      }
                                      onClick={() =>
                                        change(
                                          "completed",
                                          day + (d.completed?.slice(10) || ""),
                                        )
                                      }
                                    >
                                      {name}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          {["logo", "landscapeLogo"].includes(k) && d[k] && (
                            <button
                              type="button"
                              className="removeLogo"
                              disabled={busy}
                              aria-label={"Remove " + label(k).toLowerCase()}
                              onClick={() => {
                                change(k, undefined);
                                err("");
                              }}
                            >
                              Remove
                            </button>
                          )}
                          {edit.kind === "Content" && (
                            <FieldHint field={k} issues={issues} />
                          )}
                        </div>
                      </Fragment>
                    ),
                  )}
                <datalist id="creativeTypes">
                  {Array.from(
                    new Set([
                      "Reel",
                      "Poster",
                      "Banner",
                      "Story",
                      ...rows
                        .filter((c) => c.kind === "Content")
                        .map((c) => c.data.type),
                    ]),
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </datalist>
                {edit.kind === "Reminder" && !edit.version && (
                  <fieldset>
                    <legend>Schedule</legend>
                    <label>
                      Repeat
                      <select
                        aria-label="Repeat"
                        value={d.repeat || "Once"}
                        onChange={(e) =>
                          open({
                            ...edit,
                            data: {
                              ...d,
                              repeat: e.target.value,
                              count: d.count || 4,
                            },
                          })
                        }
                      >
                        {["Once", "Daily", "Weekly", "Monthly"].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    {d.repeat && d.repeat !== "Once" && (
                      <>
                        <label>
                          Occurrences including first
                          <input
                            type="number"
                            min="2"
                            max="52"
                            required
                            value={d.count || ""}
                            onChange={(e) =>
                              change("count", Number(e.target.value))
                            }
                          />
                        </label>
                        <small>
                          Creates separate reminders. Edit each date
                          independently.
                        </small>
                        {d.planned && (
                          <p>
                            {Array.from(
                              { length: Math.min(52, Math.max(0, d.count)) },
                              (_, i) =>
                                taskTime(advance(d.planned, d.repeat, i)),
                            ).join(" · ")}
                          </p>
                        )}
                      </>
                    )}
                  </fieldset>
                )}
                {edit.kind === "Content" && (
                  <>
                    {!linkOnly && (
                      <div
                        className="mediaQueue"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          queueCreativeFiles(Array.from(e.dataTransfer.files));
                        }}
                      >
                        <label>
                          Drop media here or choose files
                          <input
                            type="file"
                            multiple
                            accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.mov"
                            onChange={(e) => {
                              const files = Array.from(
                                e.currentTarget.files || [],
                              );
                              e.currentTarget.value = "";
                              queueCreativeFiles(files);
                            }}
                          />
                        </label>
                        <small>
                          Optional · PNG, JPEG, WebP, MP4, MOV or WebM · 512 MiB
                          per file
                        </small>
                        {media.map((file, i) => (
                          <section key={i}>
                            <LocalPreview file={file} known={knownFiles} />
                            <button
                              type="button"
                              aria-label={"Remove " + file.name}
                              onClick={() =>
                                attach(media.filter((f) => f !== file))
                              }
                            >
                              Remove
                            </button>
                          </section>
                        ))}
                      </div>
                    )}
                    {(!edit.version || linkOnly) && (
                      <Links
                        key={edit.id}
                        workDay={d.completed?.slice(0, 10)}
                        links={links}
                        issues={issues}
                        set={(next) => {
                          dirty.current = true;
                          setLinks(next);
                        }}
                      />
                    )}{" "}
                    {!linkOnly && (
                      <CreativeExtras
                        key={edit.id}
                        row={edit}
                        rows={rows}
                        files={files}
                        finished={finished}
                        change={change}
                      />
                    )}
                    {media.length > 0 && (
                      <small>
                        {media.some((m) =>
                          files.some(
                            (f) =>
                              f.client === edit.client &&
                              f.name === m.name &&
                              f.bytes === m.size,
                          ),
                        )
                          ? "A file with this name and size already exists for this client. Check before saving."
                          : ""}
                      </small>
                    )}
                  </>
                )}
                {!linkOnly && ["Task", "Content"].includes(edit.kind) && (
                  <Assignment
                    history={api}
                    key={edit.id}
                    row={edit}
                    rows={rows}
                    change={change}
                  />
                )}
              </div>
              {edit.kind === "Workflow" &&
                rows.some(
                  (r) =>
                    r.kind === "Workflow" &&
                    r.id !== edit.id &&
                    !r.data.archived &&
                    r.data.position === Number(d.position),
                ) && (
                  <p role="status">
                    Another stage uses this display order. Choose a different
                    number for a distinct position.
                  </p>
                )}
              {invalid ? (
                <p className="creativeAlert" role="alert">
                  {invalid === 1
                    ? "Check the highlighted field."
                    : "Check the " + invalid + " highlighted fields."}
                </p>
              ) : (
                notice
              )}
              <section>
                <button type="button" onClick={cancelEditor}>
                  Cancel
                </button>
                <button disabled={busy} className="primary">
                  {busy ? "Saving…" : "Save"}
                </button>
                {edit.kind === "Content" &&
                  !edit.version &&
                  !linkOnly &&
                  online &&
                  !pending.length &&
                  !conflict && (
                    <button disabled={busy} type="submit" value="another">
                      Save & add another
                    </button>
                  )}
              </section>
            </form>
          )}
        </dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
