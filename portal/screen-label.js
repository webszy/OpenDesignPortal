// Visible artboard title. The prompt still uses the full catalog label.

export function screenChromeName(label, projectName) {
  const text = String(label || "").replace(/\s+/g, " ").trim();
  const project = String(projectName || "").replace(/\s+/g, " ").trim();
  if (!text || !project) return text;
  const suffix = " · " + project;
  if (!text.endsWith(suffix)) return text;
  const name = text.slice(0, -suffix.length).trim();
  return name || text;
}
