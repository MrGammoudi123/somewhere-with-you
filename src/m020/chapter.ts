/**
 * Set to true by scripts/apply-m020.mjs only when the authorized, restored chapter is present.
 * The chapter's own companion then owns the autonomous child, so the public layer never draws a second one.
 */
export const CHAPTER_PRESENT: boolean = false;
