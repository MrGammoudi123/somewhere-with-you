import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { worldState } from "@/db/schema";
import { BOOKSHOP_KEY, emptyBookshop, readBookshop, tickBookshop, type BookshopState } from "./bookshop";

export async function readBookshopRow(): Promise<BookshopState> {
  const [row] = await db.select().from(worldState).where(eq(worldState.key, BOOKSHOP_KEY)).limit(1);
  const state = readBookshop(row?.value);
  return state;
}

export async function tendBookshop(current: BookshopState, active: boolean, now: number): Promise<BookshopState> {
  if (!active) return current;
  const changed = tickBookshop(current, now);
  if (changed) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(735920, 5)`);
      const [row] = await tx.select().from(worldState).where(eq(worldState.key, BOOKSHOP_KEY)).limit(1);
      const fresh = row ? readBookshop(row.value, now) : emptyBookshop(now);
      if (tickBookshop(fresh, now) || !row) {
        const value = { value: fresh, updatedAt: new Date(now) };
        await tx.insert(worldState).values({ key: BOOKSHOP_KEY, ...value }).onConflictDoUpdate({ target: worldState.key, set: value });
      }
    });
  }
  return current;
}
