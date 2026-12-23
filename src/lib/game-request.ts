// Preview-only requests never reach the real API. Normal gameplay uses native fetch.
export async function gameRequest(path: string, init?: RequestInit): Promise<Response> {
  if (typeof window !== "undefined" && process.env.SWY_REVIEW_BUILD === "true" && window.location.pathname.replace(/\/$/, "") === "/rehearsal-preview") {
    const { demoRequest } = await import("./demo-request");
    return demoRequest(path, init);
  }
  return fetch(path, init);
}
