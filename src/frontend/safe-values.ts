/** Keep post-login navigation on this application, including backslash URL tricks. */
export function safeNextPath(value?: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return "/dashboard";
  try {
    const url = new URL(value, "https://reroute.invalid");
    if (
      url.origin !== "https://reroute.invalid" ||
      ["/login", "/auth", "/signup", "/forgot-password", "/reset-password"].includes(url.pathname)
    )
      return "/dashboard";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/dashboard";
  }
}
export function postLoginPath(value?: string | null): string {
  const next = safeNextPath(value);
  return /^\/settings(?:[?#]|$)/.test(next) ? "/dashboard" : next;
}
/** Quoting alone does not neutralize spreadsheet formula injection. */
export function safeCsvCell(value: string): string {
  const text =
    /^[\s]*[=+\-@]/.test(value) || /^[\t\r]/.test(value) ? "'" + value : value;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
