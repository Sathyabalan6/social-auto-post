import React, { useState, useEffect } from "react";
export function Google({ api }: { api: (p: string, b?: any) => Promise<any> }) {
  const [status, set] = useState<any>(),
    [error, err] = useState("");
  const load = () =>
    api("calendar")
      .then((result) => {
        set(result);
        err("");
      })
      .catch((e) => err(e.message));
  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  return (
    <article>
      <h2>Google Calendar</h2>
      <p>
        One way · selected event types across all clients, including personal
        tasks if Tasks are enabled. Only event kind, time and reminder are sent.
        Names and notes stay local. Disconnect pauses sync and removes the local
        token. Revoke access separately in Google.
      </p>
      {error && <p role="alert">{error}</p>}
      {status?.connected ? (
        <>
          <p>
            {status.calendar} · {status.selected.join(", ")} ·{" "}
            {status.paused
              ? "Paused"
              : status.lastError
                ? "Authorization error"
                : "Connected"}
          </p>
          {status.queue.map((r: any) => (
            <p key={r.state}>
              {r.state} · {r.n}
            </p>
          ))}
          {["retry", "disconnect"].map((action) => (
            <button
              key={action}
              onClick={() =>
                api("calendar/" + action, {})
                  .then(load)
                  .catch((e) => err(e.message))
              }
            >
              {action}
            </button>
          ))}
        </>
      ) : status?.enabled ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            try {
              location.assign(
                (
                  await api("calendar/connect", {
                    calendar: data.get("calendar"),
                    selected: data.getAll("kind"),
                  })
                ).url,
              );
            } catch (e) {
              err((e as Error).message);
            }
          }}
        >
          <label>
            Owned calendar ID
            <input required name="calendar" />
          </label>
          {status.kinds.map((k: string) => (
            <label key={k}>
              <input type="checkbox" name="kind" value={k} />
              {k}
            </label>
          ))}
          <button>Authorize one-way sync</button>
        </form>
      ) : (
        <p>
          Disabled · configure the optional Google credentials in the server
          environment.
        </p>
      )}
    </article>
  );
}
