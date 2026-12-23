"use client";
import { useEffect, useState } from "react";
import type { CoopSnapshot } from "@/lib/coop-server";
import { QUESTIONS } from "@/game/questions";
import { ANSWER_MAX, type Role } from "@/game/coop";
import { T, fill } from "@/lib/i18n";

export type CoopAction = "plant" | "water" | "coffee";

/** Garden and café cards. They appear only in their zone and never send chat on a player's behalf. */
export function CoopPanel({
  zone,
  coop,
  role,
  partnerName,
  busy,
  onAct,
  onOpenQuestion,
}: {
  zone: string;
  coop: CoopSnapshot | null;
  role: Role;
  partnerName: string;
  busy: boolean;
  onAct: (a: CoopAction) => void;
  onOpenQuestion: () => void;
}) {
  if (!coop) return null;

  if (zone === "garden") {
    const { stage, mine, partner } = coop.garden;
    const label = T.coop.stages[Math.min(stage, T.coop.stages.length - 1)];
    const who = { name: partnerName };
    return (
      <section aria-label={T.coop.gardenTitle} className="glass coop-card w-[min(64vw,15rem)] rounded-2xl p-3 text-left text-xs">
        <p className="font-extrabold text-emerald-200">🌱 {T.coop.gardenTitle}</p>
        <p className="mt-0.5 text-white/85">{label}</p>
        <div aria-label={fill(T.coop.stageLabel, { n: stage })} className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= stage ? "bg-emerald-300" : "bg-white/15"}`} />
          ))}
        </div>
        {stage === 0 && (
          <button className="btn btn-primary mt-2 w-full !py-1.5 text-xs" disabled={busy} onClick={() => onAct("plant")}>
            {T.coop.plant}
          </button>
        )}
        {stage >= 1 && stage < 5 && (
          <button className="btn mt-2 w-full !py-1.5 text-xs" disabled={busy} onClick={() => onAct("water")}>
            {T.coop.water.replace("{name}", partnerName || "")}
          </button>
        )}
        <p role="status" className="mt-1.5 min-h-4 text-[11px] text-emerald-100/85">
          {stage === 5 ? T.coop.bloom : mine && !partner ? fill(T.coop.mineWaiting, who) : partner && !mine ? fill(T.coop.waterWait, who) : stage === 0 ? fill(T.coop.planted, who) : ""}
        </p>
      </section>
    );
  }

  if (zone === "cafe") {
    const { count, mine, partner } = coop.coffee;
    const roleLabel = role === "host" ? T.coop.coffeeHost : T.coop.coffeeGuest;
    return (
      <section aria-label={T.coop.cafeTitle} className="glass coop-card w-[min(64vw,15rem)] rounded-2xl p-3 text-left text-xs">
        <p className="font-extrabold text-amber-200">☕ {T.coop.cafeTitle}</p>
        <p className="mt-0.5 text-white/80">{fill(T.coop.coffeeCount, { n: count })}</p>
        <button className="btn mt-2 w-full !py-1.5 text-xs" disabled={busy} onClick={() => onAct("coffee")}>
          {roleLabel}
        </button>
        <p role="status" className="mt-1.5 min-h-4 text-[11px] text-amber-100/85">
          {mine && !partner ? fill(T.coop.coffeeWait, { name: partnerName }) : partner && !mine ? fill(T.coop.coffeeWait, { name: partnerName }) : ""}
        </p>
        <button className="btn mt-2 w-full !py-1.5 text-xs" onClick={onOpenQuestion}>
          {T.coop.questionBtn}
        </button>
      </section>
    );
  }
  return null;
}

/** Shared question of the night. Each player answers; the other answer is revealed once you have answered. */
export function QuestionSheet({
  coop,
  partnerName,
  onSave,
  onNext,
  onClose,
}: {
  coop: CoopSnapshot;
  partnerName: string;
  onSave: (text: string) => Promise<string | null>;
  onNext: () => void;
  onClose: () => void;
}) {
  const q = coop.question;
  const [draft, setDraft] = useState(q.mine ?? "");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setDraft(q.mine ?? "");
    // Only reset when the question itself changes (not on each sync tick).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.index]);
  const over = draft.trim().length > ANSWER_MAX;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || over) return setErr(over ? T.coop.answerTooLong : T.journal.error);
    const error = await onSave(draft.trim());
    if (error) return setErr(error);
    setErr("");
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/50 p-3" onClick={onClose}>
      <section role="dialog" aria-label={T.coop.questionTitle} className="glass flex max-h-[88vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">❓ {T.coop.questionTitle}</h2>
          <span className="text-xs text-white/50">{q.index + 1}/{QUESTIONS.length}</span>
        </div>
        <p className="rounded-2xl bg-white/10 p-3 text-base font-semibold leading-snug">{q.text}</p>
        <form onSubmit={save} className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-pink-100/80" htmlFor="coop-answer">
            {T.coop.yourAnswer}
          </label>
          <textarea id="coop-answer" className="input min-h-20 text-sm" value={draft} maxLength={ANSWER_MAX + 40} placeholder={T.coop.answerPh} onChange={(e) => setDraft(e.target.value)} />
          {err && <p role="alert" className="text-sm text-rose-200">{err}</p>}
          <button className="btn btn-primary w-full" disabled={!draft.trim()}>
            {saved ? "✓ " + T.coop.saved : T.coop.saveAnswer}
          </button>
        </form>
        <div className="rounded-2xl bg-white/8 p-3 text-sm" style={{ background: "rgba(255,255,255,0.07)" }}>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-200">{fill(T.coop.partnerAnswer, { name: partnerName })}</p>
          <p className="mt-1 whitespace-pre-wrap text-pink-50/90">{q.revealed && q.partner ? q.partner : T.coop.partnerHidden.replace("{name}", partnerName)}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn flex-1" onClick={onNext}>{T.coop.nextQuestion}</button>
          <button className="btn btn-primary flex-1" onClick={onClose}>{T.coop.close}</button>
        </div>
      </section>
    </div>
  );
}
