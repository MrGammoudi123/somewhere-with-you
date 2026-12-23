"use client";
import { useState } from "react";
import GameView, { type Info } from "@/components/GameView";
import { createReviewRequest } from "@/lib/review-request";
import { GALLERY_DOOR } from "@/game/gallery";
const info: Info = {
  me: { id: 1, role: "host", name: "Demo Host", onboarded: true, appearance: { skin: "#e5bd98", hair: "#493324", hairStyle: "short", outfit: "#799bd4" } },
  partner: { name: "Demo Guest", role: "guest", appearance: { skin: "#e5bd98", hair: "#493324", hairStyle: "long", outfit: "#d988ad" } },
  position: { ...GALLERY_DOOR, dir: "up" },
};
export default function RehearsalPreview() {
  const [request] = useState(() => createReviewRequest(info.partner!));
  const restart = () => window.location.reload();
  return <><GameView info={info} request={request} visualPreview onLogout={restart} onEditLook={restart} />
    <div className="pointer-events-none fixed bottom-[4.5rem] left-1/2 z-10 -translate-x-1/2 text-center text-[10px] text-white/85 sm:bottom-2">Demo only · no accounts or saved data · refresh to restart</div></>;
}
