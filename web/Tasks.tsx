import { useState } from "react";
import type { Row } from "./main";
import { today } from "./Agenda";

export type Item = { text: string; done: boolean };
const blank = () => ({ text: "", done: false });
export const emptyChecklist = () => Array.from({ length: 5 }, blank);
export function withItems(row: Row, items: Item[]) {
  const checklist = items
    .filter((i) => i.text.trim())
    .map((i) => ({ ...i, text: i.text.trim() }));
  const completed =
    checklist.length && checklist.every((i) => i.done)
      ? row.data.completed || today()
      : undefined;
  return { ...row, data: { ...row.data, checklist, completed } };
}

export function ChecklistEditor({
  items,
  fixed,
  change,
}: {
  fixed: boolean;
  items?: Item[];
  change: (items?: Item[]) => void;
}) {
  const update = (index: number, patch: Partial<Item>) =>
    change(
      items?.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  return (
    <fieldset className="taskItems">
      <legend>Task format</legend>
      <div className="taskSwitch">
        <button
          type="button"
          disabled={fixed}
          aria-pressed={!items}
          onClick={() => {
            if (
              !items?.some((item) => item.text.trim()) ||
              window.confirm(
                "Remove the checklist from this task when you save?",
              )
            )
              change(undefined);
          }}
        >
          Regular task
        </button>
        <button
          type="button"
          aria-pressed={!!items}
          onClick={() => {
            if (!items) change(emptyChecklist());
          }}
        >
          Checklist
        </button>
      </div>
      {items && (
        <>
          <small>
            One item per line. Blank rows are skipped. Tick all items to
            complete the task.
          </small>
          {items.map((item, i) => (
            <div className="taskItem" key={i}>
              <input
                type="checkbox"
                aria-label={"Done " + (i + 1)}
                checked={item.done}
                disabled={!item.text.trim()}
                onChange={(e) => update(i, { done: e.target.checked })}
              />
              <input
                aria-label={"Item " + (i + 1)}
                placeholder={"Item " + (i + 1)}
                maxLength={500}
                value={item.text}
                onChange={(e) =>
                  update(i, {
                    text: e.target.value,
                    done: item.done && !!e.target.value.trim(),
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    const form = e.currentTarget.form;
                    if (i === items.length - 1 && items.length < 100)
                      change([...items, blank()]);
                    requestAnimationFrame(() =>
                      form
                        ?.querySelector<HTMLInputElement>(
                          '[aria-label="Item ' + (i + 2) + '"]',
                        )
                        ?.focus(),
                    );
                  }
                }}
              />
              <button
                type="button"
                aria-label={"Remove item " + (i + 1)}
                onClick={() => change(items.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
          {items.length < 100 && (
            <button type="button" onClick={() => change([...items, blank()])}>
              + Add item
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}

export function TaskActions({
  row,
  save,
  disabled,
  queued,
  error,
}: {
  row: Row;
  save: (row: Row) => Promise<void>;
  disabled: boolean;
  queued: boolean;
  error: string;
}) {
  const items: Item[] = row.data.checklist || [];
  const [attempt, setAttempt] = useState<{
    version: number;
    next: Item[];
    waiting: boolean;
  } | null>(null);
  const waiting = attempt?.waiting;
  const displayed =
    attempt?.waiting && attempt.version === row.version ? attempt.next : items;
  const locked = disabled || !!waiting || !!row.data.archived;
  const done = items.filter((item) => item.done).length;
  async function update(index?: number) {
    if (locked) return;
    const next = items.map((item, i) =>
      index == null
        ? { ...item, done: true }
        : i === index
          ? { ...item, done: !item.done }
          : item,
    );
    const request = { version: row.version, next };
    setAttempt({ ...request, waiting: true });
    try {
      await save(
        items.length
          ? withItems(row, next)
          : {
              ...row,
              data: {
                ...row.data,
                completed: row.data.completed ? undefined : today(),
              },
            },
      );
    } finally {
      setAttempt({ ...request, waiting: false });
    }
  }
  const failed = attempt && !waiting && attempt.version === row.version;
  return (
    <div className="taskList">
      {items.length > 0 && (
        <strong aria-live="polite">
          Checklist · {done} of {items.length} done
        </strong>
      )}
      {displayed.map((item, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={item.done}
            disabled={locked}
            onChange={() => update(i)}
          />
          <span>{item.text}</span>
        </label>
      ))}
      <div className="checkActions">
        {!row.data.archived && (!items.length || done < items.length) && (
          <button
            type="button"
            className="primary"
            disabled={locked}
            onClick={() => update()}
          >
            {items.length
              ? "Mark all complete"
              : row.data.completed
                ? "Reopen"
                : "Complete"}
          </button>
        )}
        {failed ? (
          <span role="alert">
            {error ||
              "Could not verify this change. Reload the task before retrying."}
          </span>
        ) : (
          <small role="status">
            {waiting
              ? "Saving…"
              : queued
                ? "Saved on this device · Sync pending"
                : row.data.archived
                  ? "Archived"
                  : attempt
                    ? "Saved"
                    : !items.length
                      ? row.data.completed
                        ? "Completed"
                        : "Open"
                      : done === items.length
                        ? "Completed"
                        : "Changes save automatically"}
          </small>
        )}
      </div>
    </div>
  );
}
