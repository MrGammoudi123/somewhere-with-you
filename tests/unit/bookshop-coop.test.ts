import { describe, expect, it } from "vitest";
import { applyBookshop, applyBookshopOnce, availableOrders, emptyBookshop, findMatchingCustomer, readBookshop, tickBookshop, viewBookshop } from "@/lib/bookshop";
import { BookshopLink } from "@/game/bookshop-link";
const t = 1_700_000_000_000;
function shop() {
  const state = emptyBookshop(t);
  state.open = false;
  tickBookshop(state, t + 10_000);
  return { state, c: state.customers[0], now: t + 11_000 };
}
describe("M019 cooperative order reservation and returning items", () => {
  it("claims a customer on first pick, blocks a stale competing pick, then clears and lets partner take it", () => {
    const { state, c, now } = shop();
    const cmd = {type: "pick" as const, item:c.items[0], customerId:c.id};
    expect(applyBookshopOnce(state,cmd,"one",{role:"guest",now}).ok).toBe(true);
    expect(state.hands.guest?.customerId).toBe(c.id);
    expect(availableOrders(state,"host")).toEqual([]);
    expect(applyBookshopOnce(state,cmd,"two",{role:"host",now})).toEqual({ok:false,error:"order_taken"});
    expect(state.hands.host).toBeNull();
    expect(applyBookshop(state,{type:"drop_hand"},{role:"guest",now:now+100}).ok).toBe(true);
    expect(state.hands.guest).toBeNull();
    expect(applyBookshopOnce(state,cmd,"three",{role:"host",now:now+101}).ok).toBe(true);
    expect(state.hands.host?.customerId).toBe(c.id);
  });
  it("keeps identical orders for different customers independent, and stale serve/checkout cannot duplicate sales", () => {
    const { state, c, now } = shop();
    const second = {...c,id:"c-other",items:[...c.items],slot:1,path:[...c.path]};
    state.customers.push(second);
    for(const item of c.items) {
      expect(applyBookshop(state,{type:"pick",item,customerId:c.id},{role:"guest",now}).ok).toBe(true);
      expect(applyBookshop(state,{type:"pick",item,customerId:second.id},{role:"host",now}).ok).toBe(true);
    }
    expect(findMatchingCustomer(state,state.hands.host,"host")?.id).toBe(second.id);
    expect(applyBookshop(state,{type:"serve",customerId:c.id},{role:"host",now})).toEqual({ok:false,error:"order_taken"});
    expect(applyBookshop(state,{type:"serve",customerId:c.id},{role:"guest",now}).ok).toBe(true);
    expect(state.hands.guest).toBeNull();
    expect(state.hands.host?.customerId).toBe(second.id);
    expect(applyBookshop(state,{type:"pick",item:c.items[0],customerId:c.id},{role:"guest",now:now+100})).toEqual({ok:false,error:"order_taken"});
    const arrives=c.path.at(-1)?.at ?? now;
    const checkout={type:"checkout" as const,customerId:c.id,given:c.paid-c.total};
    expect(applyBookshopOnce(state,checkout,"sale",{role:"host",now:arrives+1000}).ok).toBe(true);
    const cash=state.cash;
    expect(applyBookshopOnce(state,checkout,"sale2",{role:"guest",now:arrives+1000}).ok).toBe(false);
    expect(state.cash).toBe(cash);
    expect(state.served).toBe(1);
  });
  it("expires abandoned reservations without deleting carried items, and clearing one hand never touches the other", () => {
    const { state, c, now } = shop();
    expect(applyBookshop(state,{type:"pick",item:c.items[0],customerId:c.id},{role:"host",now}).ok).toBe(true);
    tickBookshop(state,now+181_000);
    expect(state.hands.host?.items).toEqual([c.items[0]]);
    expect(state.hands.host?.customerId).toBeUndefined();
    expect(applyBookshop(state,{type:"pick",item:c.items[0],customerId:c.id},{role:"guest",now:now+182_000}).ok).toBe(true);
    expect(applyBookshop(state,{type:"drop_hand"},{role:"host",now:now+182_100}).ok).toBe(true);
    expect(state.hands.host).toBeNull();
    expect(state.hands.guest?.customerId).toBe(c.id);
  });
  it("legacy carried bundles can still be returned; stale sync cannot restore a cleared hand", () => {
    const {state,c,now}=shop();
    state.hands.host={items:[c.items[0]],wrapped:true,bow:"rose"};
    const restored=readBookshop(JSON.parse(JSON.stringify(state)),now);
    const link=new BookshopLink();
    const before=viewBookshop(restored);
    expect(link.apply(before)).toBe(true);
    expect(applyBookshop(restored,{type:"drop_hand"},{role:"host",now}).ok).toBe(true);
    expect(link.apply(viewBookshop(restored))).toBe(true);
    expect(link.apply(before)).toBe(false);
    expect(link.view?.hands.host).toBeNull();
  });
});
