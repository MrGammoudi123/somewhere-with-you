"use client";
import { useEffect } from "react";

export default function ChildWaiting({ onReady, onLeave }: { onReady: () => void; onLeave: () => void }) {
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const d = await (await fetch("/api/me", { cache: "no-store" })).json();
        if (d.child?.released) onReady();
      } catch { /* try again */ }
    }, 15_000);
    return () => clearInterval(t);
  }, [onReady]);
  return (
    <main className="fixed inset-0 grid place-items-center bg-[#14122a] p-4 text-center text-[#fff3e0]">
      <div className="panel max-w-sm px-6 py-5">
        <p className="pixel-font text-2xl">Not yet…</p>
        <p className="mt-2 text-sm">The island is still keeping a little secret. Come back after it has been shared.</p>
        <button className="btn mt-4 !min-h-11" onClick={onLeave}>Leave</button>
      </div>
    </main>
  );
}
