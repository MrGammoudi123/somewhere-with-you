"use client";
import { gameRequest } from "@/lib/game-request";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Appearance } from "@/db/schema";
import { audio } from "@/game/audio";
import { EMOJI, GameBridge, type CoupleKind, type HudState } from "@/game/bridge";
import { GALLERY_DOOR, inGallery, type FrameId } from "@/game/gallery";
import { NetClient, type ChatMsg, type Prompt } from "@/game/net";
import { nearestFree, roomAt, ROOMS, type RoomId } from "@/game/rooms";
import { T } from "@/i18n/tn";
import { emptyWorld, other, viewFor, type Role, type WorldView } from "@/lib/activities";
import type { CinemaView } from "@/lib/cinema";
import { clockText } from "@/lib/cinema-sync";
import type { MidnightState } from "@/lib/midnight";
import { Book, CafeStation, Deck, Decor, Dock, Fire, Garden, KeyHint } from "./Activities";
import Cinema from "./cinema/Cinema";
import FilmPicker from "./cinema/FilmPicker";
import Icon, { type IconName } from "./Icon";
import Journal from "./Journal";
import { FrameCard, Surprise } from "./Memories";
import Midnight from "./Midnight";

export type Info = {
  me: { id: number; role: Role; name: string; appearance: Appearance; onboarded: boolean };
  partner: { name: string; appearance: Appearance; role: string } | null;
  position: { x: number; y: number; dir: "up" | "down" | "left" | "right" } | null;
};
type Panel = "journal" | "deck" | "decor" | "book" | "surprise" | "films" | FrameId;
const FRAMES: readonly string[] = ["library", "pizza", "months"];
const COUPLE: [CoupleKind, IconName][] = [["hug", "hug"], ["hands", "hands"], ["dance", "dance"], ["flower", "flower"]];
const EMOTES = ["wave", "heart", "laugh", "flower", "sparkle"] as const;
const IDLE: HudState = { action: null, near: false, sitting: false, bothSitting: false, linked: false, canSit: false, star: 0 };
const noChange = () => () => {};
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;
/** What the other one just did on the shared screen. */
function didText(who: string, v: CinemaView) {
  const d = T.cinema.did;
  switch (v.action) {
    case "select": return v.film ? d.select(who, v.film.title) : "";
    case "add": return d.add(who);
    case "start": return d.start(who);
    case "play": return d.play(who);
    case "pause": return d.pause(who);
    case "seek": return d.seek(who, clockText(v.position));
    case "stop": return d.stop(who);
    default: return "";
  }
}

/** The one thing you can do right here; also bound to the E key. */
function Go({ label, icon, onClick, touch }: { label: string; icon: IconName; onClick: () => void; touch: boolean }) {
  return <button className="btn btn-primary rise pointer-events-auto !min-h-12 !px-4 text-xl" data-primary="" onClick={onClick}><Icon name={icon} />{label}<KeyHint touch={touch} /></button>;
}
function Item({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return <button className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-bold hover:bg-[#4a3d80]" onClick={onClick}><Icon name={icon} />{label}</button>;
}

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  const R = 44;
  const update = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
    setKnob({ x: Math.round(dx / 4) * 4, y: Math.round(dy / 4) * 4 });
    onMove(dx / R, dy / R);
  };
  const end = () => { active.current = null; setKnob({ x: 0, y: 0 }); onMove(0, 0); };
  return (
    <div ref={base} aria-label={T.joystick} className="chip relative h-32 w-32 touch-none select-none opacity-90"
      onPointerDown={(e) => { active.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => active.current === e.pointerId && update(e)} onPointerUp={end} onPointerCancel={end}>
      <svg aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges" className="absolute inset-0 h-full w-full"><path fill="#6f5aa6" d="M7 1h2v1H7zM6 2h4v1H6zM7 14h2v1H7zM6 13h4v1H6zM1 7h1v2H1zM2 6h1v4H2zM14 7h1v2h-1zM13 6h1v4h-1z" /></svg>
      <div className="btn btn-primary !pointer-events-none !absolute left-1/2 top-1/2 !m-0 h-12 w-12" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  );
}

export default function GameView({ info, onLogout, onEditLook }: { info: Info; onLogout: () => void; onEditLook: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const bridge = useRef<GameBridge | null>(null);
  const net = useRef<NetClient | null>(null);
  const midnight = useRef<((m: MidnightState) => void) | null>(null);
  const chatInput = useRef<HTMLInputElement>(null);
  const role = info.me.role, mateRole = other(role);

  const [zone, setZone] = useState<{ id: string; n: number } | null>(null);
  const [status, setStatus] = useState<"online" | "reconnecting">("online");
  const [partnerHere, setPartnerHere] = useState(false);
  const [mate, setMate] = useState(info.partner?.name ?? T.status.partner);
  const [log, setLog] = useState<ChatMsg[]>([]);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [toast, setToast] = useState("");
  const [hud, setHud] = useState<HudState>(IDLE);
  const [world, setWorld] = useState<WorldView>(() => viewFor(emptyWorld(), role));
  const touch = useSyncExternalStore(noChange, isTouch, () => false);
  const [menu, setMenu] = useState(false);
  const [emotes, setEmotes] = useState(false);
  const [ideas, setIdeas] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [text, setText] = useState("");
  const [showLog, setShowLog] = useState(false);
  const [clock, setClock] = useState(0);
  const [sound, setSound] = useState(() => { audio.load(); return { music: audio.music, sfx: audio.sfxOn }; });
  const [wished, setWished] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [engine, setEngine] = useState<{ bridge: GameBridge; net: NetClient } | null>(null);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showing, setShowing] = useState(false);
  const [reaction, setReaction] = useState({ text: "", at: 0 });
  const entering = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3600);
  }, []);

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); audio.dispose(); };
  }, []);

  useEffect(() => {
    let disposed = false;
    let game: { destroy(removeCanvas: boolean): void } | null = null;
    const saved = info.position ?? { x: 29.5 * 16, y: 33 * 16, dir: "down" as const };
    // Someone who left while seated comes back standing next to the bench, not inside it.
    const pos = { ...nearestFree(saved), dir: saved.dir };
    const b = new GameBridge(info.me, pos, roomAt(pos)?.id ?? "arrival");
    bridge.current = b;
    let counter = 0;
    b.onZone = (id) => { setZone({ id, n: ++counter }); setMenu(false); setEmotes(false); setPanel(null); setExpanded(false); };
    // --- cinema: names for the title card, the seat to go back to, and the partner's presses
    const cinemaNames = (other: string): [string, string] => (role === "host" ? [info.me.name, other] : [other, info.me.name]);
    b.cinema.names = cinemaNames(info.partner?.name ?? T.status.partner);
    b.cinema.resume = roomAt(saved)?.id === "cinema-in" ? ROOMS["cinema-in"].seats.find((s) => Math.hypot(s.x - saved.x, s.y - saved.y) < 3)?.id ?? null : null;
    let seen: CinemaView | null = null;
    const unsubscribe = b.cinema.subscribe(() => {
      const next = b.cinema.view!, prev = seen;
      seen = next;
      setShowing(next.show);
      if (!prev || next.rev <= prev.rev) return;
      const inside = b.local.zone === "cinema-in", who = b.partner?.name ?? T.status.partner;
      if (next.action === "idle") { if (inside) say(T.cinema.did.idle); }
      else if (next.by && next.by !== role) {
        const text = inside ? didText(who, next) : next.action === "start" ? T.cinema.elsewhere(who) : "";
        if (text) say(text);
      }
    });
    b.cinema.onReaction = (mine, emote) => { if (!mine) setReaction({ text: T.cinema.reaction(b.partner?.name ?? T.status.partner, EMOJI[emote] ?? "✨"), at: b.serverNow() }); };
    b.onWorld = setWorld;
    b.onMidnight = (m) => midnight.current?.(m);
    const n = new NetClient(b, {
      onStatus: setStatus,
      onMessages: (m) => setLog((old) => [...old, ...m.filter((x) => !old.some((o) => o.id === x.id))].slice(-60)),
      onPrompt: (p) => setPrompt((old) => (old?.id === p?.id ? old : p)),
      onToast: say,
      onUnauthorized: () => onLogout(),
    });
    net.current = n;
    (async () => {
      // A saved library position is restored only after checking this server run's event.
      if (inGallery(pos)) {
        let allowed = false;
        try {
          const r = await gameRequest("/api/world/midnight", { cache: "no-store" });
          const state: MidnightState = await r.json();
          allowed = r.ok && state.eventAt !== null && state.serverNow >= state.eventAt;
        } catch { /* fail closed */ }
        if (!allowed) b.local = { ...GALLERY_DOOR, dir: "down", zone: "hill", moving: false, pose: "none" };
        b.galleryUnlocked = allowed;
      }
      // Canvas text needs its fonts before the first label is drawn.
      const fonts = Promise.all([document.fonts.load('10px "Jersey 15"'), document.fonts.load('600 8px "Nunito Variable"')]).catch(() => undefined);
      const [{ createGame }] = await Promise.all([import("@/game/createGame"), Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))])]);
      if (disposed || !host.current) return;
      game = createGame(host.current, b);
      n.start();
      setEngine({ bridge: b, net: n });
    })();
    let last = "", linked = false;
    const poll = setInterval(() => {
      const next = JSON.stringify(b.hud);
      if (next !== last) { if (b.hud.linked && !linked) say(T.actions.walking); linked = b.hud.linked; last = next; setHud(b.hud); }
      setPartnerHere(!!b.partner?.online);
      if (b.partner?.name) { setMate(b.partner.name); b.cinema.names = cinemaNames(b.partner.name); }
      setUnlocked(b.galleryUnlocked);
    }, 120);
    const age = setInterval(() => setClock(b.serverNow()), 1000);
    const hour = new URLSearchParams(window.location.search).get("hour");
    if (hour) b.hourOverride = Number(hour);
    return () => {
      disposed = true;
      clearInterval(poll);
      clearInterval(age);
      unsubscribe();
      n.stop();
      game?.destroy(true);
      bridge.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dialogs pause movement and shortcuts for this player only.
  useEffect(() => { if (bridge.current) { bridge.current.uiOpen = !!panel; if (panel) bridge.current.joystick = { x: 0, y: 0 }; } }, [panel]);
  const zoneId = zone?.id ?? "arrival";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA"].includes((document.activeElement?.tagName ?? "").toUpperCase());
      if (e.key === "Enter" && !typing && !bridge.current?.uiOpen && (document.activeElement?.tagName !== "BUTTON")) {
        e.preventDefault();
        chatInput.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === chatInput.current) chatInput.current?.blur();
      else if (e.key.toLowerCase() === "e" && !e.repeat && !typing && !bridge.current?.uiOpen && !bridge.current?.finaleOpen) {
        const main = document.querySelector<HTMLButtonElement>("[data-primary]:not(:disabled)");
        if (main) { e.preventDefault(); main.click(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function emote(key: string) {
    bridge.current?.scene?.localEmote(key);
    net.current?.sendEmote(key);
    setEmotes(false);
  }
  const sit = () => { if (bridge.current?.scene?.toggleSit() === "busy") say(T.actions.standFirst); };

  async function couple(kind: CoupleKind) {
    if (!bridge.current?.scene?.canInteract()) return say(T.actions.standFirst);
    try {
      const r = await gameRequest("/api/world/interact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "request", kind }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      say(r.ok ? T.actions.sent(mate) : (d.error ?? T.err.generic));
      net.current?.wake();
    } catch { say(T.err.offline); }
  }
  async function respond(accept: boolean) {
    if (!prompt) return;
    const id = prompt.id;
    setPrompt(null);
    if (accept && !bridge.current?.scene?.canInteract()) bridge.current?.scene?.toggleSit();
    try {
      const r = await gameRequest("/api/world/interact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "respond", id, accept }) });
      if (!r.ok) say(((await r.json().catch(() => ({}))) as { error?: string }).error ?? T.err.generic);
      net.current?.wake();
    } catch { say(T.err.offline); }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    setIdeas(false);
    chatInput.current?.blur();
    bridge.current?.scene?.showBubble(true, t);
    try {
      const r = await gameRequest("/api/world/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
      if (!r.ok) throw new Error();
      net.current?.wake();
    } catch { setText(t); say(T.chat.fail); }
  }

  async function enter(room: RoomId) {
    const b = bridge.current;
    if (!b?.scene || entering.current) return;
    if (room !== "gallery") return b.scene.enterRoom(room);
    if (!b.galleryUnlocked) return say(T.library.locked);
    entering.current = true;
    try {
      // A fresh authenticated server confirmation, never the animation or a client clock.
      const r = await gameRequest("/api/world/midnight", { cache: "no-store" });
      const s: MidnightState = await r.json();
      if (!r.ok || s.eventAt === null || s.serverNow < s.eventAt) return say(T.library.locked);
      if (b.hud.action?.kind === "enter" && b.hud.action.room === "gallery") b.scene.enterRoom("gallery");
    } catch { say(T.err.offline); }
    finally { entering.current = false; }
  }

  const names = { [role]: info.me.name, [mateRole]: mate } as Record<Role, string>;
  const zoneInfo = zone ? T.zones[zone.id] : null;
  const act = { world, role, mate, names, bridge, net, say, now: clock };
  const a = hud.action;
  const visible = showLog ? log.slice(-14) : log.slice(-4).filter((m) => clock - m.at < 13_000);
  const inVista = zoneId === "vista", inLibrary = zoneId === "gallery", inCinema = zoneId === "cinema-in";
  // In the cinema the lines stay short and below the screen; expanded, the newest one rides the bar.
  const lines = inCinema ? visible.slice(showLog ? -4 : -2) : visible;
  const lastLine = log.length && clock - log[log.length - 1].at < 13_000 ? log[log.length - 1] : null;
  const ticker = reaction.text && clock - reaction.at < 6000 ? reaction.text : lastLine ? `${lastLine.mine ? info.me.name : mate}: ${lastLine.text}` : "";
  const canSitHere = inVista && hud.canSit;
  let context: React.ReactNode = null;
  if (a) {
    if (a.kind === "enter" && a.room !== "gallery") context = <Go touch={touch} icon={a.room === "vista" ? "moon" : a.room === "cinema-in" ? "film" : "door"} label={a.room === "cafe-in" ? T.cafe.enter : a.room === "home-in" ? T.home.enter : a.room === "cinema-in" ? T.cinema.enter : T.vista.enter} onClick={() => void enter(a.room)} />;
    else if (a.kind === "exit" && a.room !== "gallery") context = <Go touch={touch} icon="door" label={a.room === "vista" ? T.vista.exit : T.cafe.exit} onClick={() => bridge.current?.scene?.leaveRoom(a.room)} />;
    else if (a.kind === "spot") {
      if (a.id === "station-a" || a.id === "station-b") context = <CafeStation {...act} side={a.id === "station-a" ? "a" : "b"} touch={touch} />;
      else if (a.id === "deck") context = <Go touch={touch} icon="cards" label={T.cafe.deck} onClick={() => { audio.play("page"); setPanel("deck"); }} />;
      else if (a.id === "tree") context = <Garden {...act} touch={touch} />;
      else if (a.id === "decor") context = <Go touch={touch} icon="gift" label={T.home.decor} onClick={() => setPanel("decor")} />;
      else if (a.id === "fire") context = <Fire {...act} touch={touch} />;
      else if (a.id === "vase") context = <Go touch={touch} icon="flower" label={T.home.vase} onClick={() => say(T.home.vaseText(act.world.flowers.n))} />;
      else if (a.id === "films") context = <Go touch={touch} icon="film" label={T.cinema.films} onClick={() => setPanel("films")} />;
      else if (a.id === "popcorn") context = <Go touch={touch} icon="popcorn" label={T.cinema.popcorn} onClick={() => { emote("popcorn"); say(T.cinema.popcornSay); }} />;
      else if (a.id === "book") context = <Go touch={touch} icon="journal" label={T.library.book} onClick={() => { audio.play("page"); setPanel("book"); }} />;
    }
  }
  if (inVista && !context) {
    context = hud.star && hud.star !== wished ? (
      <div className="flex flex-col items-center gap-1"><p className="chip rise px-3 py-1 text-sm">{T.vista.star}</p><Go touch={touch} icon="star" label={T.vista.wish} onClick={() => { setWished(hud.star); say(T.vista.wished); emote("sparkle"); }} /></div>
    ) : canSitHere ? <Go touch={touch} icon="sit" label={T.vista.sit} onClick={sit} /> : hud.sitting ? <p className="chip rise px-3 py-1 text-sm">{hud.bothSitting ? T.vista.both : T.vista.alone}</p> : null;
  }
  // The castle library keeps its own labelled controls, on the hill side and inside.
  const libraryDoor = a?.kind === "enter" && a.room === "gallery";
  if (inLibrary || libraryDoor) {
    const frame = a?.kind === "spot" && FRAMES.includes(a.id) ? (a.id as FrameId) : null;
    context = (
        <Dock title={inLibrary ? T.library.title : T.library.controls} label={T.library.controls} icon="key" gold>
          {libraryDoor && !unlocked ? <p role="status">{T.library.locked}</p>
            : libraryDoor ? <Go touch={touch} icon="key" label={T.library.enter} onClick={() => void enter("gallery")} />
            : a?.kind === "exit" ? <Go touch={touch} icon="door" label={T.library.exit} onClick={() => bridge.current?.scene?.leaveRoom("gallery")} />
            : frame ? <><Go touch={touch} icon="heart" label={T.library.open(T.library.frames[frame])} onClick={() => { audio.play("page"); setPanel(frame); }} /><p className="text-xs text-[#ffeedd]/75">{T.library.own}</p></>
            : a?.kind === "spot" && a.id === "book" ? <Go touch={touch} icon="journal" label={T.library.book} onClick={() => { audio.play("page"); setPanel("book"); }} />
            : <p>{T.library.walk}</p>}
        </Dock>
    );
  }

  return (
    <div className={`fixed inset-0 overflow-hidden bg-[#14122a] ${inCinema ? "in-cinema" : ""}`} data-expanded={expanded || undefined}>
      <div ref={host} className="absolute inset-0" />
      {inCinema && engine && (
        <Cinema bridge={engine.bridge} net={engine.net} mate={mate} slot={slot} covered={!!panel || menu || !!prompt} expanded={expanded} onExpand={setExpanded}
          onFilms={() => setPanel("films")} say={say} ticker={ticker} />
      )}

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          {zoneInfo && !expanded && !(inCinema && showing) && <div key={zone!.n} className={`zone-banner panel px-3 py-1.5 ${inCinema ? "mt-10" : ""}`}><p className="pixel-font text-base leading-tight text-[#ffe0a0]">{zoneInfo.name}</p><p className="text-xs text-[#ffeedd]/85">{zoneInfo.blurb}</p></div>}
        </div>
        <div className="pointer-events-auto relative flex shrink-0 items-center gap-1">
          <div className="chip flex min-h-9 items-center gap-2 px-2.5 text-xs font-bold" role="status">
            <span className={`h-2 w-2 ${status === "reconnecting" ? "bg-[#ffd27a]" : partnerHere ? "bg-[#7ee0a0]" : "bg-[#8d88a8]"}`} />
            {status === "reconnecting" ? T.status.reconnecting : partnerHere ? T.status.here(mate) : T.status.waiting(mate)}
          </div>
          <button className="btn btn-icon" aria-label={T.menu.label} aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Icon name="menu" size={18} /></button>
          {menu && (
            <nav className="panel rise absolute right-0 top-13 w-60 py-1">
              <Item icon="journal" label={T.menu.journal} onClick={() => { setMenu(false); setPanel("journal"); }} />
              {role === "host" && !unlocked && <Item icon="gift" label={T.menu.surprise} onClick={() => { setMenu(false); setPanel("surprise"); }} />}
              <Item icon="chat" label={showLog ? T.menu.chatOff : T.menu.chatOn} onClick={() => { setMenu(false); setShowLog((v) => !v); }} />
              <Item icon="music" label={sound.music ? T.menu.musicOff : T.menu.musicOn} onClick={() => { audio.setMusic(!audio.music); setSound({ music: audio.music, sfx: audio.sfxOn }); }} />
              <Item icon={sound.sfx ? "mute" : "sound"} label={sound.sfx ? T.menu.sfxOff : T.menu.sfxOn} onClick={() => { audio.setSfx(!audio.sfxOn); setSound({ music: audio.music, sfx: audio.sfxOn }); }} />
              <Item icon="look" label={T.menu.look} onClick={() => { setMenu(false); onEditLook(); }} />
              <Item icon="door" label={T.menu.leave} onClick={onLogout} />
            </nav>
          )}
        </div>
      </div>

      {toast && !inCinema && <div role="status" className="panel rise pointer-events-none absolute left-1/2 top-[11.5rem] z-50 w-max max-w-[88vw] -translate-x-1/2 px-4 py-2 text-center text-sm font-bold">{toast}</div>}

      {/* consent prompt */}
      {prompt && (
        <div className={`absolute inset-x-0 z-40 grid place-items-center ${inCinema ? "bottom-3" : "top-[24%]"}`}>
          <div role="alertdialog" aria-label={T.ask[prompt.kind](mate, mateRole)} className="panel popin w-[min(90vw,20rem)] p-4 text-center">
            <div className="bob mx-auto w-fit"><Icon name={COUPLE.find(([k]) => k === prompt.kind)![1]} size={48} /></div>
            <p className="pixel-font mt-2 text-xl">{T.ask[prompt.kind](mate, mateRole)}</p>
            <p className="text-sm text-[#ffeedd]/75">{T.ask.sub(mate, mateRole)}</p>
            <div className="mt-3 flex"><button className="btn !min-h-12 flex-1" onClick={() => respond(false)}>{T.actions.no}</button><button className="btn btn-primary !min-h-12 flex-1" onClick={() => respond(true)}>{T.actions.yes}</button></div>
          </div>
        </div>
      )}

      {/* bottom: context, joystick, actions, chat */}
      <div className="hud-bottom pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-1.5 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className={inCinema ? "hud-context flex justify-center" : "flex justify-center sm:absolute sm:inset-x-0 sm:bottom-[4.1rem] lg:bottom-3"}>{context}</div>
        {inCinema && toast && <div role="status" className="hud-toast chip rise mx-auto max-w-[88vw] px-3 py-1 text-center text-sm font-bold">{toast}</div>}
        {lines.length > 0 && !expanded && (
          <div className="hud-log w-[min(78vw,21rem)] space-y-1" aria-live="polite">
            {lines.map((m) => <p key={m.id} className="chip w-fit max-w-full break-words px-2.5 py-1 text-sm"><b className={m.mine ? "text-[#ffb0cf]" : "text-[#ffe0a0]"}>{m.mine ? info.me.name : mate}</b> {m.text}</p>)}
          </div>
        )}
        {inCinema && <div ref={setSlot} className="cine-slot flex justify-center" />}
        <div className="hud-row flex items-end justify-between gap-2">
          <div className="hud-joystick pointer-events-auto">{touch && <Joystick onMove={(x, y) => bridge.current && (bridge.current.joystick = { x, y })} />}</div>
          <div className="pointer-events-auto relative z-10 flex flex-col items-end gap-1">
            {emotes && <div className="chip rise flex p-1">{EMOTES.map((k) => <button key={k} aria-label={T.emotes[k]} title={T.emotes[k]} className="grid h-11 w-11 place-items-center hover:bg-[#4a3d80]" onClick={() => emote(k)}><Icon name={k} size={24} /></button>)}</div>}
            {hud.linked ? <button className="btn btn-gold" onClick={() => bridge.current?.scene?.release()}><Icon name="release" />{T.actions.release}</button>
              : hud.near && <div className="chip rise flex p-0.5" role="group" aria-label={T.actions.together}>{COUPLE.map(([k, i]) => <button key={k} className="btn btn-primary btn-icon" aria-label={T.actions[k]} title={T.actions[k]} onClick={() => couple(k)}><Icon name={i} size={24} /></button>)}</div>}
            <div className="flex">
              <button className={`btn btn-icon ${emotes ? "btn-on" : ""}`} aria-label={T.emotes.laugh} aria-expanded={emotes} onClick={() => setEmotes((v) => !v)}><Icon name="smile" size={24} /></button>
              <button className={`btn !min-h-11 ${hud.sitting ? "btn-on" : ""}`} onClick={sit}><Icon name={hud.sitting ? "stand" : "sit"} size={22} />{hud.sitting ? T.actions.stand : T.actions.sit}</button>
            </div>
          </div>
        </div>
        {ideas && <div className="hud-ideas pointer-events-auto flex max-w-md flex-wrap">{T.chat.quick[role].map((q) => <button key={q} type="button" className="btn btn-sm" onClick={() => { setText(q); setIdeas(false); chatInput.current?.focus(); }}>{q}</button>)}</div>}
        <form onSubmit={send} className="hud-chat pointer-events-auto flex w-full max-w-[22rem] items-center">
          <button type="button" className={`btn btn-icon ${ideas ? "btn-on" : ""}`} aria-label={T.chat.ideas} aria-expanded={ideas} onClick={() => setIdeas((v) => !v)}><Icon name="idea" size={20} /></button>
          <input ref={chatInput} className="input min-w-0 !py-2.5" placeholder={touch ? T.chat.phTouch : T.chat.ph} value={text} maxLength={240} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-icon" aria-label={T.chat.send}><Icon name="send" size={20} /></button>
        </form>
      </div>

      <Midnight role={role} names={names} zone={zoneId} bridge={bridge} source={midnight} quiet={inCinema && showing} onSoon={inCinema ? say : undefined} />
      {panel === "journal" && <Journal onClose={() => setPanel(null)} />}
      {panel === "surprise" && <Surprise mate={mate} onClose={() => setPanel(null)} />}
      {panel === "deck" && <Deck {...act} onClose={() => setPanel(null)} />}
      {panel === "decor" && <Decor {...act} onClose={() => setPanel(null)} />}
      {panel === "book" && <Book world={world} onClose={() => setPanel(null)} />}
      {panel === "films" && engine && <FilmPicker bridge={engine.bridge} net={engine.net} names={names} say={say} onClose={() => setPanel(null)} />}
      {panel && FRAMES.includes(panel) && <FrameCard id={panel as FrameId} onClose={() => setPanel(null)} />}
    </div>
  );
}
