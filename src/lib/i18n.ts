/**
 * English for system UI, controls, labels and status/error messages.
 * Tunisian Arabizi for narrative, world descriptions, shared questions and memories.
 *
 * Rules:
 * - System/error messages stay in clear English.
 * - Character names, the game name and anything players write are never translated.
 * - Placeholders in {braces} are filled by `fill()`.
 */

export const GAME_NAME = "Somewhere With You";

export const T = {
  gate: {
    tagline: "dounya khassa b zouz 🌙",
    subtitle: "Ken b3id 3al b3adh, 3andna blasa nlqaw fiha.",
    label: "Your invitation",
    placeholder: "••••-••••-••••",
    submit: "Open the gate",
    busy: "Opening the gate…",
    badCode: "Invalid invitation. Try again.",
    rateLimited: "Too many attempts. Wait a moment and try again.",
    network: "Could not connect. Check your connection.",
    footer: "This is a private island for two players.",
  },
  intro: {
    lines: [
      "Ba3id 3al 7ess ta3 el dounya,",
      "w ba3d jesser mta3 fanous,",
      "fama jezira ta3mel ghir lel zouz.",
      "W b3adhna mestenyin fik.",
    ],
    welcome: "Ahla {name} 🌙",
    cross: "Enter the island",
    skip: "Skip",
  },
  creator: {
    title: "Customize your character",
    subtitle: "Your partner sees you this way. You can change your look later.",
    name: "Your name",
    namePh: "Enter your name",
    hair: "Hair",
    hairStyles: { short: "Short", long: "Long", bun: "Bun" } as Record<string, string>,
    hairColour: "Hair colour",
    skin: "Skin tone",
    outfit: "Outfit",
    cancel: "Cancel",
    save: "Save my look",
    saving: "Saving…",
    nameError: "Enter your name first.",
    dirLabel: "Facing",
  },
  zones: {
    arrival: { name: "Arrival Bridge", blurb: "Hna tebda kol 7keya." },
    plaza: { name: "Central Plaza", blurb: "Kol triq tewwi lel sahet." },
    cafe: { name: "Midnight Café", blurb: "Zouz kraysi, zouz finjen, w asila barcha." },
    cinema: { name: "Private Cinema", blurb: "Nedhhbou lel film fi nafs el wa9t." },
    garden: { name: "Secret Garden", blurb: "Chay mkhabba bin el ward." },
    home: { name: "Our Home", blurb: "Blasa 7keya mte3na men qbal." },
    gallery: { name: "Castle Library", blurb: "Tlet dhekrayet, mestanyin nemlaouhom." },
    hill: { name: "Midnight Hill", blurb: "Fi 3am jdid tbeddel s-sma." },
    wild: { name: "Outside", blurb: "" },
  } as Record<string, { name: string; blurb: string }>,
  hud: {
    reconnecting: "Reconnecting…",
    here: "{name} is here",
    waiting: "Waiting for {name}",
    menu: "Menu",
    journal: "📖 Shared journal",
    look: "👗 Change my look",
    chatHistory: "💬 Chat history",
    sound: "🔊 Sound: On",
    soundOff: "🔇 Sound: Off",
    leave: "🚪 Leave for now",
    toastStandUp: "Stand up first.",
    toastWaitingFor: "Waiting for {name}…",
    toastDeclined: "{name} declined for now.",
    toastSendFail: "Message was not sent. Try again.",
    toastNotNow: "Not now.",
    chatPlaceholderTouch: "Type a message…",
    chatPlaceholderDesktop: "Type a message and press Enter…",
    chatSend: "Send",
    emotes: { wave: "Wave", heart: "Heart", laugh: "Laugh", flower: "Flower", sparkle: "Sparkle" } as Record<string, string>,
    hug: "Hug",
    hugTitle: "Hug (stand close to your partner)",
    hands: "Hold hands",
    handsTitle: "Hold hands (stand close to your partner)",
    sit: "Sit",
    sitTitle: "Sit or stand up",
    joystick: "Movement joystick",
    menuAria: "Menu",
    chatHistoryTitle: "Chat history",
  },
  consent: {
    hug: "{name} wants to hug you 🤗",
    hands: "{name} wants to hold your hand 🤝",
    no: "Not now",
    yes: "Accept 💗",
  },
  coop: {
    gardenTitle: "Our garden",
    stageLabel: "Stage {n}/5",
    stages: [
      "Empty soil · seed needed",
      "Seed planted",
      "Sprout",
      "Young tree",
      "Flowering tree",
      "Full bloom 🌸",
    ],
    plant: "Plant the seed",
    planted: "Seed planted. Water it with {name}.",
    water: "Water with {name}",
    waterWait: "Waiting for {name} to water with you…",
    waterDone: "Jnina tekber m3a b3adhkom 🌱",
    bloom: "Chajrtkom wlet warda 🌸 Mabrouk 3lakom.",
    mineWaiting: "Watered. Waiting for {name}…",
    needBoth: "You need to be in the activity area.",
    cafeTitle: "Midnight Café",
    coffeeHost: "Grind the coffee 🫘",
    coffeeGuest: "Pour the milk 🥛",
    coffeeCount: "Coffee together ×{n}",
    coffeeDone: "Kahwtkom wjhet ☕",
    coffeeWait: "Waiting for {name}…",
    questionBtn: "❓ Question of the day",
    questionTitle: "Question of the day",
    yourAnswer: "Your answer",
    answerPh: "Type your answer…",
    saveAnswer: "Save answer",
    saved: "Answer saved",
    partnerAnswer: "{name}’s answer",
    partnerHidden: "Your partner’s answer appears after both of you answer.",
    nextQuestion: "Next question",
    close: "Close",
    answerTooLong: "Your answer is too long (200 characters max).",
    error: "This action is not available right now.",
  },
  journal: {
    title: "📖 Shared journal",
    titlePh: "A title for this memory",
    bodyPh: "What do you want to remember?",
    save: "Save to our journal",
    empty: "No memories saved yet.",
    error: "Enter a title and a memory first.",
    close: "Close",
  },
  midnight: {
    rehearsalLabel: "LOCAL REHEARSAL · 60s",
    liveLabel: "MIDNIGHT HILL · TUNIS",
    startRehearsal: "Start rehearsal",
    waitHost: "Waiting for the host to start.",
    meet: "Ltaqaw 3al jesser.",
    hostLit: "Host ◆ ready",
    hostWait: "Host ◇ waiting",
    guestLit: "Guest ◆ ready",
    guestWait: "Guest ◇ waiting",
    lightMine: "Light my half",
    countdownWait: "Waiting for server confirmation…",
    hint: {
      hill: "Wa9fou m3a b3adhkom w chouf es-sma.",
      arrival: "Waled chemaatek 3al jesser, w emchi lel fanous ldhahbi lel tell.",
      other: "Emchi wara el fanous ldhahbi lel tell Nos Lil.",
    },
    happy: "3amkom mabrouk! ✨",
    replayFinale: "Replay finale",
    finaleTitle: "Midnight Hill",
    quiet: "Lahdha sokoun…",
    dateLine: "1 JANUARY 2027 · TUNIS",
    newYear: "3am jdid m3a b3adhna!",
    newYearLine: "3am jdid yebda, w7na m3a b3adhna.",
    privatePlaceholder: "Private message · pending approval",
    keepsake: "✦ Mafta7 dhekra lel Maktaba ✦",
    replay: "Replay",
    backToIsland: "Return to island",
    returnIsland: "Return to island",
    lockedError: "Not unlocked yet. Wait for midnight.",
    alertLabel: "Midnight finale",
    dialogLabel: "Midnight finale",
    countdownLabel: "Shared countdown",
    lanternStatus: "Lantern status",
  },
  gallery: {
    hudTitle: "Castle Library",
    hudRoom: "Memory Gallery",
    hudOutside: "Castle Library · Midnight Hill",
    locked: "Locked until midnight.",
    enter: "Enter Castle Library",
    exit: "Exit to hill",
    exitBtn: "Exit to Midnight Hill",
    walkFrame: "Walk to a frame or the exit.",
    walkDoor: "Walk to the castle door near the hill.",
    privateNote: "Memory cards open privately. Exit through the bottom door.",
    close: "Close frame",
    waitApproval: "Photos and captions pending approval.",
    locked2: "The door is still locked.",
    reconnect: "Reconnect to unlock the door.",
    frames: {
      library: { title: "Maktabetna", detail: "Frame khawya lel dhekra ta3 el kotob." },
      pizza: { title: "Recette el pizza mte3na", detail: "Frame lel wasfa ely tnajmou tetbakhouha m3a b3adhkom." },
      months: { title: "5 chhour, 5 snin", detail: "Nokta 9dima 3la kif kif 5 chhour 7assou twil. Machi counter 7ay." },
    } as Record<string, { title: string; detail: string }>,
  },
  errors: {
    network: "Could not reach the server. Try again.",
    unauthorized: "Sign in to continue.",
  },
  // Game-scene specific text (kept short; canvas text uses these too).
  scene: {
    emoteFallback: "✨",
  },
} as const;

/** Replace {placeholders} in a template with values. */
export function fill(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in values ? String(values[k]) : `{${k}}`));
}

/** Every key whose value is a string, flattened (used by tests to prove nothing is empty). */
export function flattenStrings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (Array.isArray(node)) return node.flatMap((v, i) => flattenStrings(v, `${path}[${i}]`));
  if (node && typeof node === "object")
    return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => flattenStrings(v, path ? `${path}.${k}` : k));
  return [];
}
