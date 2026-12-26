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
  return (
    <section style={{ overflowWrap: "anywhere" }}>
      <h3>Social profiles</h3>
      {profiles(text).map(({ platform, value }, i) => (
        <p key={i}>
          <small>{platform}</small>
          <br />
          {/^https?:\/\/\S+$/i.test(value) ? (
            <a href={value} target="_blank" rel="noreferrer">
              {value}
            </a>
          ) : (
            value
          )}
        </p>
      ))}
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
