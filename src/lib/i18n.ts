/**
 * Every player-facing sentence lives here. Written in natural Tunisian Arabizi
 * (Latin letters + 3 / 7 / 9 numerals), not formal Arabic and not word-for-word English.
 *
 * Rules:
 * - System/error messages stay short and neutral.
 * - Character names, the game name and anything players write are never translated.
 * - Placeholders in {braces} are filled by `fill()`.
 */

export const GAME_NAME = "Somewhere With You";

export const T = {
  gate: {
    tagline: "dounya khassa b zouz 🌙",
    subtitle: "Ken b3id 3al b3adh, 3andna blasa nlqaw fiha.",
    label: "Invitation mte3ek",
    placeholder: "••••-••••-••••",
    submit: "Ysel el beb",
    busy: "Nfatlou el beb…",
    badCode: "Invitation mouch s7i7a. Jarreb marra o5ra.",
    rateLimited: "Barcha mouhawlet. Stenna chwaya w jarreb.",
    network: "Mch 9ader nwsal lel jezira. Chouf el internet.",
    footer: "Zouz bes 3andhom mafta7 lel jezira hedhi.",
  },
  intro: {
    lines: [
      "Ba3id 3al 7ess ta3 el dounya,",
      "w ba3d jesser mta3 fanous,",
      "fama jezira ta3mel ghir lel zouz.",
      "W b3adhna mestenyin fik.",
    ],
    welcome: "Ahla {name} 🌙",
    cross: "Ndekhlou lel jesser",
    skip: "Fout",
  },
  creator: {
    title: "Kifech tbanlou fel jezira?",
    subtitle: "Hakka yechouf fik b3adhk. Tnajem tbeddel ki t7eb.",
    name: "Esmek",
    namePh: "Esmek hna",
    hair: "Cha3r",
    hairStyles: { short: "9asir", long: "twil", bun: "chignon" } as Record<string, string>,
    hairColour: "Lwen cha3er",
    skin: "Lwen jeld",
    outfit: "Lebes",
    cancel: "Lghi",
    save: "Heka ene 💗",
    saving: "Nsajlou…",
    nameError: "Ktob esmek qbal.",
    dirLabel: "Chouf lel",
  },
  zones: {
    arrival: { name: "Jesr el wsol", blurb: "Hna tebda kol 7keya." },
    plaza: { name: "Sahet el jezira", blurb: "Kol triq tewwi lel sahet." },
    cafe: { name: "Café Nos Lil", blurb: "Zouz kraysi, zouz finjen, w asila barcha." },
    cinema: { name: "Cinéma Khass", blurb: "Nedhhbou lel film fi nafs el wa9t." },
    garden: { name: "Jnina Sirriya", blurb: "Chay mkhabba bin el ward." },
    home: { name: "Dar mte3na", blurb: "Blasa 7keya mte3na men qbal." },
    gallery: { name: "Maktabet el Kasr", blurb: "Tlet dhekrayet, mestanyin nemlaouhom." },
    hill: { name: "Tell Nos Lil", blurb: "Fi 3am jdid tbeddel s-sma." },
    wild: { name: "Barra", blurb: "" },
  } as Record<string, { name: string; blurb: string }>,
  hud: {
    reconnecting: "Nhabsou nsel…",
    here: "{name} hna",
    waiting: "Mestenyin {name}",
    menu: "Menu",
    journal: "📖 Journal mte3na",
    look: "👗 Beddel lbes",
    chatHistory: "💬 Historique",
    sound: "🔊 Sawt",
    soundOff: "🔇 Sawt",
    leave: "🚪 Nemchiw tawa",
    toastStandUp: "Owgef 9bal ma t3awed.",
    toastWaitingFor: "Stenna {name}…",
    toastDeclined: "{name} y7eb yestenna chwaya 💛",
    toastSendFail: "Ma tab3ethech. Jarreb marra o5ra.",
    toastNotNow: "Mouch tawa.",
    chatPlaceholderTouch: "Ktebli haja…",
    chatPlaceholderDesktop: "Ktebli w ta3mel Enter…",
    chatSend: "Ab3ath",
    emotes: { wave: "Lwiwi", heart: "Mo7abba", laugh: "Dahk", flower: "Ward", sparkle: "Lm3a" } as Record<string, string>,
    hug: "Hdhen",
    hugTitle: "Hdhen (lezem tkoun 9rib menou)",
    hands: "Idin",
    handsTitle: "Ta3ti idik (lezem tkoun 9rib)",
    sit: "Otgod",
    sitTitle: "Otgod wella oqom",
    joystick: "Joystick lel mouvement",
    menuAria: "Menu",
    chatHistoryTitle: "Historique",
  },
  consent: {
    hug: "{name} y7eb y3tik hdhen 🤗",
    hands: "{name} y7eb yemsek idik 🤝",
    no: "Mouch tawa",
    yes: "Iyeh 💗",
  },
  coop: {
    gardenTitle: "Jnina mte3na",
    stageLabel: "Marhla {n}/5",
    stages: [
      "Ard fargha · lezem bzra",
      "Bzra mzrou3a",
      "Nbet sghir",
      "Chajra sghira",
      "Chajra tzhar",
      "Chajra mzaghrda bel ward 🌸",
    ],
    plant: "Zra3 el bzra",
    planted: "Zra3tha. Wa9tech tsa9ihha m3a {name}.",
    water: "Sqi m3a {name}",
    waterWait: "Stenna {name} yesqi m3ak…",
    waterDone: "Jnina tekber m3a b3adhkom 🌱",
    bloom: "Chajrtkom wlet warda 🌸 Mabrouk 3lakom.",
    mineWaiting: "Sqit. Stenna {name}…",
    needBoth: "Lezmkom tkounou 3al 7ses m3a b3adhkom fi nafs el wa9t.",
    cafeTitle: "Café Nos Lil",
    coffeeHost: "Ta7en el 9ahwa 🫘",
    coffeeGuest: "Sob el 7lib 🥛",
    coffeeCount: "9ahwa m3a b3adhkom ×{n}",
    coffeeDone: "Kahwtkom wjhet ☕",
    coffeeWait: "Stenna {name} bech yzid…",
    questionBtn: "❓ Su2al lyoum",
    questionTitle: "Su2al lyoum",
    yourAnswer: "Jaweb mte3ek",
    answerPh: "Ktob chnowa t7ebb tgoul…",
    saveAnswer: "Sajjel jawabi",
    saved: "Sajjalt jawabek.",
    partnerAnswer: "Jaweb {name}",
    partnerHidden: "Jaweb {name} yetbayen ki tekteb jawabek.",
    nextQuestion: "Su2al jdid",
    close: "Sakker",
    answerTooLong: "El jaweb twil barcha (200 7arf max).",
    error: "Ma tnajemch ta3mel ha5tha tawa.",
  },
  journal: {
    title: "📖 Journal mte3na",
    titlePh: "Smeya lel dhekra",
    bodyPh: "Chnowa t7eb tfakkar?",
    save: "Sajjel fel journal",
    empty: "Dhekra lowla stenna tt9ayed.",
    error: "Ekteb smiya w dhekra qbal.",
    close: "Sakker",
  },
  midnight: {
    rehearsalLabel: "TEST LOCAL · 60s",
    liveLabel: "TELL NOS LIL · TUNIS",
    startRehearsal: "Bda el test",
    waitHost: "Stenna el Host ybda.",
    meet: "Ltaqaw 3al jesser.",
    hostLit: "Host ◆ wajed",
    hostWait: "Host ◇ mestenni",
    guestLit: "Guest ◆ wajed",
    guestWait: "Guest ◇ mestenni",
    lightMine: "Nawwar nessi",
    countdownWait: "Stenna confirmation mel server…",
    hint: {
      hill: "Wa9fou m3a b3adhkom w chouf es-sma.",
      arrival: "Waled chemaatek 3al jesser, w emchi lel fanous ldhahbi lel tell.",
      other: "Emchi wara el fanous ldhahbi lel tell Nos Lil.",
    },
    happy: "Bonne année! ✨",
    replayFinale: "3awed el far7a",
    finaleTitle: "Tell Nos Lil",
    quiet: "Lahdha sokoun…",
    dateLine: "1 JANVIER 2027 · TUNIS",
    newYear: "3am jdid m3a b3adhna!",
    newYearLine: "3am jdid yebda, w7na m3a b3adhna.",
    privatePlaceholder: "Message khass · mestenyin el approval",
    keepsake: "✦ Mafta7 dhekra lel Maktaba ✦",
    replay: "3awed",
    backToIsland: "Erja3 lel jezira",
    returnIsland: "Erja3 lel jezira",
    lockedError: "Ma7ballach. Stenna el wa9t.",
    alertLabel: "Midnight finale",
    dialogLabel: "Midnight finale",
    countdownLabel: "Countdown m3a b3adhkom",
    lanternStatus: "Fanous",
  },
  gallery: {
    hudTitle: "Maktabet el Kasr",
    hudRoom: "Maktabet el dhekrayet",
    hudOutside: "Maktabet el Kasr · 9odem el tell",
    locked: "Mouglaq 7ta nes lil. Mafta7 dhekra stenna.",
    enter: "Dkhol lel Maktaba",
    exit: "Erja3 lel tell",
    exitBtn: "Erja3 lel tell Nos Lil",
    walkFrame: "Emchi lel frame walla lel bab mta3 lta7t.",
    walkDoor: "Emchi lel bab mta3 el kasr, chmel tell.",
    privateNote: "Ssouar wel 3anwen tbanou lik bes. Khrej men el bab lta7t.",
    close: "Sakker el frame",
    waitApproval: "Sourat w 3anwan mestenyin el approval.",
    locked2: "El bab mouglaq ba3d.",
    reconnect: "Erja3 lel connection bech tfatah el bab.",
    frames: {
      library: { title: "Maktabetna", detail: "Frame khawya lel dhekra ta3 el kotob." },
      pizza: { title: "Recette el pizza mte3na", detail: "Frame lel wasfa ely tnajmou tetbakhouha m3a b3adhkom." },
      months: { title: "5 chhour, 5 snin", detail: "Nokta 9dima 3la kif kif 5 chhour 7assou twil. Machi counter 7ay." },
    } as Record<string, { title: string; detail: string }>,
  },
  errors: {
    network: "Ma wslech 3al server. Jarreb marra o5ra.",
    unauthorized: "Lazem tkoun dakhel bech tkamel.",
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
