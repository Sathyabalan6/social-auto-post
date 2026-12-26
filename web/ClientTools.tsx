import type { Data } from "./main";
import { useState } from "react";

export async function readLogo(file: File) {
  const size = (file.size / 1048576).toFixed(2) + " MB";
  if (file.size > 2097152)
    throw Error(
      "This file is " + size + ". Choose a logo up to 2 MB (2,097,152 bytes).",
    );
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...nums: number[]) => nums.every((n, i) => bytes[i] === n);
  const mime = starts(137, 80, 78, 71, 13, 10, 26, 10)
    ? "image/png"
    : starts(255, 216, 255)
      ? "image/jpeg"
      : starts(82, 73, 70, 70) &&
          String.fromCharCode(...bytes.slice(8)) === "WEBP"
        ? "image/webp"
        : "";
  if (!mime)
    throw Error(
      file.name +
        " is not a supported logo. Export the image as PNG, JPEG or WebP.",
    );
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(
        Error(
          "Could not read " +
            file.name +
            ". Check that the file is available locally.",
        ),
      );
    reader.readAsDataURL(file.slice(0, file.size, mime));
  });
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
  } catch {
    throw Error(
      "This image could not be opened. Export a fresh copy of " +
        file.name +
        " and try again.",
    );
  }
  return src;
}

export function ContactActions({ data }: { data: Data }) {
  const values = [data.phone, data.contact]
    .filter(Boolean)
    .flatMap((v) => String(v).split(/[·,;/\n]/))
    .map((s) => s.trim())
    .filter((s) => /^\+?[\d ()-]+$/.test(s))
    .map((s) => s.replace(/[^\d+]/g, ""))
    .filter((s) => /^\+?\d{7,15}$/.test(s));
  const phones = Array.from(new Set(values));
  return (
    <div className="quickActions">
      {phones.map((p) => {
        const number = p.startsWith("+")
          ? p.slice(1)
          : /^[6-9]\d{9}$/.test(p)
            ? "91" + p
            : /^91[6-9]\d{9}$/.test(p)
              ? p
              : "";
        return (
          <div key={p}>
            <a href={"tel:" + p}>Call{phones.length > 1 ? " " + p : ""}</a>
            {number && (
              <a
                href={"https://wa.me/" + number}
                target="_blank"
                rel="noreferrer"
                aria-label={"WhatsApp " + p}
              >
                WhatsApp {phones.length > 1 ? p.slice(-4) : ""} ↗
              </a>
            )}
          </div>
        );
      })}
      {data.email && <a href={"mailto:" + data.email}>Email</a>}
    </div>
  );
}

export function BrandCard({ data, edit }: { data: Data; edit: () => void }) {
  const [copied, setCopied] = useState("");
  const colors = Array.from(
    new Set(
      (
        String(data.colors || "").match(
          /#(?:[a-f0-9]{8}|[a-f0-9]{6}|[a-f0-9]{3})\b/gi,
        ) || []
      ).map((x) => x.toUpperCase()),
    ),
  );
  const hasLogo = data.logo || data.landscapeLogo;
  return (
    <article className="brandCard">
      <section>
        <h2>Brand assets</h2>
        <button
          onClick={() => {
            edit();
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLButtonElement>(
                  ".clientJump button:last-child",
                )
                ?.click(),
            );
          }}
        >
          Edit branding
        </button>
      </section>
      {hasLogo ? (
        <div className="assetGrid">
          {["logo", "landscapeLogo"].map((k) => {
            const src = data[k],
              name = k === "logo" ? "Standard" : "Landscape";
            return (
              src && (
                <div key={k}>
                  <small>{name} logo</small>
                  <img src={src} alt={name + " logo"} />
                  <a
                    href={src}
                    download={
                      data.name +
                      "-" +
                      name +
                      "." +
                      src.split(";")[0].split("/")[1]
                    }
                    aria-label={"Download " + name.toLowerCase() + " logo"}
                  >
                    Download ↓
                  </a>
                </div>
              )
            );
          })}
        </div>
      ) : (
        <p>Add a standard or landscape logo in Edit branding.</p>
      )}
      {data.colors && (
        <>
          <p>
            <small>Brand colours</small>
            <br />
            {String(data.colors)
              .replace(/#(?:[a-f0-9]{8}|[a-f0-9]{6}|[a-f0-9]{3})\b/gi, "")
              .replace(/^[\s,;·]+|[\s,;·]+$/g, "")}
          </p>
          <div className="swatches">
            {colors.map((hex) => (
              <button
                key={hex}
                title="Copy HEX code"
                aria-label={"Copy " + hex}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(hex);
                    setCopied("Copied " + hex);
                  } catch {
                    setCopied("Select and copy " + hex);
                  }
                }}
              >
                <span style={{ backgroundColor: hex }} />
                {hex}
              </button>
            ))}
          </div>
          <small role="status">{copied}</small>
        </>
      )}
      {["fonts", "guidelines"].map(
        (k) =>
          data[k] && (
            <p key={k}>
              <small>{k === "fonts" ? "Fonts" : "Guidelines"}</small>
              <br />
              {data[k]}
            </p>
          ),
      )}
    </article>
  );
}
