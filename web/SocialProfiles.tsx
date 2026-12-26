import { useState } from "react";

const networks: Record<string, string[]> = {
  Instagram: ["instagram.com"],
  Facebook: ["facebook.com", "fb.com"],
  YouTube: ["youtube.com", "youtu.be"],
  LinkedIn: ["linkedin.com"],
  Threads: ["threads.net", "threads.com"],
  X: ["x.com", "twitter.com"],
  WhatsApp: ["wa.me", "whatsapp.com"],
  "Google Business Profile": ["maps.app.goo.gl", "g.page"],
  TikTok: ["tiktok.com"],
  Pinterest: ["pinterest.com"],
  Snapchat: ["snapchat.com"],
  Telegram: ["t.me"],
  Other: [],
};
const platforms = Object.keys(networks);
function parse(raw: string) {
  const line = raw.trim();
  for (const platform of platforms) {
    const match = line.match(
      new RegExp("^" + platform + "(?:\\s*:\\s*|\\s+)(.+)$", "i"),
    );
    if (match) return { platform, value: match[1] };
  }
  const host = line
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];
  const platform =
    platforms.find((p) =>
      networks[p].some(
        (domain) => host === domain || host.endsWith("." + domain),
      ),
    ) || "Other";
  return { platform, value: line };
}
function profiles(text: string) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map(parse);
}

export function ProfileFields({
  text,
  onChange,
}: {
  text: string;
  onChange: (value: string) => void;
}) {
  const [rows, setRows] = useState(() => {
    const saved = profiles(text);
    for (const platform of platforms.slice(0, 3)) {
      if (!saved.some((r) => r.platform === platform))
        saved.push({ platform, value: "" });
    }
    return saved;
  });
  function update(next: typeof rows) {
    setRows(next);
    onChange(
      next
        .filter((r) => r.value.trim())
        .map((r) => r.platform + ": " + r.value.trim())
        .join("\n"),
    );
  }
  return (
    <fieldset tabIndex={-1} className="socialProfiles">
      <legend>Social profiles</legend>
      <small>
        Enter a profile link or @handle. Leave unused platforms blank.
      </small>
      {rows.map(({ platform, value }, i) => (
        <div key={i} className="socialEntry">
          <select
            aria-label={"Platform " + (i + 1)}
            value={platform}
            onChange={(e) =>
              update(
                rows.map((r, j) =>
                  i === j ? { ...r, platform: e.target.value } : r,
                ),
              )
            }
          >
            {platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <input
            aria-label={platform + " profile"}
            value={value}
            placeholder={
              platform === "Other"
                ? "Platform and link"
                : "https://… or @handle"
            }
            onChange={(e) =>
              update(
                rows.map((r, j) =>
                  i === j ? { ...r, value: e.target.value } : r,
                ),
              )
            }
          />
          <button
            type="button"
            aria-label={"Remove " + platform + " profile"}
            onClick={() => update(rows.filter((_, j) => i !== j))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          update([
            ...rows,
            {
              platform:
                platforms.find((p) => !rows.some((r) => r.platform === p)) ||
                "Other",
              value: "",
            },
          ])
        }
      >
        + Add platform
      </button>
    </fieldset>
  );
}

export function ProfileList({
  text = "",
  edit,
}: {
  text?: string;
  edit: () => void;
}) {
  const [copied, status] = useState("");
  return (
    <section className="profileList">
      <h2>Social profiles</h2>
      {!text.trim() && <p>No profiles added yet.</p>}
      {profiles(text).map(({ platform, value }, i) => {
        const raw = /^https?:\/\//i.test(value)
          ? value
          : networks[platform]?.some(
                (domain) =>
                  value.startsWith(domain + "/") ||
                  value.startsWith("www." + domain + "/"),
              )
            ? "https://" + value
            : "";
        let href = "",
          display = value;
        try {
          const url = new URL(raw);
          href = raw;
          const parts = url.pathname.split("/").filter(Boolean);
          const id =
            parts[0] === "people" ||
            parts[0] === "company" ||
            parts[0] === "channel"
              ? parts[1]
              : parts[0];
          display =
            id &&
            id !== "profile.php" &&
            networks[platform]?.some(
              (domain) =>
                url.hostname === domain || url.hostname.endsWith("." + domain),
            )
              ? ["people", "company", "channel"].includes(parts[0])
                ? decodeURIComponent(id).replaceAll("-", " ")
                : decodeURIComponent(id).replace(/^@?/, "@")
              : url.hostname;
        } catch {}
        return (
          <div className="socialItem" key={i}>
            <span
              aria-hidden="true"
              className="platformMark"
              data-network={platform}
            >
              {(
                {
                  Instagram: "◎",
                  Facebook: "f",
                  YouTube: "▶",
                  LinkedIn: "in",
                  Threads: "@",
                  WhatsApp: "☎",
                  Telegram: "➤",
                } as Record<string, string>
              )[platform] || platform.slice(0, 1)}
            </span>
            <div>
              <small>{platform}</small>
              {href ? (
                <a href={href} title={value} target="_blank" rel="noreferrer">
                  {display} ↗
                </a>
              ) : (
                <span>
                  <span>{value}</span>{" "}
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(value);
                        status(value);
                      } catch {
                        status("");
                      }
                    }}
                  >
                    {copied === value ? "Copied" : "Copy"}
                  </button>
                </span>
              )}
            </div>
          </div>
        );
      })}
      <button
        onClick={() => {
          edit();
          requestAnimationFrame(() =>
            document
              .querySelector("dialog[open] .socialProfiles")
              ?.scrollIntoView({ block: "center" }),
          );
        }}
      >
        Manage social profiles
      </button>
    </section>
  );
}
