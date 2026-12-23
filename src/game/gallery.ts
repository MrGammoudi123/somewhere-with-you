import { T } from "@/lib/i18n";

// Shared geometry: the gallery is a separate, disjoint coordinate region, not an extension of the island.
export const GALLERY = { x: 1024, y: 0, w: 272, h: 208 } as const;
export const GALLERY_DOOR = { x: 568, y: 120 } as const;
export const GALLERY_EXIT = { x: GALLERY.x + 136, y: 184 } as const;
export const GALLERY_FRAMES = [
  { id: "library", title: T.gallery.frames.library.title, x: GALLERY.x + 52, y: 76 },
  { id: "pizza", title: T.gallery.frames.pizza.title, x: GALLERY.x + 136, y: 76 },
  { id: "months", title: T.gallery.frames.months.title, x: GALLERY.x + 220, y: 76 },
] as const;
export type FrameId = typeof GALLERY_FRAMES[number]["id"];
export type GalleryAction = "enter" | "exit" | FrameId;
type Point = { x: number; y: number };
export function inGallery(p: Point) {
  return p.x >= GALLERY.x && p.x < GALLERY.x + GALLERY.w && p.y >= GALLERY.y && p.y < GALLERY.y + GALLERY.h;
}
export function gallerySpawn(role: "host" | "guest") {
  return { x: GALLERY_EXIT.x + (role === "host" ? -12 : 12), y: GALLERY_EXIT.y, dir: "up" as const };
}
const near = (a: Point, b: Point, distance: number) => Math.hypot(a.x - b.x, a.y - b.y) <= distance;
export function galleryActionAt(p: Point): GalleryAction | null {
  if (!inGallery(p)) return near(p, GALLERY_DOOR, 28) ? "enter" : null;
  if (near(p, GALLERY_EXIT, 28)) return "exit";
  return GALLERY_FRAMES.find(f => near(p, f, 30))?.id ?? null;
}
export function galleryCollides(p: Point) {
  const x = p.x - GALLERY.x, y = p.y - GALLERY.y;
  // Feet bounds plus the chess table and side bookshelves.
  const overlaps = (l: number, t: number, r: number, b: number) =>
    x + 4 > l && x - 4 < r && y + .5 > t && y - 4 < b;
  return x < 17 || x > 255 || y < 59 || y > 193 ||
    overlaps(105, 108, 167, 141) || overlaps(12, 57, 29, 143) || overlaps(243, 57, 260, 143);
}
