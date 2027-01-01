"use client";
/** Family additions to the existing menus and cards. Same classes, icons and sizes as the couple's reactions. */
import { useEffect, useState, useSyncExternalStore } from "react";
import Icon, { type IconName } from "@/components/Icon";
import type { GameBridge } from "@/game/bridge";
import { roomAt } from "@/game/rooms";
import { newId } from "./link";
import { FAMILY_KINDS, LABEL, RANGE, type Adult, type FamilyKind, type FamilyView } from "./shared";

const ICON: Record<FamilyKind, IconName> = { hug: "hug", hands: "hands", piggyback: "heart", play: "laugh", five: "five" };
const noChange = () => () => {};

export function useFamily(bridge: GameBridge | null | undefined): FamilyView | null {
  return useSyncExternalStore(bridge?.family.subscribe ?? noChange, () => bridge?.family.view ?? null, () => null);
}
/** Positions live outside React; a slow tick is enough for "near enough to hug". */
function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}
const within = (a: { x: number; y: number }, b: { x: number; y: number }) => roomAt(a)?.id === roomAt(b)?.id && Math.hypot(a.x - b.x, a.y - b.y) <= RANGE;

type Props = { bridge: GameBridge; say: (t: string) => void; onClose: () => void };
export function FamilyTray({ bridge, say, onClose }: Props) {
  const view = useFamily(bridge);
  useTick(300);
  if (!view?.released || !view.child) return null;
  const child = bridge.child, me = bridge.local;
  const targets = child
    ? (view.adults ?? []).filter((a) => a.online).map((a) => ({ adult: a.role as Adult | undefined, name: a.name, near: within(me, a) }))
    : view.child.online ? [{ adult: undefined, name: view.child.name, near: within(me, view.child) }] : [];
  async function ask(kind: FamilyKind, adult: Adult | undefined) {
    onClose();
    const r = await bridge.family.send({ type: "ask", id: newId(), kind, adult });
    if (!r.ok) say(r.error ?? "Not now.");
  }
  if (child && !targets.length) return <div role="group" aria-label="Together"><header className="react-head"><h2 className="pixel-font">Together</h2><p role="status" className="react-place">Waiting for them to come to the island.</p></header></div>;
  return (
    <>
      {targets.map((t) => (
        <div key={t.name} role="group" aria-label={`With ${t.name}`} data-family="">
          <header className="react-head">
            <h2 className="pixel-font">With {t.name}</h2>
            <p role="status" className={`react-place ${t.near ? "is-near" : ""}`}>{t.near ? `${t.name} is right here` : `Walk closer to ${t.name}`}</p>
          </header>
          <div className="react-grid react-duo">
            {FAMILY_KINDS.map((k) => (
              <button key={k} className="react-tile" aria-label={`${LABEL[k]} with ${t.name}`} aria-disabled={!t.near} onClick={() => (t.near ? void ask(k, t.adult) : say(`Walk closer to ${t.name}`))}>
                <Icon name={ICON[k]} size={30} /><span>{LABEL[k]}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

/** Invitation, waiting and "let go", in the same places as the couple's cards. */
export function FamilyCards({ bridge, say, touch }: { bridge: GameBridge; say: (t: string) => void; touch: boolean }) {
  const view = useFamily(bridge);
  if (!view?.released || !view.child) return null;
  const child = bridge.child, { ask, act } = view;
  const nameOf = (adult: Adult) => (child ? view.adults?.find((a) => a.role === adult)?.name ?? "" : view.child!.name);
  const send = async (cmd: Parameters<typeof bridge.family.send>[0]) => { const r = await bridge.family.send(cmd); if (!r.ok) say(r.error ?? "Not now."); };
  if (ask && (ask.by === "child") !== child) {
    const who = nameOf(ask.adult);
    return (
      <div role="alertdialog" aria-label={`${who}: ${LABEL[ask.kind]}?`} className="react-card panel popin">
        <div className="flex items-center gap-3">
          <span className="bob shrink-0"><Icon name={ICON[ask.kind]} size={44} /></span>
          <p className="pixel-font text-xl leading-tight">{who}: {LABEL[ask.kind]}?</p>
        </div>
        <div className="mt-2.5 flex">
          <button data-react-key="n" className="btn !min-h-12 flex-1" onClick={() => void send({ type: "answer", id: ask.id, accept: false })}>Not now{!touch && <kbd aria-hidden="true" className="react-key">N</kbd>}</button>
          <button data-react-key="y" className="btn btn-primary !min-h-12 flex-1" onClick={() => void send({ type: "answer", id: ask.id, accept: true })}>Yes{!touch && <kbd aria-hidden="true" className="react-key">Y</kbd>}</button>
        </div>
      </div>
    );
  }
  if (ask) {
    return (
      <div className="react-card react-wait panel rise">
        <span className="bob shrink-0"><Icon name={ICON[ask.kind]} size={28} /></span>
        <div className="min-w-0 flex-1" role="status"><p className="pixel-font text-lg leading-tight">{LABEL[ask.kind]}</p><p className="truncate text-sm text-[#ffeedd]/75">Waiting for {nameOf(ask.adult)}…</p></div>
        <button className="btn btn-sm !min-h-11" onClick={() => void send({ type: "cancel", id: ask.id })}>Cancel</button>
      </div>
    );
  }
  return null;
}

export function FamilyNow({ bridge }: { bridge: GameBridge }) {
  const view = useFamily(bridge), act = view?.act;
  if (!act || (!bridge.child && act.adult !== bridge.me.role)) return null;
  return (
    <div role="group" aria-label="Family moment" className="chip rise pointer-events-auto mx-auto flex w-fit items-center gap-2 py-0.5 pl-3 pr-0.5">
      <Icon name={ICON[act.kind]} size={22} /><span className="pixel-font text-lg">{LABEL[act.kind]}</span>
      <button className="btn !min-h-11" onClick={() => void bridge.family.send({ type: "stop" })}>{act.kind === "piggyback" ? "Down" : "Let go"}</button>
    </div>
  );
}
