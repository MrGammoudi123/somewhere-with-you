// The same in-memory clock is shared by all server routes in a local rehearsal.
import { MIDNIGHT_AT, rehearsalAllowed, type Role } from "./midnight";
type Rehearsal = { at: number | null; lit: Record<Role, boolean> };
const runtime = globalThis as typeof globalThis & { __swyMidnightRehearsal?: Rehearsal };
export function rehearsal() {
  return runtime.__swyMidnightRehearsal ??= { at: null, lit: { host: false, guest: false } };
}
export function eventTime(req: Request) {
  return rehearsalAllowed(process.env, req.url) ? rehearsal().at : MIDNIGHT_AT;
}
export function galleryUnlocked(req: Request) {
  const at = eventTime(req);
  return at !== null && Date.now() >= at;
}
