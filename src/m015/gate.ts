// Server only. Deliberately independent of rehearsal offsets and client clocks.
const opens = Date.parse("2027-01-01T00:15:00+01:00");
export function available() {
  return Date.now() >= opens;
}
export async function gated(role: unknown, load: () => Promise<string>) {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "Content-Type": "text/javascript; charset=utf-8",
    Vary: "Cookie",
  };
  if (!available() || (role !== "host" && role !== "guest"))
    return new Response(null, { status: 404, headers });
  return new Response(await load(), { headers });
}
