"use client";
import { gameRequest } from "@/lib/game-request";
import { useEffect, useRef, useState } from "react";
import Modal from "@/components/Modal";
import { getJson, newId } from "./link";
import { PHOTO_CHARS, PHOTO_WIDTH, PHOTO_HEIGHT } from "./photo-rules";
import { UI } from "./words";
import css from "./m012.module.css";

/** Redraws the game picture, with its caption underneath, at no more than the given size. */
export function compose(img: HTMLImageElement, caption: string, maxW: number, maxH: number): HTMLCanvasElement {
  const band = caption ? Math.max(22, Math.round(img.width * 0.055)) : 0;
  const scale = Math.min(1, maxW / img.width, maxH / (img.height + band));
  const c = document.createElement("canvas");
  c.width = Math.floor(img.width * scale); c.height = Math.floor((img.height + band) * scale);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = scale < 1;
  g.fillStyle = "#fff4dc"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, Math.round(img.height * scale));
  if (caption) {
    g.fillStyle = "#3a2a55"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `${Math.round(band * scale * 0.58)}px "Nunito Variable", system-ui, sans-serif`;
    g.fillText(caption, c.width / 2, c.height - (band * scale) / 2, c.width - 12);
  }
  return c;
}
/** Smaller and smaller until it fits the album's limit. */
export function forAlbum(img: HTMLImageElement): string | null {
  for (const [w, q] of [[PHOTO_WIDTH, 0.82], [PHOTO_WIDTH, 0.65], [520, 0.62], [420, 0.55], [320, 0.5]]) {
    const url = compose(img, "", w, PHOTO_HEIGHT).toDataURL("image/jpeg", q);
    if (url.length <= PHOTO_CHARS) return url;
  }
  return null;
}

export default function Preview({ image, onClose, say }: { image: HTMLImageElement; onClose: () => void; say: (t: string) => void }) {
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const id = useRef("");
  const view = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = compose(image, caption, 1600, 1600);
    c.className = css.photo;
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", caption || UI.camera);
    view.current?.replaceChildren(c);
  }, [image, caption]);
  const download = () => {
    compose(image, caption, 4096, 4096).toBlob((blob) => {
      if (!blob) return say(UI.notCaptured);
      const a = document.createElement("a"), url = URL.createObjectURL(blob);
      a.href = url; a.download = `our-island-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
  };
  const save = async () => {
    const small = forAlbum(image);
    if (!small) return say(UI.notCaptured);
    setBusy(true);
    id.current ||= newId(); // a retry keeps the id, so it cannot save twice
    const r = await gameRequest("/api/world/m012/photos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: id.current, image: small, caption }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setSaved(true); say(UI.saved); return; }
    say(r?.status === 409 ? UI.albumFull : UI.offline);
    void getJson("/api/world/m012/photos");
  };
  return (
    <Modal title={UI.camera} icon="star" onClose={onClose} wide>
      <div ref={view} />
      <input className={css.input} maxLength={60} value={caption} placeholder={UI.caption} aria-label={UI.caption} onChange={(e) => setCaption(e.target.value)} />
      <div className={css.row}>
        <button className="btn btn-gold !min-h-11" onClick={download}>{UI.download}</button>
        <button className="btn btn-primary !min-h-11" disabled={busy || saved} onClick={() => void save()}>{saved ? UI.saved : UI.save}</button>
      </div>
    </Modal>
  );
}
