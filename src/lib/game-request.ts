// Preview-only requests never reach the real API. Production mode uses native fetch.
export async function gameRequest(path: string, init?: RequestInit): Promise<Response> {
  if (typeof window !== "undefined" && process.env.SWY_REVIEW_BUILD === "true") {
    const p = window.location.pathname.replace(/\/$/, "") || "/";
    if (p === "/" || p === "/rehearsal-preview") {
      const { demoRequest } = await import("./demo-request");
      return demoRequest(path, init);
    }
  }
  return fetch(path, init);
}
