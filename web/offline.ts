import { get, set, del } from "idb-keyval";
const encoder = new TextEncoder();
function access() {
  const { secret, expires, workspace } = JSON.parse(
    sessionStorage.access || "{}",
  );
  if (!secret || Date.now() >= expires) throw Error("Please sign in");
  return {
    workspace,
    key: crypto.subtle.importKey(
      "raw",
      Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)),
      "AES-GCM",
      false,
      ["encrypt", "decrypt"],
    ),
  };
}
export async function read() {
  const { workspace, key } = access();
  const blob = await get(workspace);
  if (!blob) return { rows: [], pending: [] };
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.iv },
    await key,
    blob.bytes,
  );
  return JSON.parse(new TextDecoder().decode(data));
}
export async function write(data: unknown) {
  const { workspace, key } = access(),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key,
    encoder.encode(JSON.stringify(data)),
  );
  await set(workspace, { iv, bytes });
}
export async function clear() {
  await del(access().workspace);
  sessionStorage.removeItem("access");
}
