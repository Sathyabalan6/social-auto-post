import { useEffect, useState } from "react";
import type { Data } from "./main";
export function Backups({
  api,
  blocked,
}: {
  api: (path: string, body?: Data) => Promise<any>;
  blocked: boolean;
}) {
  const [info, show] = useState<Data>({}),
    [message, status] = useState(""),
    [busy, working] = useState(false);
  useEffect(() => {
    api("backups")
      .then(show)
      .catch((e) => status(e.message));
  }, []);
  async function run(action: string) {
    working(true);
    status("Verifying database and files…");
    try {
      const r = await api("backups", { action });
      show(r);
      status(
        (action === "create" ? "Verified backup" : "Restore test passed") +
          " · " +
          r.files +
          " files · " +
          r.destination,
      );
    } catch (e) {
      status((e as Error).message);
    } finally {
      working(false);
    }
  }
  return (
    <article className="backupPanel">
      <small>SocialPulse {info.version} · Local storage</small>
      <h2>Full workspace backup</h2>
      <p>
        Includes records, history, media and receipts. Store a second copy on a
        different drive. Keep this folder private.
      </p>
      <p>
        {info.stamp
          ? "Last verified backup · " +
            new Date(info.stamp).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })
          : "No verified in-app backup yet."}
      </p>
      <small>{info.folder}</small>
      <p>
        A restore test makes a separate copy of the latest backup with calendar
        access disabled. Both operations need free space for a full copy.
        Neither replaces your live data.
      </p>
      {blocked && <p>Sync pending changes first.</p>}
      <section>
        <button
          className="primary"
          disabled={busy || blocked}
          onClick={() => run("create")}
        >
          Create full backup
        </button>
        <button
          disabled={busy || blocked || !info.latest}
          onClick={() => run("rehearse")}
        >
          Test restore
        </button>
      </section>
      <p role="status">{message}</p>
    </article>
  );
}
