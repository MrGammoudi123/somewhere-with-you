import { afterEach, describe, expect, it, vi } from "vitest";
import { createReviewRequest } from "@/lib/review-request";
import { MIDNIGHT_AT } from "@/lib/midnight";
const partner = { name: "Demo Guest", appearance: { skin: "#eee", hair: "#111", hairStyle: "short" as const, outfit: "#abc" } };
const call = (req: ReturnType<typeof createReviewRequest>, path: string, body: unknown) => req(path, {method:"POST", body:JSON.stringify(body)});
afterEach(()=>vi.useRealTimers());
describe("isolated visual review",()=>{
 it("counts down and unlocks only this review without changing the real target",async()=>{
   vi.useFakeTimers();vi.setSystemTime(new Date("2026-12-23T12:00:00Z"));
   const a=createReviewRequest(partner), b=createReviewRequest(partner);
   const start=await (await call(a,"/api/world/midnight",{action:"start"})).json();
   expect(start.eventAt-start.serverNow).toBe(60_000);expect(start.realAt).toBe(MIDNIGHT_AT);
   expect((await (await b("/api/world/midnight")).json()).eventAt).toBeNull();
   const before=await (await call(a,"/api/world/sync",{x:1160,y:184})).json();expect(before.correction).toBeTruthy();
   vi.advanceTimersByTime(60_000);
   const after=await (await call(a,"/api/world/sync",{x:1160,y:184})).json();expect(after.correction).toBeNull();expect(after.partner.zone).toBe("gallery");
 });
 it("fails closed for unknown or live-only operations and does not use network",async()=>{
   const req=createReviewRequest(partner);const spy=vi.spyOn(globalThis,"fetch");
   try{expect((await call(req,"/api/auth/login",{code:"test"})).status).toBe(403);expect((await req("https://example.com")).status).toBe(403);expect(spy).not.toHaveBeenCalled();}finally{spy.mockRestore();}
 });
});
