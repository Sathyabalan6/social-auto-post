import React from "react";
import type { Entry } from "./Creative";
import type { Row } from "./main";

export type Issues = Record<string, string>;
export function creativeIssues(
  row: Row,
  links: Entry[],
  rows: Row[],
  now: string,
  linkOnly: boolean,
  finished: boolean,
  requireDate: boolean,
) {
  const issues: Issues = {};
  const d = row.data;
  if (!linkOnly) {
    if (!row.client) issues.client = "Choose a client.";
    if (!d.name?.trim()) issues.name = "Enter a creative name.";
    else if (d.name.trim().length > 180)
      issues.name = "Shorten the creative name to 180 characters.";
    if (!d.type?.trim()) issues.type = "Choose a type or enter your own.";
    else if (d.type.trim().length > 180)
      issues.type = "Shorten the type to 180 characters.";
    if (!d.workflow) issues.workflow = "Choose a status.";
    if (requireDate && !d.completed)
      issues.planned = "Choose the date you completed this work.";
    else if (finished && d.completed?.slice(0, 16) > now)
      issues.planned =
        "Choose a work date and time that has already passed, or change the status to Draft.";
    if (d.caption?.length > 30000)
      issues.caption = "Shorten the caption to 30,000 characters.";
  }
  const known = new Set(
    rows
      .filter(
        (r) =>
          r.kind === "Publication" &&
          r.data.content === row.id &&
          !r.data.archived &&
          r.data.url,
      )
      .map((r) => r.data.url.trim()),
  );
  links.forEach((l, i) => {
    const url = l.url.trim(),
      n = i + 1;
    if (!l.platform.trim())
      issues[l.id + "platform"] = "Choose a platform for post " + n + ".";
    else if (l.platform.trim().length > 180)
      issues[l.id + "platform"] =
        "Keep the platform name under 181 characters.";
    if (!l.date) issues[l.id + "date"] = "Choose when this post was published.";
    else if (l.date > now.slice(0, 10))
      issues[l.id + "date"] = "The published date cannot be in the future.";
    else if (l.time && l.date + "T" + l.time > now)
      issues[l.id + "time"] =
        "Choose a publication time that has already passed (IST).";
    if (!url)
      issues[l.id + "url"] = "Enter post URL " + n + " or remove this row.";
    else if (!/^https?:\/\//i.test(url) || !URL.canParse(url))
      issues[l.id + "url"] =
        "Enter a complete post URL starting with https:// or http://.";
    else if (known.has(url))
      issues[l.id + "url"] =
        "Post URL " +
        n +
        " is already listed. Enter a different link or remove the row.";
    if (url) known.add(url);
  });
  return issues;
}
export function FieldHint({
  field,
  issues,
}: {
  field: string;
  issues: Issues;
}) {
  const id = "creative-error-" + field;
  const ref = React.useRef<HTMLSpanElement>(null);
  const message = issues[field];
  React.useLayoutEffect(() => {
    if (!message || !ref.current) return;
    const control = ref.current.parentElement?.querySelector<HTMLElement>(
      "input,select,textarea",
    );
    if (!control) return;
    const previous = control.getAttribute("aria-describedby");
    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", id);
    return () => {
      control.removeAttribute("aria-invalid");
      if (previous) control.setAttribute("aria-describedby", previous);
      else control.removeAttribute("aria-describedby");
    };
  }, [message, id]);
  return message ? (
    <span ref={ref} id={id} className="fieldMessage" aria-hidden="true">
      {message}
    </span>
  ) : null;
}
