export function buildBlueprintFilename(
  projectName: string,
  version?: string
): string {
  const baseSlug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");

  const cleanVersion = (version ?? "")
    .trim()
    .replace(/^v/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-");

  const namePart = baseSlug || "blueprint";
  return cleanVersion ? `${namePart}-v${cleanVersion}.md` : `${namePart}.md`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/markdown;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
