"use client";
import { useEffect, useRef } from "react";
import { T } from "@/i18n/tn";
import Icon, { type IconName } from "./Icon";

/** Shared dialog frame: labelled, focus-aware, closes with Escape, the backdrop or a large button. */
export default function Modal({ title, icon, onClose, children, closeLabel = T.menu.close, wide }: { title: string; icon?: IconName; onClose: () => void; children: React.ReactNode; closeLabel?: string; wide?: boolean }) {
  const close = useRef<HTMLButtonElement>(null);
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && latest.current();
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); before?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[#0a0d2a]/65 p-3" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`panel popin flex max-h-[88dvh] w-full flex-col p-4 ${wide ? "max-w-lg" : "max-w-sm"}`} onClick={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between gap-3">
          <h2 className="pixel-font flex min-w-0 items-center gap-2 text-xl font-semibold">{icon && <Icon name={icon} size={24} />}<span>{title}</span></h2>
          <button ref={close} className="btn btn-icon" aria-label={closeLabel} onClick={onClose}><Icon name="close" size={16} /></button>
        </header>
        <div className="scroll mt-3 min-h-0 px-1 pb-1">{children}</div>
      </section>
    </div>
  );
}
