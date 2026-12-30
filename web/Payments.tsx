import { DateField } from "./DateField";
import React, { useRef, useState } from "react";
import { today } from "./Agenda";
import type { Row, Data } from "./main";
import "./payments.css";

export function money(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 100 ? 2 : 0,
  }).format(amount / 100);
}
function date(day: string) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
function parseAmount(value: string) {
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return 0;
  const amount =
    Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  return amount <= 1e12 ? amount : 0;
}
export function currencyOf(r: Row, rows: Row[]) {
  return (
    r.data.currency ||
    rows.find((b) => b.id === r.data.bill)?.data.currency ||
    "INR"
  );
}
export function ledger(rows: Row[], scope: string) {
  const active = rows.filter(
    (r) => !r.data.archived && (!scope || r.client === scope),
  );
  const receipts = active
    .filter((r) => r.kind === "Payment")
    .sort(
      (a, b) =>
        b.data.day.localeCompare(a.data.day) ||
        (b.created || "").localeCompare(a.created || ""),
    );
  const dues = active
    .filter((r) => r.kind === "Billing")
    .map((r) => {
      const paid = receipts.reduce(
        (total, p) => total + (p.data.bill === r.id ? p.data.amount : 0),
        0,
      );
      return { ...r, balance: r.data.amount - paid, paid };
    })
    .filter((b) => b.balance > 0)
    .sort((a, b) => a.data.due.localeCompare(b.data.due));
  return { receipts, dues };
}
export function Account({ rows, client }: { rows: Row[]; client: string }) {
  const {
    receipts: [p],
    dues,
  } = ledger(rows, client);
  const totals = new Map<string, number>();
  for (const bill of dues)
    totals.set(
      bill.data.currency,
      (totals.get(bill.data.currency) || 0) + bill.balance,
    );
  const todayKey = today().slice(0, 10);
  const next = dues.find((b) => b.data.due >= todayKey);
  const late = dues.filter((b) => b.data.due < todayKey);
  const lateTotals = new Map<string, number>();
  for (const b of late)
    lateTotals.set(
      b.data.currency,
      (lateTotals.get(b.data.currency) || 0) + b.balance,
    );
  return (
    <>
      <h2>Payments</h2>
      <div className="accountSummary">
        <div>
          <small>Last received</small>
          <strong>{p ? money(p.data.amount, currencyOf(p, rows)) : "—"}</strong>
          <small>{p ? date(p.data.day) : "No receipts yet"}</small>
        </div>
        <div>
          <small>Outstanding</small>
          <strong>
            {Array.from(totals, ([code, total]) => money(total, code)).join(
              " + ",
            ) || money(0)}
          </strong>
          <small className={late.length ? "lateDue" : ""}>
            {late.length
              ? late.length +
                " overdue · " +
                Array.from(lateTotals, ([code, v]) => money(v, code)).join(
                  " + ",
                ) +
                " · since " +
                date(late[0].data.due)
              : dues.length
                ? "Includes upcoming payments"
                : "All clear"}
          </small>
        </div>
        <div>
          <small>Next payment</small>
          <strong>
            {next ? money(next.balance, next.data.currency) : "—"}
          </strong>
          <small>{next ? date(next.data.due) : "Not scheduled"}</small>
        </div>
      </div>
    </>
  );
}

const proofTypes = ".jpg,.jpeg,.png,.webp,.pdf";
function proofError(file: File) {
  if (!/\.(jpe?g|png|webp|pdf)$/i.test(file.name) || !file.size)
    return "Choose a JPG, PNG, WebP image or PDF receipt.";
  if (file.size > 20 * 1024 * 1024) return "Choose proof up to 20 MB.";
  if (file.name.length > 180) return "Shorten the file name to 180 characters.";
  return "";
}
type AttachProof = (row: Row, file: File) => Promise<void>;
function Proofs({
  row,
  files,
  attach,
  removed,
  manage,
  copy,
}: {
  removed: Data[];
  manage: Props["manageProof"];
  copy: () => void;
  row: Row;
  files: Data[];
  attach: AttachProof;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, warn] = useState(""),
    [busy, saving] = useState(false);
  return (
    <div className="paymentProof">
      {files.map((f) => (
        <div key={f.id} className="proofFile">
          {f.mime !== "application/pdf" && (
            <a href={"/api/files/" + f.id} target="_blank" rel="noreferrer">
              <img
                alt="View payment proof"
                src={"/api/files/" + f.id + "?preview=1"}
              />
            </a>
          )}
          <a href={"/api/files/" + f.id + "?download=1"} download={f.name}>
            Download · {f.name}
          </a>
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Remove proof from this payment? You can restore it here.",
                )
              )
                manage(f, false).catch((e) => warn(e.message));
            }}
          >
            Remove proof
          </button>
        </div>
      ))}
      <input
        type="file"
        ref={picker}
        hidden
        aria-label="Attach payment proof"
        accept={proofTypes}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const message = proofError(file);
          warn(message);
          if (message) return;
          saving(true);
          try {
            await attach(row, file);
          } catch (e) {
            warn(
              e instanceof TypeError
                ? "Check the connection and reload to verify the attachment."
                : (e as Error).message,
            );
          } finally {
            saving(false);
          }
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        {busy ? "Uploading…" : "+ Add proof"}
      </button>
      <button onClick={copy}>Copy payment details</button>
      {removed.map((f) => (
        <button
          key={f.id}
          onClick={() => manage(f, true).catch((e) => warn(e.message))}
        >
          Restore {f.name}
        </button>
      ))}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
type Props = {
  proofs: Data[];
  removed: Data[];
  manageProof: (f: Data, restore: boolean) => Promise<void>;
  attachProof: AttachProof;
  rows: Row[];
  scope: string;
  edit: (r: Row) => void;
  add: (kind: string) => void;
  save: (r: Row) => void;
};
export function Payments({
  rows,
  scope,
  edit,
  add,
  save,
  proofs,
  attachProof,
  removed,
  manageProof,
}: Props) {
  const [month, setMonth] = useState("");
  const [copyStatus, copied] = useState("");
  const { receipts: allReceipts, dues } = ledger(rows, scope);
  const [year, chooseYear] = useState("");
  const receipts = allReceipts.filter((p) =>
    p.data.day.startsWith(month || year),
  );
  const settled = rows.filter(
    (r) =>
      r.kind === "Billing" &&
      !r.data.archived &&
      (!scope || r.client === scope) &&
      !dues.some((b) => b.id === r.id) &&
      allReceipts.some((p) => p.data.bill === r.id),
  );
  const client = (id: string | null) =>
    rows.find((c) => c.id === id)?.data.name;
  const totals = new Map<string, number>();
  for (const p of receipts) {
    const code = currencyOf(p, rows);
    totals.set(code, (totals.get(code) || 0) + p.data.amount);
  }
  const archived = rows.filter(
    (r) =>
      ["Billing", "Payment"].includes(r.kind) &&
      r.data.archived &&
      (!scope || scope === r.client),
  );
  return (
    <div className="payments">
      <section>
        <h1>Payments</h1>
        <div>
          <button onClick={() => add("Billing")}>Schedule next payment</button>{" "}
          <button className="primary" onClick={() => add("Payment")}>
            + Record payment
          </button>
        </div>
      </section>
      <div className="columns">
        <div>
          <article>
            <small>Total received · {month || year || "All time"}</small>
            <h2>
              {Array.from(totals, ([code, v]) => money(v, code)).join(" · ") ||
                "₹0"}
            </h2>
            <section>
              <h3>Payment history</h3>
              <select
                aria-label="Payment year"
                value={year}
                onChange={(e) => {
                  chooseYear(e.target.value);
                  setMonth("");
                }}
              >
                <option value="">All years</option>
                {Array.from(
                  new Set(
                    allReceipts.map((p) => String(p.data.day).slice(0, 4)),
                  ),
                ).map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              <select
                aria-label="Payment month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              >
                <option value="">All months</option>
                {Array.from(
                  new Set(
                    allReceipts
                      .filter((p) => p.data.day.startsWith(year))
                      .map((p) => String(p.data.day).slice(0, 7)),
                  ),
                ).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </section>
            <small role="status">{copyStatus}</small>
            {!receipts.length && (
              <p>
                When a client pays you, select Record payment. You can add a
                future payment later.
              </p>
            )}
            {receipts.map((p) => (
              <div key={p.id} className="receipt">
                <div>
                  <strong>{p.data.name}</strong>
                  {p.data.notes && <p>{p.data.notes}</p>}
                  <small>
                    {!scope && client(p.client) + " · "}
                    {date(p.data.day)} ·{" "}
                    {p.data.method || "Method not recorded"}
                  </small>
                </div>
                <div>
                  <strong>{money(p.data.amount, currencyOf(p, rows))}</strong>
                  <button onClick={() => edit(p)}>Edit</button>
                </div>
                <Proofs
                  row={p}
                  files={proofs.filter((f) => f.record === p.id)}
                  attach={attachProof}
                  removed={removed.filter((f) => f.record === p.id)}
                  manage={manageProof}
                  copy={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        [
                          client(p.client),
                          p.data.name,
                          date(p.data.day),
                          money(p.data.amount, currencyOf(p, rows)),
                          p.data.method,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                      );
                      copied("Copied payment details");
                    } catch {
                      copied(
                        "Clipboard unavailable. Select the payment text to copy.",
                      );
                    }
                  }}
                />
              </div>
            ))}
          </article>
        </div>
        <article>
          <h2>Next payments</h2>
          <details>
            <summary>Settled balances · {settled.length}</summary>
            {settled.map((b) => (
              <p key={b.id}>
                {client(b.client)} · {b.data.name} ·{" "}
                {money(b.data.amount, b.data.currency)}
              </p>
            ))}
          </details>
          {!dues.length && <p>No upcoming payments scheduled.</p>}
          {dues.map((b) => (
            <div className="due" key={b.id}>
              <small>
                {!scope && client(b.client) + " · "}
                {b.data.due < today().slice(0, 10) ? "Overdue" : "Due"} ·{" "}
                {date(b.data.due)}
              </small>
              <h3>{money(b.balance, b.data.currency)}</h3>
              <p>{b.data.name}</p>
              {!!b.paid && (
                <p>{money(b.paid, b.data.currency)} already received</p>
              )}
              <button
                className="primary"
                onClick={() =>
                  edit({
                    kind: "Payment",
                    id: crypto.randomUUID(),
                    version: 0,
                    client: b.client,
                    data: {
                      bill: b.id,
                      currency: b.data.currency,
                      name: b.data.name,
                      amount: b.balance,
                    },
                  })
                }
              >
                Record received
              </button>{" "}
              <button onClick={() => edit(b)}>Edit</button>
            </div>
          ))}
        </article>
      </div>
      {!!archived.length && (
        <details>
          <summary>Archived payments</summary>
          {archived.map((r) => (
            <p key={r.id}>
              {r.data.name} · {money(r.data.amount, currencyOf(r, rows))} ·{" "}
              {date(r.data.day || r.data.due)}{" "}
              <button
                onClick={() =>
                  save({ ...r, data: { ...r.data, archived: false } })
                }
              >
                Restore
              </button>
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
type FormProps = {
  row: Row;
  rows: Row[];
  cancel: () => void;
  submit: (r: Row, next?: Row, proof?: File) => Promise<void>;
  error: string;
};
export function PaymentForm({ row, rows, cancel, submit, error }: FormProps) {
  const received = row.kind === "Payment",
    d = row.data;
  const [client, select] = useState(row.client || ""),
    [bill, link] = useState(d.bill || ""),
    [currency, code] = useState(currencyOf(row, rows));
  const [name, purpose] = useState(d.name || ""),
    [day, when] = useState(
      received ? d.day || today().slice(0, 10) : d.due || "",
    );
  const [amount, value] = useState(
      d.amount != null ? String(d.amount / 100) : "",
    ),
    [method, mode] = useState(d.method || "");
  const [also, plan] = useState(false),
    [nextDay, due] = useState(""),
    [nextAmount, estimate] = useState(""),
    [nextName, reason] = useState("");
  const [errors, warn] = useState<Record<string, string>>({}),
    [busy, saving] = useState(false);
  const [notes, annotate] = useState(d.notes || "");
  const proofInput = useRef<HTMLInputElement>(null);
  const [proof, chooseProof] = useState<File>();
  const nextId = useRef(crypto.randomUUID());
  const { dues } = ledger(
    rows.filter((p) => p.id !== row.id),
    client,
  );
  const linked = dues.find((b) => b.id === bill);
  const methods = ["UPI", "Cash", "Bank transfer", "Cheque", "Card", "Other"];
  const units = currency === "INR" ? "₹" : currency;
  const label = (id: string) =>
    errors[id] && (
      <span className="invalid" role="alert">
        {errors[id]}
      </span>
    );
  async function record(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const issues: Record<string, string> = {};
    if (proof && proofError(proof)) issues.proof = proofError(proof);
    if (!client) issues.client = "Choose a client.";
    if (!day)
      issues.day = received
        ? "Choose the date you received the money."
        : "Choose the next payment date.";
    else if (received && day > today().slice(0, 10))
      issues.day =
        "Choose today or an earlier date. Schedule future payments separately.";
    if (!name.trim())
      issues.name = "Enter what the payment is for, such as December reels.";
    if (received && !method) issues.method = "Choose how the client paid you.";
    const minor = parseAmount(amount);
    if (!minor)
      issues.amount =
        "Enter an amount above zero with up to two decimal places, such as 20000 or 500.50.";
    else if (linked && minor > linked.balance)
      issues.amount =
        "Only " +
        money(linked.balance, currency) +
        " is due. Enter that amount or less, or choose a separate payment.";
    if (also) {
      if (!nextDay || nextDay <= day)
        issues.nextDay = "Choose a next payment date after the date received.";
      if (!parseAmount(nextAmount))
        issues.nextAmount =
          "Enter the next amount above zero with up to two decimal places.";
      if (!nextName.trim())
        issues.nextName = "Enter what the next payment is for.";
    }
    warn(issues);
    if (Object.keys(issues).length) {
      const input = e.currentTarget.querySelector<HTMLElement>(
        '[name="' + Object.keys(issues)[0] + '"]',
      );
      input?.focus();
      return;
    }
    if (
      received &&
      !row.version &&
      rows.some(
        (p) =>
          p.kind === "Payment" &&
          !p.data.archived &&
          p.client === client &&
          p.data.amount === minor &&
          p.data.day === day &&
          currencyOf(p, rows) === currency,
      ) &&
      !confirm(
        "A payment with this amount and date already exists for this client. Record another?",
      )
    )
      return;
    const data = {
      ...d,
      name: name.trim(),
      ...(received ? { notes: notes.trim() } : {}),
      currency,
      amount: minor,
      ...(received ? { day, method, bill: bill || undefined } : { due: day }),
    };
    saving(true);
    try {
      await submit(
        { ...row, client, data },
        also
          ? {
              kind: "Billing",
              client,
              version: 0,
              id: nextId.current,
              data: {
                name: nextName.trim(),
                due: nextDay,
                amount: parseAmount(nextAmount),
                currency,
              },
            }
          : undefined,
        proof,
      );
    } finally {
      saving(false);
    }
  }
  return (
    <form
      className="payForm"
      onSubmit={record}
      noValidate
      onChange={(e) => {
        const k = e.target.name;
        warn((prev) => ({ ...prev, [k]: "" }));
      }}
    >
      <h2>
        {received
          ? row.version
            ? "Edit payment"
            : "Record payment"
          : row.version
            ? "Edit next payment"
            : "Schedule next payment"}
      </h2>
      <label>
        Client
        <select
          name="client"
          disabled={!!row.version || !!d.bill}
          value={client}
          onChange={(e) => {
            select(e.target.value);
            link("");
            value("");
            annotate("");
            purpose("");
            code("INR");
            mode("");
            plan(false);
            estimate("");
            reason("");
            due("");
            chooseProof(undefined);
            if (proofInput.current) proofInput.current.value = "";
            warn({});
          }}
        >
          <option value="">Choose client</option>
          {rows
            .filter(
              (r) =>
                r.kind === "Client" && (!r.data.archived || r.id === client),
            )
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.data.name}
              </option>
            ))}
        </select>
        {label("client")}
      </label>
      {received && client && dues.length > 0 && (
        <label>
          Apply to
          <select
            value={bill}
            onChange={(e) => {
              link(e.target.value);
              const b = dues.find((b) => b.id === e.target.value);
              if (b) {
                purpose(b.data.name);
                code(b.data.currency);
                value(String(b.balance / 100));
              }
            }}
          >
            <option value="">Separate payment</option>
            {dues.map((b) => (
              <option value={b.id} key={b.id}>
                {b.data.name} · {money(b.balance, b.data.currency)} due{" "}
                {date(b.data.due)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div>
        <DateField
          title={received ? "Date received" : "Next payment date"}
          name="day"
          value={day}
          change={when}
        />
        {label("day")}
      </div>
      {received && (
        <label>
          Payment method
          <select
            name="method"
            value={method}
            onChange={(e) => mode(e.target.value)}
          >
            <option value="">Choose method</option>
            {Array.from(new Set([...methods, d.method].filter(Boolean))).map(
              (m) => (
                <option key={m}>{m}</option>
              ),
            )}
          </select>
          {label("method")}
        </label>
      )}
      {linked && (
        <section>
          <button
            type="button"
            onClick={() => value(String(linked.balance / 100))}
          >
            Full balance
          </button>
          <button
            type="button"
            onClick={(e) => {
              value("");
              e.currentTarget.form
                ?.querySelector<HTMLInputElement>('input[name="amount"]')
                ?.focus();
            }}
          >
            Partial payment
          </button>
          <small>
            Remaining after payment ·{" "}
            {money(
              Math.max(0, linked.balance - (parseAmount(amount) || 0)),
              currency,
            )}
          </small>
        </section>
      )}
      <label>
        Amount ({units})
        <input
          name="amount"
          inputMode="decimal"
          placeholder="20000"
          value={amount}
          onChange={(e) => value(e.target.value)}
        />
        {label("amount")}
      </label>
      <small>
        {currency === "INR" ? "Enter rupees. " : ""}
        {parseAmount(amount)
          ? money(parseAmount(amount), currency)
          : "20000 = " + money(2000000, currency)}
      </small>
      <label>
        What is it for?
        <input
          name="name"
          maxLength={180}
          value={name}
          placeholder="December social media management"
          onChange={(e) => purpose(e.target.value)}
        />
        {label("name")}
      </label>
      {received && (
        <label>
          Notes (optional)
          <textarea
            value={notes}
            name="notes"
            maxLength={30000}
            onChange={(e) => annotate(e.target.value)}
          />
        </label>
      )}
      {received && !bill && dues.length > 0 && (
        <p>
          A separate payment will not reduce a payment due. Select Apply to if
          this settles a balance.
        </p>
      )}
      {!linked && (
        <details>
          <summary>Currency · {currency}</summary>
          <label>
            Currency
            <select value={currency} onChange={(e) => code(e.target.value)}>
              {Array.from(
                new Set(["INR", "USD", "EUR", "GBP", "AED", currency]),
              ).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </details>
      )}
      {linked && (
        <p>
          Remaining after this payment ·{" "}
          {money(Math.max(0, linked.balance - parseAmount(amount)), currency)}
        </p>
      )}
      {received && !row.version && (
        <label>
          <input
            type="checkbox"
            checked={also}
            onChange={(e) => {
              plan(e.target.checked);
              if (e.target.checked) {
                estimate(amount);
                reason(name);
              }
            }}
          />{" "}
          Schedule the next payment too
        </label>
      )}
      {also && (
        <fieldset>
          <legend>Next payment</legend>
          <div>
            <DateField
              title="Next payment date"
              name="nextDay"
              value={nextDay}
              change={due}
            />
            {label("nextDay")}
          </div>
          <label>
            Next amount ({units})
            <input
              name="nextAmount"
              inputMode="decimal"
              value={nextAmount}
              onChange={(e) => estimate(e.target.value)}
            />
            {label("nextAmount")}
          </label>
          <label>
            Next payment for
            <input
              name="nextName"
              maxLength={180}
              value={nextName}
              onChange={(e) => reason(e.target.value)}
            />
            {label("nextName")}
          </label>
        </fieldset>
      )}
      {received && (
        <details open={!!proof || !!errors.proof || undefined}>
          <summary>Payment proof (optional)</summary>
          <label>
            Attach file
            <input
              ref={proofInput}
              name="proof"
              type="file"
              accept={proofTypes}
              disabled={busy}
              onChange={(e) => chooseProof(e.target.files?.[0])}
            />
            {label("proof")}
          </label>
          <small>JPG, PNG, WebP or PDF · Up to 20 MB</small>
          {proof && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (proofInput.current) proofInput.current.value = "";
                chooseProof(undefined);
                warn({ ...errors, proof: "" });
              }}
            >
              Clear file
            </button>
          )}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <section>
        <button type="button" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : received ? "Save payment" : "Save next payment"}
        </button>
      </section>
      {!!row.version && !d.archived && (
        <button
          className="archivePayment"
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Archive this entry? The payment totals will be recalculated.",
              )
            )
              submit({ ...row, data: { ...d, archived: true } });
          }}
        >
          Archive entry
        </button>
      )}
    </form>
  );
}
