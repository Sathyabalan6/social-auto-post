import type { Data } from "./main";
export function size(n: number) {
  const i = Math.min(3, Math.max(0, Math.floor(Math.log2(n || 1) / 10)));
  return (
    (n / 1024 ** i).toLocaleString("en-IN", { maximumFractionDigits: 1 }) +
    " " +
    ["B", "KB", "MB", "GB"][i]
  );
}
export const indiaDate = (timestamp: string) =>
  new Date(Date.parse(timestamp) + 19800000).toISOString().slice(0, 10);
export function coverFile(files: Data[], row: Data) {
  const visual = files.filter(
    (f) => f.record === row.id && f.mime !== "application/pdf",
  );
  return visual.find((f) => f.id === row.data.cover) || visual[0];
}
export function families(files: Data[]) {
  const index = new Map(files.map((f) => [f.id, f]));
  const root = (f: Data) => {
    while (index.has(f.parent)) f = index.get(f.parent)!;
    return f;
  };
  return files
    .filter((f) => !index.has(f.parent))
    .map((original) => ({
      original,
      revisions: files.filter((f) => f !== original && root(f) === original),
    }));
}
export function sendFile(
  record: string,
  file: File,
  parent: string,
  progress: (value: string) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      "/api/files/" +
        record +
        "?" +
        new URLSearchParams({ name: file.name, parent }),
    );
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        progress(Math.round((e.loaded * 100) / e.total) + "%");
    };
    xhr.onload = () =>
      xhr.status === 200
        ? resolve()
        : reject(Error(xhr.response?.error || "Upload failed"));
    xhr.onerror = () =>
      reject(Error("Connection lost. Check the file list before retrying."));
    xhr.send(file);
  });
}
