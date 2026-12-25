import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type Data = Record<string, any>;
type Row = {
  kind: string;
  id: string;
  client: string | null;
  version: number;
  data: Data;
  created?: string;
};
const tabs = [
  "Client",
  "Timeline",
  "Calendar",
  "Content",
  "Media",
  "Note",
  "Campaign",
  "Reminder",
  "Billing",
  "Analytics",
  "Workflow",
];
const forms: Record<string, string> = {
  Client:
    "name industry description contact email phone website handles color colors fonts guidelines services logo",
  Workflow: "name category position",
};
const options: Record<string, string[]> = {
  category: ["Draft", "Review", "Corrections", "Approved", "Complete"],
};
const labels: Record<string, string> = {
  handles: "Social handles and URLs",
  colors: "Brand colours",
  color: "Calendar colour",
  position: "Display order",
  logo: "Logo · PNG, JPEG or WebP up to 280 KB",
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
      : {},
  );
  if (r.status === 401 && path !== "login") throw Error("Please sign in");
  const json = await r.json();
  if (!r.ok) throw Error(json.error);
  return json;
}
function App() {
  const [rows, set] = state<Row[]>([]),
    [auth, login] = state(false),
    [error, err] = state(""),
    [page, tab] = state("Client"),
    [scope, select] = state(""),
    [q, search] = state(""),
    [arch, archive] = state(false),
    [edit, open] = state<Row | null>(null),
    [dark, theme] = state(localStorage.theme === "dark");
  const dialog = useRef<HTMLDialogElement>(null);
  const clients = rows.filter((r) => r.kind === "Client"),
    current = clients.find((r) => r.id === scope);
  function report(e: Error) {
    if (e.message === "Please sign in") {
      login(false);
      set([]);
      open(null);
    }
    err(e.message);
  }
  async function load() {
    try {
      set(await api("records"));
      login(true);
      err("");
    } catch (e) {
      report(e as Error);
    }
  }
  useEffect(() => {
    load();
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "k") {
        e.preventDefault();
        document.getElementById("search")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (edit) dialog.current?.showModal();
  }, [edit]);
  function go(p: string, c = scope) {
    tab(p);
    select(c);
    archive(false);
    search("");
    err("");
    location.hash = [c, p].join("/");
  }
  useEffect(() => {
    function route() {
      const [c, p] = location.hash.slice(1).split("/");
      if (tabs.includes(p)) {
        tab(p);
        select(c);
      }
    }
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  function add(kind = page, data: Data = {}) {
    open({
      id: crypto.randomUUID(),
      kind,
      version: 0,
      client: ["Workflow", "Client"].includes(kind)
        ? null
        : scope || clients.find((r) => !r.data.archived)?.id || null,
      data: { color: undefined, ...data },
    });
  }
  async function save(r: Row) {
    try {
      await api("records", { ...r, op: crypto.randomUUID() });
      open(null);
      await load();
    } catch (e) {
      report(e as Error);
    }
  }
  const list = rows
    .filter(
      (r) =>
        r.kind === page &&
        (!scope ||
          page === "Workflow" ||
          r.client === scope ||
          r.id === scope) &&
        !!r.data.archived === arch &&
        JSON.stringify({ ...r.data, logo: undefined })
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => a.data.position - b.data.position);
  const notice = error && <p role="alert">{error}</p>;
  const brand = (
    <h2>
      <b>∿</b> SocialPulse
    </h2>
  );
  if (!auth)
    return (
      <form
        className="login"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("login", {
              password: new FormData(e.currentTarget).get("password"),
            });
            await load();
          } catch (e) {
            report(e as Error);
          }
        }}
      >
        {brand}
        <h1>Welcome back</h1>
        <label>
          Operator password
          <input required type="password" name="password" />
        </label>
        {notice}
        <button className="primary">Sign in</button>
      </form>
    );
  const d = edit?.data || {};
  function change(k: string, v: any) {
    if (edit) open({ ...edit, data: { ...d, [k]: v } });
  }
  return (
    <div className={dark ? "shell night" : "shell"}>
      <aside>
        {brand}
        <nav>
          {tabs.map((p) => (
            <button key={p} aria-current={page === p} onClick={() => go(p)}>
              {p === "Client" ? (scope ? "Overview" : "Clients") : p}
            </button>
          ))}
        </nav>
        <footer>
          <button
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              theme(!dark);
            }}
          >
            {dark ? "Light" : "Dark"} mode
          </button>
          <button
            onClick={async () => {
              await api("logout", {});
              location.reload();
            }}
          >
            Sign out
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <select
            aria-label="Client scope"
            value={scope}
            onChange={(e) => go(page, e.target.value)}
          >
            <option value="">All clients</option>
            {clients.map((r) => (
              <option key={r.id} value={r.id}>
                {r.data.name}
              </option>
            ))}
          </select>
          <input
            id="search"
            placeholder="Search this view   Ctrl K"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </header>
        {!edit && notice}
        <small>{current?.data.name || "Workspace"}</small>
        <section>
          <h1>{page === "Client" ? (scope ? "Overview" : "Clients") : page}</h1>
          {forms[page] && (
            <button className="primary" onClick={() => add()}>
              + New {page.toLowerCase()}
            </button>
          )}
        </section>
        {forms[page] ? (
          <>
            <label>
              <input
                type="checkbox"
                checked={arch}
                onChange={(e) => archive(e.target.checked)}
              />{" "}
              Archived
            </label>
            <div className="grid">
              {list.map((r) => (
                <article key={r.id} style={{ borderTopColor: r.data.color }}>
                  {r.data.logo && <img width="56" src={r.data.logo} alt="" />}
                  <h2>{r.data.name}</h2>
                  {Object.entries(r.data)
                    .filter(
                      ([k, v]) =>
                        !["logo", "color", "name", "archived"].includes(k) &&
                        v !== "" &&
                        v != null,
                    )
                    .map(([k, v]) => (
                      <p key={k}>
                        <small>{label(k)}</small>
                        <br />
                        {String(v)}
                      </p>
                    ))}
                  {page === "Client" && !scope && (
                    <button
                      className="primary"
                      onClick={() => go("Client", r.id)}
                    >
                      Open workspace
                    </button>
                  )}{" "}
                  <button onClick={() => open(r)}>Edit</button>{" "}
                  <button
                    onClick={() =>
                      save({ ...r, data: { ...r.data, archived: !arch } })
                    }
                  >
                    {arch ? "Restore" : "Archive"}
                  </button>
                </article>
              ))}
            </div>
            {!list.length && <p>No matching records.</p>}
          </>
        ) : (
          <p>Planned for a later phase.</p>
        )}
      </main>
      {edit && (
        <dialog ref={dialog} onCancel={() => open(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(edit);
            }}
          >
            <h2>
              {edit.version ? "Edit" : "New"} {edit.kind.toLowerCase()}
            </h2>
            {edit.client && (
              <label>
                Client
                <select
                  disabled={!!edit.version}
                  value={edit.client}
                  onChange={(e) => open({ ...edit, client: e.target.value })}
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.data.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {forms[edit.kind].split(" ").map((k) => (
              <label key={k}>
                {label(k)}
                {k === "logo" ? (
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 280000) return err("Logo too large");
                      const reader = new FileReader();
                      reader.onload = () => change(k, reader.result);
                      reader.readAsDataURL(f);
                    }}
                  />
                ) : options[k] ? (
                  <select
                    required
                    disabled={k === "category" && !!edit.version}
                    value={d[k] || ""}
                    onChange={(e) => change(k, e.target.value)}
                  >
                    <option value="">Choose…</option>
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
                    value={d[k] || ""}
                    onChange={(e) => change(k, e.target.value)}
                  />
                ) : (
                  <input
                    required={["name", "position"].includes(k)}
                    type={
                      k === "position"
                        ? "number"
                        : k === "website"
                          ? "url"
                          : ["email", "color"].includes(k)
                            ? k
                            : "text"
                    }
                    value={d[k] ?? (k === "color" ? "#4058da" : "")}
                    onChange={(e) =>
                      change(
                        k,
                        e.target.type === "number"
                          ? e.target.valueAsNumber
                          : e.target.value,
                      )
                    }
                  />
                )}
              </label>
            ))}
            {notice}
            <section>
              <button
                type="button"
                onClick={() => {
                  open(null);
                  err("");
                }}
              >
                Cancel
              </button>
              <button className="primary">Save</button>
            </section>
          </form>
        </dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
