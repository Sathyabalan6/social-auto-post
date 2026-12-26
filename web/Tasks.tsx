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

export function TaskList({
  items,
  toggle,
  disabled,
}: {
  items: Item[];
  toggle?: (i: number) => Promise<void>;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState<{
    items: Item[];
    index: number;
  } | null>(null);
  return (
    <div className="taskList">
      <strong aria-live="polite">
        Checklist · {items.filter((i) => i.done).length} of {items.length} done
      </strong>
      {items.map((item, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={
              pending?.items === items && pending.index === i
                ? !item.done
                : item.done
            }
            disabled={!toggle || disabled || !!pending}
            onChange={async () => {
              if (!toggle) return;
              setPending({ items, index: i });
              try {
                await toggle(i);
              } finally {
                setPending(null);
              }
            }}
          />
          <span>{item.text}</span>
        </label>
      ))}
    </div>
  );
}
