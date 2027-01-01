import React, { useRef, useState, useEffect, useId } from "react";
import { advance } from "./schedule";
import "./dateField.css";

const localNow = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 16);
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-IN", {
    ...options,
    timeZone: "UTC",
  });
type Props = {
  title: string;
  name?: string;
  value: string;
  change: (v: string) => void;
  timed?: boolean;
  required?: boolean;
  compact?: boolean;
  allowDateOnly?: boolean;
};
export function DateField({
  name,
  allowDateOnly,
  title,
  value,
  change,
  timed,
  required,
  compact,
}: Props) {
  const id = useId();
  const [dateOnly, setDateOnly] = useState(true);
  const withTime =
    timed && !(allowDateOnly && (value ? value.length === 10 : dateOnly));
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div className="dateField">
      {!compact && <label htmlFor={id}>{title}</label>}
      <div className="dateEntry">
        {!withTime && value && (
          <span className="displayDate" aria-hidden="true">
            {format(value, { day: "numeric", month: "short", year: "numeric" })}
          </span>
        )}
        <input
          id={id}
          name={name}
          aria-label={compact ? title : undefined}
          type={withTime ? "datetime-local" : "date"}
          required={required}
          value={value}
          onChange={(e) => {
            if (!compact || e.target.value) change(e.target.value);
          }}
        />
        <button
          type="button"
          ref={trigger}
          title={"Pick " + title.toLowerCase()}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2" />
          </svg>
        </button>
      </div>
      {allowDateOnly && (
        <button
          type="button"
          className="timeToggle"
          onClick={() => {
            setDateOnly(!!withTime);
            if (value)
              change(
                withTime
                  ? value.slice(0, 10)
                  : value +
                      "T" +
                      (value === localNow().slice(0, 10)
                        ? localNow().slice(11)
                        : "09:00"),
              );
          }}
        >
          {withTime ? "Remove time" : "+ Add time"}
        </button>
      )}
      {open && (
        <Picker
          title={title}
          value={value}
          timed={withTime}
          required={required || compact}
          change={change}
          close={() => {
            setOpen(false);
            trigger.current?.focus();
          }}
        />
      )}
    </div>
  );
}
function Picker({
  title,
  value,
  timed,
  required,
  change,
  close,
}: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const today = localNow().slice(0, 10);
  const [selected, select] = useState(value.slice(0, 10) || today);
  const [cursor, move] = useState(selected);
  const [more, expand] = useState(false);
  const [time, setTime] = useState(value.slice(11, 16) || "09:00");
  const first = cursor.slice(0, 8) + "01";
  const offset = new Date(first).getUTCDay();
  const count =
    new Date(advance(first, "Monthly", 1)).getTime() -
    new Date(first).getTime();
  useEffect(() => {
    ref.current?.showModal();
    ref.current
      ?.querySelector<HTMLButtonElement>('[data-day][tabindex="0"]')
      ?.focus({ preventScroll: true });
  }, []);
  React.useLayoutEffect(() => {
    if (ref.current?.open)
      ref.current
        .querySelector<HTMLButtonElement>('[data-day][tabindex="0"]')
        ?.focus();
  }, [cursor]);
  function focus(day: string) {
    if (!/^\d{4}-/.test(day) || day.startsWith("0000")) return;
    move(day);
  }
  function finish(v?: string) {
    ref.current?.close();
    if (v !== undefined) change(v);
    close();
  }
  return (
    <dialog
      ref={ref}
      aria-label={title + " picker"}
      className="dayPicker"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
    >
      <div className="pickHeading">
        <strong>{title}</strong>
        <button
          type="button"
          aria-label="Close picker"
          onClick={() => finish()}
        >
          ×
        </button>
      </div>
      <div className="pickMonth">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => focus(advance(cursor, "Monthly", -1))}
        >
          ‹
        </button>
        <select
          aria-label="Month"
          value={Number(cursor.slice(5, 7))}
          onChange={(e) =>
            move(
              advance(
                cursor,
                "Monthly",
                +e.target.value - Number(cursor.slice(5, 7)),
              ),
            )
          }
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {format("2024-" + String(i + 1).padStart(2, "0") + "-01", {
                month: "short",
              })}
            </option>
          ))}
        </select>
        <select
          aria-label="Year"
          value={cursor.slice(0, 4)}
          onChange={(e) =>
            move(
              advance(
                cursor,
                "Monthly",
                12 * (+e.target.value - Number(cursor.slice(0, 4))),
              ),
            )
          }
        >
          {Array.from(
            { length: 151 },
            (_, i) => Number(today.slice(0, 4)) - 100 + i,
          )
            .concat(+cursor.slice(0, 4))
            .filter((y, i, a) => a.indexOf(y) === i)
            .sort((a, b) => a - b)
            .map((y) => (
              <option key={y}>{y}</option>
            ))}
        </select>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => focus(advance(cursor, "Monthly", 1))}
        >
          ›
        </button>
      </div>
      <div className="pickDays">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: count / 86400000 }, (_, i) => {
          const day = first.slice(0, 8) + String(i + 1).padStart(2, "0");
          return (
            <button
              type="button"
              data-day={day}
              key={day}
              style={!i ? { gridColumnStart: offset + 1 } : undefined}
              tabIndex={cursor === day ? 0 : -1}
              aria-label={format(day, { dateStyle: "full" })}
              aria-current={day === today ? "date" : undefined}
              aria-pressed={selected === day}
              onKeyDown={(e) => {
                const n = (
                  {
                    ArrowLeft: -1,
                    ArrowRight: 1,
                    ArrowUp: -7,
                    ArrowDown: 7,
                    PageUp: -1,
                    PageDown: 1,
                  } as Record<string, number>
                )[e.key];
                if (n) {
                  e.preventDefault();
                  focus(
                    advance(
                      day,
                      e.key.startsWith("Page") ? "Monthly" : "Daily",
                      n,
                    ),
                  );
                }
              }}
              onClick={() => {
                move(day);
                if (timed) select(day);
                else finish(day);
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="pickShortcuts">
        {[
          "Yesterday",
          "Today",
          "Tomorrow",
          ...(more ? ["Last week", "+7 days", "Previous month"] : []),
        ].map((name, i) => (
          <button
            type="button"
            key={name}
            onClick={() => {
              const d = advance(
                today,
                i === 5 ? "Monthly" : "Daily",
                [-1, 0, 1, -7, 7, -1][i],
              );
              move(d);
              if (timed) select(d);
              else finish(d);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="moreDates"
        aria-expanded={more}
        onClick={() => expand(!more)}
      >
        {more ? "Fewer shortcuts" : "More shortcuts"}
      </button>
      {timed && (
        <div className="pickTime">
          <strong>Time · IST</strong>
          <input
            aria-label="Time in IST"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      )}
      <div className="pickActions">
        {!required && (
          <button type="button" onClick={() => finish("")}>
            Clear
          </button>
        )}
        {timed && (
          <button
            className="primary"
            type="button"
            disabled={!time}
            onClick={() => finish(selected + (timed ? "T" + time : ""))}
          >
            Apply ·{" "}
            {format(selected, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </button>
        )}
      </div>
    </dialog>
  );
}
