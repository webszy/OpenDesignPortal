// Pure path and header helpers. Safe to import from the Worker bundle.

export const prdDownloadExtensions = new Set([
  "md", "markdown", "txt", "text", "pdf", "rtf", "epub",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "tsv",
  "odt", "ods", "odp", "pages", "numbers", "key",
]);

function attachmentName(filename) {
  const cleaned = String(filename || "download").replace(/[\u0000-\u001F\u007F"\\]/g, "_");
  const ascii = cleaned.replace(/[^\x20-\x7E]/g, "_") || "download";
  const encoded = encodeURIComponent(cleaned).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

// Return an attachment header for /<app>/prd/<file>, or "" for every other path.
export function prdContentDisposition(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) return "";
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch { return ""; }
  const match = /^\/[^/]+\/prd\/(.+)$/.exec(decoded);
  if (!match) return "";
  const parts = match[1].split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return "";
  const filename = parts[parts.length - 1];
  if (!filename || filename.startsWith(".")) return "";
  const extension = filename.includes(".") ? filename.split(".").pop().toLowerCase() : "";
  if (!prdDownloadExtensions.has(extension)) return "";
  return attachmentName(filename);
}
