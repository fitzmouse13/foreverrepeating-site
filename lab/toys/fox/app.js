/* ==========================================================================
   Milo Sandbox v2.2 — Zero-Dependency 16-Bit Cozy Toy (foreverrepeating.com/lab/toys/fox/)
   Logical canvas: 240x160 | Character sprite cell: 48x48 (ground baseline y=44)
   Features:
     - Shared 16-Color Master Palette (PALETTE) for greybox & PNG sprite parity
     - Back-to-front DRIVE_TO coupe/Milo renderer with crisp unobstructed eyes
     - Parameterized LOCATIONS ("home", "park", "cafe", "xmas") + seasonal toggle pattern
     - Per-location finite capsule machines & Save Schema v2 (v1 -> v2 migration)
     - Auto-swap SPRITE_ASSETS hooks (48x48 strips, static items, 64x36 car prop)
   ========================================================================== */
(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. Shared 16-Color Master Palette
  // --------------------------------------------------------------------------
  const PALETTE = {
    ink: "#2C1B18",          // 0: Ink / Outline (no pure black)
    creamHi: "#FFF6E6",      // 1: Cream Highlight
    creamSh: "#E8D4B8",      // 2: Cream Shadow
    furBase: "#E06D38",      // 3: Milo Fur Base
    furHi: "#F39356",        // 4: Milo Fur Highlight
    furSh: "#B54B22",        // 5: Milo Fur Shadow
    pawDark: "#5A3628",      // 6: Paw / Ear Dark & Home wood
    coral: "#F09080",        // 7: Blush / Coral
    tealBase: "#2F7F82",     // 8: Teal Base
    tealHi: "#57B1B4",       // 9: Teal Highlight
    parkSky: "#9CD6E8",      // 10: Park Sky
    grassBase: "#6AB04C",    // 11: Grass Base
    grassSh: "#468232",      // 12: Grass Shadow
    sunYellow: "#F2C94C",    // 13: Sun Yellow
    wizardPurple: "#6B4CA5", // 14: Wizard Purple
    carRed: "#D64541",       // 15: Car Red
  };

  // --------------------------------------------------------------------------
  // 2. Locations (with Reusable Seasonal Pattern), Catalog, Assets & Tasks
  // --------------------------------------------------------------------------
  const STORAGE_KEY = "fox_sandbox_save_v1";
  const SAVE_VERSION = 2;
  const DEFAULT_LOCATION = "home";
  const CODE_PREFIX = "FOX1:";
  const DRIVE_DURATION = 3.2; // ~3.2s total: ease-in -> ~2s cruise -> ease-out

  const SLOTS = ["top", "neck", "eyes", "hat"];
  const LAYER_ORDER = [
    "shadow",
    "tail",
    "body_back",
    "fox_base",
    "outfit_top",
    "outfit_neck",
    "outfit_eyes",
    "outfit_hat",
    "fx_overlay",
  ];

  const LOCATIONS = {
    home: {
      id: "home",
      title: "Home",
      icon: "🏠",
      subtitle: "Cozy Cabin & Closet",
      seasonal: false,
      active: true,
      arriveX: 76,
      prompt: "Tap Milo, the closet, or the capsule machine!",
      machineBody: PALETTE.tealBase,
      machineBodyHi: PALETTE.tealHi,
      machineTrim: PALETTE.ink,
      machineCap: PALETTE.furBase,
      leftZone: { kind: "closet", x: 10, y: 48, w: 54, h: 90, standX: 76 },
      rightZone: { kind: "gacha", x: 176, y: 44, w: 54, h: 94, standX: 164 },
      bonusZone: null,
    },
    park: {
      id: "park",
      title: "Sunny Park",
      icon: "🌳",
      subtitle: "Acorn Tree & Picnic Path",
      seasonal: false,
      active: true,
      arriveX: 74,
      prompt: "Tap Milo, the acorn tree, the car, or the park machine!",
      machineBody: PALETTE.coral,
      machineBodyHi: PALETTE.creamHi,
      machineTrim: PALETTE.wizardPurple,
      machineCap: PALETTE.wizardPurple,
      leftZone: { kind: "car", x: 4, y: 94, w: 66, h: 42, standX: 74 },
      rightZone: { kind: "gacha", x: 176, y: 44, w: 54, h: 94, standX: 164 },
      bonusZone: { kind: "tree", x: 90, y: 14, w: 62, h: 102, standX: 118 },
    },
    cafe: {
      id: "cafe",
      title: "Cozy Cafe",
      icon: "☕",
      subtitle: "Cocoa Machine & Pastries",
      seasonal: false,
      active: true,
      arriveX: 74,
      prompt: "Tap Milo, the cocoa machine, the car, or the cafe machine!",
      machineBody: PALETTE.pawDark,
      machineBodyHi: PALETTE.furHi,
      machineTrim: PALETTE.sunYellow,
      machineCap: PALETTE.sunYellow,
      leftZone: { kind: "car", x: 4, y: 94, w: 66, h: 42, standX: 74 },
      rightZone: { kind: "gacha", x: 176, y: 44, w: 54, h: 94, standX: 164 },
      bonusZone: { kind: "cocoa", x: 92, y: 50, w: 46, h: 52, standX: 114 },
    },
    xmas: {
      id: "xmas",
      title: "Christmas Eve",
      icon: "🎄",
      subtitle: "Twinkling Lights & Cozy Snow",
      seasonal: true,
      active: true,
      arriveX: 74,
      prompt: "Tap Milo, the glowing tree, the car, or the holiday machine!",
      machineBody: PALETTE.carRed,
      machineBodyHi: PALETTE.creamHi,
      machineTrim: PALETTE.grassSh,
      machineCap: PALETTE.sunYellow,
      leftZone: { kind: "car", x: 4, y: 94, w: 66, h: 42, standX: 74 },
      rightZone: { kind: "gacha", x: 176, y: 44, w: 54, h: 94, standX: 164 },
      bonusZone: { kind: "xmas_tree", x: 90, y: 16, w: 60, h: 100, standX: 118 },
    },
  };

  const STARTER_EMOTES = ["wave", "hop"];
  const STARTER_OUTFITS = ["hat_cap", "neck_scarf"];

  const CATALOG = {
    emotes: {
      wave: {
        id: "wave",
        machine: "starter",
        name: "Wave",
        icon: "👋",
        duration: 1.25,
        desc: "A friendly paw wave from Milo!",
      },
      hop: {
        id: "hop",
        machine: "starter",
        name: "Hop",
        icon: "🐾",
        duration: 1.05,
        desc: "A bouncy little Milo hop!",
      },
      spin: {
        id: "spin",
        machine: "home",
        name: "Spin",
        icon: "🌀",
        duration: 1.35,
        desc: "A super dizzy-happy twirl!",
      },
      robot: {
        id: "robot",
        machine: "home",
        name: "Robot",
        icon: "🤖",
        duration: 1.65,
        desc: "Beep-boop pixel Milo dance!",
      },
      clap: {
        id: "clap",
        machine: "park",
        name: "Clap",
        icon: "👏",
        duration: 1.35,
        desc: "A joyful sunny park paw-clap!",
      },
      sip: {
        id: "sip",
        machine: "cafe",
        name: "Cocoa Sip",
        icon: "☕",
        duration: 1.5,
        desc: "Milo sips a warm mug of marshmallow cocoa!",
      },
      jingle: {
        id: "jingle",
        machine: "xmas",
        name: "Jingle",
        icon: "🔔",
        duration: 1.45,
        desc: "Milo rings a sparkly golden jingle bell!",
      },
    },
    outfits: {
      hat_cap: {
        id: "hat_cap",
        machine: "starter",
        slot: "hat",
        name: "Teal Beanie",
        slotLabel: "Hat",
        desc: "A cozy knitted teal beanie with a pom-pom.",
      },
      neck_scarf: {
        id: "neck_scarf",
        machine: "starter",
        slot: "neck",
        name: "Cozy Scarf",
        slotLabel: "Neck",
        desc: "A snuggly striped scarf for crisp mornings.",
      },
      eyes_sunglasses: {
        id: "eyes_sunglasses",
        machine: "home",
        slot: "eyes",
        name: "Cool Shades",
        slotLabel: "Eyes",
        desc: "Sunny shades for a super cool Milo!",
      },
      top_raincoat: {
        id: "top_raincoat",
        machine: "home",
        slot: "top",
        name: "Sunny Raincoat",
        slotLabel: "Coat",
        desc: "A bright yellow coat ready for puddle jumping!",
      },
      hat_wizard: {
        id: "hat_wizard",
        machine: "home",
        slot: "hat",
        name: "Wizard Hat",
        slotLabel: "Hat",
        desc: "A starry purple wizard hat full of cozy magic!",
      },
      hat_explorer: {
        id: "hat_explorer",
        machine: "park",
        slot: "hat",
        name: "Explorer Hat",
        slotLabel: "Hat",
        desc: "A park ranger adventure hat with a lucky leaf!",
      },
      neck_bandana: {
        id: "neck_bandana",
        machine: "park",
        slot: "neck",
        name: "Trail Bandana",
        slotLabel: "Neck",
        desc: "A bright red bandana for sunny park trails.",
      },
      top_backpack: {
        id: "top_backpack",
        machine: "park",
        slot: "top",
        name: "Adventure Pack",
        slotLabel: "Pack",
        desc: "A forest-green backpack packed with acorns!",
      },
      hat_barista: {
        id: "hat_barista",
        machine: "cafe",
        slot: "hat",
        name: "Barista Cap",
        slotLabel: "Hat",
        desc: "A cozy café cap with a golden cocoa pin!",
      },
      top_apron: {
        id: "top_apron",
        machine: "cafe",
        slot: "top",
        name: "Cafe Apron",
        slotLabel: "Apron",
        desc: "A crisp teal barista apron with a pocket for treats.",
      },
      hat_santa: {
        id: "hat_santa",
        machine: "xmas",
        slot: "hat",
        name: "Santa Hat",
        slotLabel: "Hat",
        desc: "A fluffy red Christmas Eve hat with a cream pom-pom!",
      },
      neck_tinsel: {
        id: "neck_tinsel",
        machine: "xmas",
        slot: "neck",
        name: "Twinkle Tinsel",
        slotLabel: "Neck",
        desc: "A sparkly garland collar shining with holiday stars!",
      },
      top_sweater: {
        id: "top_sweater",
        machine: "xmas",
        slot: "top",
        name: "Cozy Sweater",
        slotLabel: "Sweater",
        desc: "A warm red-and-cream winter knit sweater!",
      },
    },
  };

  // 48x48 Starter Asset Spec (auto-swap hooks):
  // Dropping any matching PNG into lab/toys/fox/assets/ automatically replaces
  // the corresponding greybox layer with zero code edits.
  const SPRITE_ASSETS = {
    fox_base: { src: "assets/fox_base.png", frameW: 48, frameH: 48, frames: 12 },
    tail: { src: "assets/tail.png", frameW: 48, frameH: 48, frames: 3 },
    outfit_hat_cap: { src: "assets/items/hat_cap.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_neck_scarf: { src: "assets/items/neck_scarf.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_eyes_sunglasses: { src: "assets/items/eyes_sunglasses.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_top_raincoat: { src: "assets/items/top_raincoat.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_hat_wizard: { src: "assets/items/hat_wizard.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_hat_explorer: { src: "assets/items/hat_explorer.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_neck_bandana: { src: "assets/items/neck_bandana.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_top_backpack: { src: "assets/items/top_backpack.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_hat_barista: { src: "assets/items/hat_barista.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_top_apron: { src: "assets/items/top_apron.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_hat_santa: { src: "assets/items/hat_santa.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_neck_tinsel: { src: "assets/items/neck_tinsel.png", frameW: 48, frameH: 48, frames: 1 },
    outfit_top_sweater: { src: "assets/items/top_sweater.png", frameW: 48, frameH: 48, frames: 1 },
    car_red: { src: "assets/props/car_red.png", frameW: 64, frameH: 36, frames: 1 },
    car_wheel: { src: "assets/props/car_wheel.png", frameW: 10, frameH: 10, frames: 2 },
  };

  const TASKS = [
    // 1-digit addition
    { title: "Milo's Acorn Math", prompt: "2 + 3 = ?", options: ["4", "5", "6"], answer: "5" },
    { title: "Milo's Acorn Math", prompt: "4 + 1 = ?", options: ["5", "3", "6"], answer: "5" },
    { title: "Berry Count", prompt: "3 + 4 = ?", options: ["6", "7", "8"], answer: "7" },
    { title: "Berry Count", prompt: "5 + 2 = ?", options: ["7", "8", "6"], answer: "7" },
    { title: "Leaf Math", prompt: "1 + 6 = ?", options: ["5", "7", "8"], answer: "7" },
    { title: "Star Math", prompt: "4 + 4 = ?", options: ["7", "8", "9"], answer: "8" },
    { title: "Star Math", prompt: "6 + 3 = ?", options: ["8", "9", "7"], answer: "9" },
    // 1-digit subtraction
    { title: "Milo's Acorn Math", prompt: "5 - 2 = ?", options: ["3", "2", "4"], answer: "3" },
    { title: "Berry Count", prompt: "6 - 1 = ?", options: ["4", "5", "6"], answer: "5" },
    { title: "Leaf Math", prompt: "7 - 3 = ?", options: ["4", "5", "3"], answer: "4" },
    { title: "Star Math", prompt: "8 - 2 = ?", options: ["5", "6", "7"], answer: "6" },
    { title: "Milo's Acorn Math", prompt: "9 - 4 = ?", options: ["4", "5", "6"], answer: "5" },
    // Missing letters
    { title: "Missing Letter", prompt: "F _ X", options: ["O", "A", "E"], answer: "O" },
    { title: "Missing Letter", prompt: "S _ N", options: ["U", "I", "O"], answer: "U" },
    { title: "Missing Letter", prompt: "H _ T", options: ["A", "U", "E"], answer: "A" },
    { title: "Missing Letter", prompt: "C _ R", options: ["A", "O", "I"], answer: "A" },
    { title: "Missing Letter", prompt: "D _ G", options: ["O", "E", "U"], answer: "O" },
    { title: "Missing Letter", prompt: "B _ G", options: ["U", "A", "E"], answer: "U" },
    // Rhymes
    { title: "Rhyme Time", prompt: "What rhymes with FOX?", options: ["BOX", "TREE", "MOON"], answer: "BOX" },
    { title: "Rhyme Time", prompt: "What rhymes with HAT?", options: ["CAT", "DOG", "FISH"], answer: "CAT" },
    { title: "Rhyme Time", prompt: "What rhymes with STAR?", options: ["CAR", "BOOK", "FROG"], answer: "CAR" },
    { title: "Rhyme Time", prompt: "What rhymes with SUN?", options: ["BUN", "BEAR", "LEAF"], answer: "BUN" },
    { title: "Rhyme Time", prompt: "What rhymes with BEE?", options: ["TREE", "BOAT", "SOCK"], answer: "TREE" },
    // Playful cozy prompts
    { title: "Cozy Clue", prompt: "Which keeps Milo dry in rain?", options: ["Raincoat", "Pillow", "Spoon"], answer: "Raincoat" },
    { title: "Cozy Clue", prompt: "Which one shines at night?", options: ["Moon", "Puddle", "Blanket"], answer: "Moon" },
    { title: "Cozy Clue", prompt: "What grows on an oak tree?", options: ["Acorn", "Mitten", "Teacup"], answer: "Acorn" },
    { title: "Cozy Clue", prompt: "What does Milo wear on his head?", options: ["Beanie", "Mitten", "Boot"], answer: "Beanie" },
  ];

  const GENTLE_RETRIES = [
    "Ooh, close! Try another button!",
    "Almost! Give another one a tap!",
    "Good try! Let's check another answer!",
    "So close! Try one more!",
  ];

  const BOOP_LINES = [
    "Boop! Happy Milo!",
    "Hehe, that tickles Milo!",
    "Yip! Milo loves boops!",
    "*Milo wags his bushy tail*",
    "Boop Milo's snoot!",
  ];

  const TREE_LINES = [
    "Rustle! Plink! Acorns tumbled down!",
    "Chirp-chirp! Sunny leaves fluttered down!",
    "Whoa! Milo found a shiny park acorn!",
    "Rustle-rustle! Cozy breeze in the tree!",
  ];

  const COCOA_LINES = [
    "Psshh! Steaming hot cocoa for Milo!",
    "Yum! Extra mini marshmallows on top!",
    "Cozy cocoa steam fills the cafe!",
    "Warm chocolatey aroma! Happy Milo!",
  ];

  const XMAS_LINES = [
    "Sparkle! Twinkling lights & cozy presents!",
    "Jingle-jingle! The tree glows so bright!",
    "Ooh! A shiny Christmas Eve surprise!",
    "Twinkle! Warm holiday magic for Milo!",
  ];

  // --------------------------------------------------------------------------
  // 3. Pure Kinematics, Sprite Strip Helpers, Seasonal Rules & Save Schema v2
  // --------------------------------------------------------------------------
  function getDriveCarX(progress) {
    const p = Math.max(0, Math.min(1, progress));
    const tIn = 0.1875;
    const tOut = 0.8125;
    const xStart = -66;
    const xCruiseStart = 46;
    const xCruiseEnd = 134;
    const xEnd = 250;

    if (p < tIn) {
      const u = p / tIn;
      const eased = 1 - Math.pow(1 - u, 3);
      return xStart + (xCruiseStart - xStart) * eased;
    }
    if (p <= tOut) {
      const u = (p - tIn) / (tOut - tIn);
      return xCruiseStart + (xCruiseEnd - xCruiseStart) * u;
    }
    const u = (p - tOut) / (1 - tOut);
    const eased = Math.pow(u, 3);
    return xCruiseEnd + (xEnd - xCruiseEnd) * eased;
  }

  function getPngFrameOffsetY(frameIdx) {
    if (frameIdx === 1) return 1;  // IDLE breathe
    if (frameIdx === 2) return -1; // WALK step A
    if (frameIdx === 6) return 2;  // HOP crouch
    if (frameIdx === 7) return -2; // HOP airborne tuck
    if (frameIdx === 9) return -1; // SPIN B
    if (frameIdx === 11) return -1; // CLAP bounce
    return 0;
  }

  function getFoxBaseFrameIndex(pose) {
    const t = pose.time || 0;
    const state = pose.state || "IDLE";
    const emoteId = pose.emoteId || null;

    if (state === "WALK_TO") {
      return 2 + (Math.floor(t * 7) % 2);
    }
    if (state === "EMOTE") {
      if (emoteId === "wave" || emoteId === "sip" || emoteId === "jingle") {
        return 4 + (Math.floor(t * 6) % 2);
      }
      if (emoteId === "hop") return (pose.jumpY || 0) > 3 ? 7 : 6;
      if (emoteId === "spin") return 8 + (Math.floor(t * 10) % 2);
      if (emoteId === "robot") return 10 + (Math.floor(t * 5) % 2);
      if (emoteId === "clap") return 10 + (Math.floor(t * 9) % 2);
    }
    if (state === "REACT" || state === "CAPSULE_OPEN") {
      return 4 + (Math.floor(t * 6) % 2);
    }
    return Math.sin(t * 1.9) > 0.92 ? 1 : 0;
  }

  function getTailFrameIndex(pose) {
    const t = pose.time || 0;
    const state = pose.state || "IDLE";
    const fast =
      state === "REACT" ||
      state === "CAPSULE_OPEN" ||
      (state === "EMOTE" && (pose.emoteId === "clap" || pose.emoteId === "jingle"));
    const speed = fast ? 10 : state === "WALK_TO" ? 7 : 2.6;
    const seq = [0, 1, 0, 2];
    return seq[Math.floor(t * speed) % seq.length];
  }

  function isLocationActive(locId, locationsMap = LOCATIONS) {
    const loc = locationsMap && locationsMap[locId];
    return Boolean(loc && loc.active !== false);
  }

  function getActiveLocations(locationsMap = LOCATIONS) {
    return Object.values(locationsMap).filter((loc) => loc && loc.active !== false);
  }

  function createDefaultSave() {
    return {
      v: SAVE_VERSION,
      location: DEFAULT_LOCATION,
      credits: 1,
      unlockedEmotes: [...STARTER_EMOTES],
      unlockedOutfits: [...STARTER_OUTFITS],
      equipped: { top: null, neck: null, eyes: null, hat: null },
      muted: false,
      tasksDone: 0,
    };
  }

  function uniqueValid(list, validMap, required) {
    const out = [];
    const seen = new Set();
    for (const id of required) {
      if (validMap[id] && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    if (Array.isArray(list)) {
      for (const id of list) {
        if (typeof id === "string" && validMap[id] && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
    return out;
  }

  function sanitizeLocation(loc, locationsMap = LOCATIONS) {
    return typeof loc === "string" && isLocationActive(loc, locationsMap)
      ? loc
      : DEFAULT_LOCATION;
  }

  function sanitizeSave(raw, locationsMap = LOCATIONS) {
    const def = createDefaultSave();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return def;
    }

    const rawOutfits = Array.isArray(raw.unlockedOutfits)
      ? raw.unlockedOutfits
      : Array.isArray(raw.unlockedItems)
        ? raw.unlockedItems
        : [];

    // Always keep ALL valid unlocked emotes/outfits (including seasonal prizes when off-season)
    const unlockedEmotes = uniqueValid(raw.unlockedEmotes, CATALOG.emotes, STARTER_EMOTES);
    const unlockedOutfits = uniqueValid(rawOutfits, CATALOG.outfits, STARTER_OUTFITS);
    const ownedOutfitSet = new Set(unlockedOutfits);

    const equipped = { top: null, neck: null, eyes: null, hat: null };
    if (raw.equipped && typeof raw.equipped === "object" && !Array.isArray(raw.equipped)) {
      for (const slot of SLOTS) {
        const candidate = raw.equipped[slot];
        if (
          typeof candidate === "string" &&
          ownedOutfitSet.has(candidate) &&
          CATALOG.outfits[candidate] &&
          CATALOG.outfits[candidate].slot === slot
        ) {
          equipped[slot] = candidate;
        }
      }
    }

    let credits = def.credits;
    if (typeof raw.credits === "number" && Number.isFinite(raw.credits)) {
      credits = Math.max(0, Math.min(999, Math.floor(raw.credits)));
    }

    let tasksDone = 0;
    if (typeof raw.tasksDone === "number" && Number.isFinite(raw.tasksDone)) {
      tasksDone = Math.max(0, Math.min(99999, Math.floor(raw.tasksDone)));
    }

    return {
      v: SAVE_VERSION,
      location: sanitizeLocation(raw.location, locationsMap),
      credits,
      unlockedEmotes,
      unlockedOutfits,
      equipped,
      muted: Boolean(raw.muted),
      tasksDone,
    };
  }

  function isPristineStarterSave(save) {
    const s = sanitizeSave(save);
    const nothingEquipped = SLOTS.every((slot) => s.equipped[slot] === null);
    return (
      s.location === DEFAULT_LOCATION &&
      s.tasksDone === 0 &&
      s.credits === 1 &&
      nothingEquipped &&
      s.unlockedEmotes.length === STARTER_EMOTES.length &&
      s.unlockedOutfits.length === STARTER_OUTFITS.length
    );
  }

  function mergeSaves(current, incoming, locationsMap = LOCATIONS) {
    const cur = sanitizeSave(current, locationsMap);
    const inc = sanitizeSave(incoming, locationsMap);
    if (isPristineStarterSave(cur)) {
      return inc;
    }

    const unlockedEmotes = uniqueValid(
      [...cur.unlockedEmotes, ...inc.unlockedEmotes],
      CATALOG.emotes,
      STARTER_EMOTES
    );
    const unlockedOutfits = uniqueValid(
      [...cur.unlockedOutfits, ...inc.unlockedOutfits],
      CATALOG.outfits,
      STARTER_OUTFITS
    );

    const equipped = { top: null, neck: null, eyes: null, hat: null };
    for (const slot of SLOTS) {
      equipped[slot] = inc.equipped[slot] || cur.equipped[slot] || null;
    }

    return sanitizeSave(
      {
        v: SAVE_VERSION,
        location: inc.location || cur.location,
        credits: Math.max(cur.credits, inc.credits),
        unlockedEmotes,
        unlockedOutfits,
        equipped,
        muted: inc.muted,
        tasksDone: Math.max(cur.tasksDone, inc.tasksDone),
      },
      locationsMap
    );
  }

  function getRemainingCapsules(save, locationId, locationsMap = LOCATIONS) {
    const targetMachine = sanitizeLocation(
      locationId != null ? locationId : save.location,
      locationsMap
    );
    const ownedEmotes = new Set(save.unlockedEmotes);
    const ownedOutfits = new Set(save.unlockedOutfits);
    const remaining = [];

    for (const id of Object.keys(CATALOG.emotes)) {
      const emote = CATALOG.emotes[id];
      if (emote.machine === targetMachine && !ownedEmotes.has(id)) {
        remaining.push({ kind: "emote", id, item: emote });
      }
    }
    for (const id of Object.keys(CATALOG.outfits)) {
      const outfit = CATALOG.outfits[id];
      if (outfit.machine === targetMachine && !ownedOutfits.has(id)) {
        remaining.push({ kind: "outfit", id, item: outfit });
      }
    }
    return remaining;
  }

  function findNextLocationWithCapsules(save, excludeLocationId, locationsMap = LOCATIONS) {
    for (const loc of getActiveLocations(locationsMap)) {
      if (loc.id === excludeLocationId) continue;
      if (getRemainingCapsules(save, loc.id, locationsMap).length > 0) {
        return loc;
      }
    }
    return null;
  }

  function checksum4(str) {
    let hash = 0x811c;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 0x0101) & 0xffff;
      hash = ((hash << 5) | (hash >>> 11)) & 0xffff;
    }
    return hash.toString(16).toUpperCase().padStart(4, "0");
  }

  function toBase64Url(utf8Str) {
    const bytes = new TextEncoder().encode(utf8Str);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function fromBase64Url(b64url) {
    if (!/^[A-Za-z0-9_-]+$/.test(b64url)) {
      throw new Error("Invalid base64url characters");
    }
    let b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) {
      b64 += "=";
    }
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function encodeSaveCode(save) {
    const clean = sanitizeSave(save);
    const json = JSON.stringify(clean);
    const b64 = toBase64Url(json);
    const chk = checksum4(b64);
    return `${CODE_PREFIX}${b64}.${chk}`;
  }

  function decodeSaveCode(rawInput, locationsMap = LOCATIONS) {
    if (typeof rawInput !== "string") {
      return { ok: false, error: "Please paste a FOX1: code first." };
    }
    const compact = rawInput.replace(/\s+/g, "");
    if (!compact) {
      return { ok: false, error: "Paste a FOX1: code into the box first." };
    }
    if (!compact.startsWith(CODE_PREFIX)) {
      return { ok: false, error: "Code needs to start with FOX1:" };
    }
    const body = compact.slice(CODE_PREFIX.length);
    const dotIdx = body.lastIndexOf(".");
    if (dotIdx <= 0) {
      return { ok: false, error: "That code looks incomplete — check the end." };
    }
    const b64 = body.slice(0, dotIdx);
    const chk = body.slice(dotIdx + 1).toUpperCase();
    if (!/^[0-9A-F]{4}$/.test(chk)) {
      return { ok: false, error: "Checksum looks damaged — try copying again." };
    }
    if (checksum4(b64) !== chk) {
      return { ok: false, error: "Code check didn't match — check for missing letters!" };
    }

    try {
      const jsonStr = fromBase64Url(b64);
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "That code didn't contain a Milo save." };
      }
      if (parsed.v !== 1 && parsed.v !== SAVE_VERSION) {
        return { ok: false, error: "Unsupported save version." };
      }
      return { ok: true, save: sanitizeSave(parsed, locationsMap) };
    } catch (_) {
      return { ok: false, error: "Couldn't read that code — try copying it again!" };
    }
  }

  function loadSave() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      return sanitizeSave(parsed);
    } catch (_) {
      return createDefaultSave();
    }
  }

  function persistSave(save) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeSave(save)));
    } catch (_) {
      // Ignore storage quota or private-mode restrictions
    }
  }

  const FoxSandboxCore = {
    PALETTE,
    SAVE_KEY: STORAGE_KEY,
    STORAGE_KEY,
    SAVE_VERSION,
    DRIVE_DURATION,
    LOCATIONS,
    CATALOG,
    SPRITE_ASSETS,
    TASKS,
    SLOTS,
    LAYER_ORDER,
    getDriveCarX,
    getFoxBaseFrameIndex,
    getTailFrameIndex,
    isLocationActive,
    getActiveLocations,
    createDefaultSave,
    sanitizeSave,
    mergeSaves,
    getRemainingCapsules,
    findNextLocationWithCapsules,
    encodeSaveCode,
    decodeSaveCode,
    checksum4,
  };
  global.FoxSandboxCore = FoxSandboxCore;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = FoxSandboxCore;
    return;
  }

  // --------------------------------------------------------------------------
  // 4. Zero-Dependency Web Audio Chimes (iPadOS / WebKit Unlock Safe)
  // --------------------------------------------------------------------------
  class FoxAudio {
    constructor(muted) {
      this.ctx = null;
      this.muted = Boolean(muted);
      this._unlocked = false;
      this._noiseBuf = null;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    unlock() {
      if (typeof navigator !== "undefined" && "audioSession" in navigator && navigator.audioSession) {
        try {
          if (navigator.audioSession.type !== "playback") {
            navigator.audioSession.type = "playback";
          }
        } catch (_) {
          /* ignore restricted audioSession */
        }
      }

      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx({ latencyHint: "interactive" });
      }

      const needsResume = this.ctx.state !== "running";
      if (needsResume && typeof this.ctx.resume === "function") {
        this.ctx.resume().catch(() => {});
      }

      if (!this._unlocked || needsResume) {
        try {
          const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate || 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = silent;
          src.connect(this.ctx.destination);
          src.start(0);
          this._unlocked = true;
        } catch (_) {
          /* noop */
        }
      }
    }

    _ready() {
      if (this.muted) return false;
      if (!this.ctx) this.unlock();
      if (!this.ctx) return false;
      if (this.ctx.state !== "running" && typeof this.ctx.resume === "function") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    _getNoiseBuffer() {
      if (this._noiseBuf) return this._noiseBuf;
      const sr = this.ctx.sampleRate || 22050;
      const len = Math.floor(sr * 0.4);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this._noiseBuf = buf;
      return buf;
    }

    _tone(freqStart, freqEnd, dur, type, vol, delay = 0) {
      const c = this.ctx;
      const t = c.currentTime + 0.005 + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    boop() {
      this.play("boop");
    }

    step() {
      this.play("step");
    }

    boing() {
      this.play("boing");
    }

    nope() {
      this.play("nope");
    }

    win() {
      this.play("win");
    }

    honk() {
      if (!this._ready()) return;
      this._tone(440, 446, 0.11, "triangle", 0.12, 0.0);
      this._tone(554.37, 560, 0.11, "sine", 0.09, 0.0);
      this._tone(440, 446, 0.14, "triangle", 0.12, 0.16);
      this._tone(554.37, 560, 0.14, "sine", 0.09, 0.16);
    }

    rustle() {
      if (!this._ready()) return;
      const c = this.ctx;
      const t = c.currentTime + 0.005;
      try {
        const src = c.createBufferSource();
        src.buffer = this._getNoiseBuffer();
        const filter = c.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1600, t);
        filter.frequency.exponentialRampToValueAtTime(900, t + 0.24);
        filter.Q.value = 1.6;
        const gain = c.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.11, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        src.start(t);
        src.stop(t + 0.28);
      } catch (_) {
        /* fallback to tones only */
      }
      this._tone(880, 1320, 0.09, "sine", 0.08, 0.04);
      this._tone(1180, 1480, 0.08, "sine", 0.07, 0.14);
      this._tone(420, 310, 0.07, "triangle", 0.08, 0.22);
    }

    // Cozy cafe steam puff + warm marimba bell
    steam() {
      if (!this._ready()) return;
      const c = this.ctx;
      const t = c.currentTime + 0.005;
      try {
        const src = c.createBufferSource();
        src.buffer = this._getNoiseBuffer();
        const filter = c.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(2200, t);
        const gain = c.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.085, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        src.start(t);
        src.stop(t + 0.34);
      } catch (_) {
        /* fallback */
      }
      this._tone(587.33, 587.33, 0.14, "sine", 0.1, 0.12);
      this._tone(880, 880, 0.22, "triangle", 0.09, 0.2);
    }

    // Twinkling festive jingle chimes
    jingle() {
      if (!this._ready()) return;
      const notes = [1046.5, 1318.5, 1568.0, 2093.0];
      notes.forEach((freq, i) => {
        this._tone(freq, freq * 1.01, 0.18, "sine", 0.09, i * 0.065);
        this._tone(freq * 2, freq * 2, 0.1, "triangle", 0.04, i * 0.065);
      });
    }

    play(name) {
      if (!this._ready()) return;
      switch (name) {
        case "boop":
          this._tone(520, 780, 0.11, "triangle", 0.14);
          this._tone(780, 920, 0.08, "sine", 0.07, 0.05);
          break;
        case "step":
          this._tone(185, 115, 0.05, "triangle", 0.055);
          break;
        case "boing":
          this._tone(270, 580, 0.14, "sine", 0.14);
          this._tone(580, 440, 0.13, "triangle", 0.09, 0.1);
          break;
        case "nope":
          this._tone(320, 290, 0.1, "sine", 0.09);
          this._tone(265, 245, 0.12, "sine", 0.08, 0.085);
          break;
        case "win":
          this._tone(523.25, 523.25, 0.15, "triangle", 0.13, 0.0);
          this._tone(659.25, 659.25, 0.15, "triangle", 0.13, 0.08);
          this._tone(783.99, 783.99, 0.18, "triangle", 0.13, 0.16);
          this._tone(1046.5, 1046.5, 0.34, "sine", 0.14, 0.24);
          break;
        case "honk":
          this.honk();
          break;
        case "rustle":
          this.rustle();
          break;
        case "steam":
          this.steam();
          break;
        case "jingle":
          this.jingle();
          break;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. Auto-Swap PNG Asset Loader (Silent Fallback to Greybox When Absent)
  // --------------------------------------------------------------------------
  const loadedSprites = {};

  function getSpriteEntry(key) {
    const entry = loadedSprites[key];
    if (entry && entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
      return entry;
    }
    return null;
  }

  function drawSpriteFrame(ctx, key, frameIndex, dx = 0, dy = 0) {
    const entry = getSpriteEntry(key);
    if (!entry) return false;
    const { img, spec } = entry;
    const fw = spec.frameW || 48;
    const fh = spec.frameH || 48;
    const maxFrames = Math.max(1, Math.floor(img.naturalWidth / fw));
    const idx = Math.max(0, Math.min(maxFrames - 1, frameIndex || 0));
    ctx.drawImage(img, idx * fw, 0, fw, fh, Math.round(dx), Math.round(dy), fw, fh);
    return true;
  }

  for (const [key, spec] of Object.entries(SPRITE_ASSETS)) {
    if (!spec || !spec.src) continue;
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        loadedSprites[key] = { img, spec };
      }
    };
    img.onerror = () => {
      // Optional PNG not dropped into assets/ yet — stay on crisp greybox layer
    };
    img.src = spec.src;
  }

  // --------------------------------------------------------------------------
  // 6. Crisp 16-Bit Pixel-Art Primitives & 48x48 Layered Milo Renderer
  // --------------------------------------------------------------------------
  const STAGE_W = 240;
  const STAGE_H = 160;
  const GROUND_Y = 136;

  const PIXEL_FONT = {
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "001", "010", "010"],
    "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"],
    "A": ["010", "101", "111", "101", "101"],
    "B": ["110", "101", "110", "101", "110"],
    "C": ["111", "100", "100", "100", "111"],
    "D": ["110", "101", "101", "101", "110"],
    "E": ["111", "100", "110", "100", "111"],
    "N": ["111", "101", "101", "101", "101"],
    "O": ["111", "101", "101", "101", "111"],
    "P": ["111", "101", "111", "100", "100"],
    "S": ["111", "100", "111", "001", "111"],
    ":": ["000", "010", "000", "010", "000"],
    "!": ["010", "010", "010", "000", "010"],
    " ": ["000", "000", "000", "000", "000"],
  };

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawPixelText(ctx, text, x, y, color) {
    ctx.fillStyle = color;
    let cx = Math.round(x);
    const cy = Math.round(y);
    for (let i = 0; i < text.length; i++) {
      const glyph = PIXEL_FONT[text[i].toUpperCase()] || PIXEL_FONT[" "];
      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < glyph[r].length; c++) {
          if (glyph[r][c] === "1") {
            ctx.fillRect(cx + c, cy + r, 1, 1);
          }
        }
      }
      cx += 4;
    }
  }

  function drawOutfitLayer(ctx, outfitId, pose) {
    if (!outfitId) return;
    const bob = pose.headBob || 0;
    const bodyBob = pose.bodyBob || 0;
    const slot = CATALOG.outfits[outfitId] ? CATALOG.outfits[outfitId].slot : "hat";
    const yShift = slot === "hat" || slot === "eyes" ? bob : bodyBob;

    if (drawSpriteFrame(ctx, `outfit_${outfitId}`, 0, 0, yShift)) {
      return;
    }

    if (outfitId === "top_raincoat") {
      const y = 26 + bodyBob;
      px(ctx, 15, y, 18, 13, PALETTE.ink);
      px(ctx, 16, y + 1, 16, 11, PALETTE.sunYellow);
      px(ctx, 15, y + 3, 18, 9, PALETTE.sunYellow);
      px(ctx, 16, y + 11, 16, 1, PALETTE.furBase);
      px(ctx, 17, y + 1, 14, 1, PALETTE.creamHi);
      px(ctx, 23, y + 2, 2, 10, PALETTE.furBase);
      px(ctx, 22, y + 4, 1, 1, PALETTE.pawDark);
      px(ctx, 22, y + 7, 1, 1, PALETTE.pawDark);
      px(ctx, 22, y + 10, 1, 1, PALETTE.pawDark);
      px(ctx, 17, y + 7, 3, 3, PALETTE.furHi);
      px(ctx, 28, y + 7, 3, 3, PALETTE.furHi);
    } else if (outfitId === "top_backpack") {
      const y = 26 + bodyBob;
      px(ctx, 10, y - 1, 8, 12, PALETTE.ink);
      px(ctx, 11, y, 6, 10, PALETTE.grassSh);
      px(ctx, 12, y, 5, 9, PALETTE.grassBase);
      px(ctx, 12, y, 5, 2, PALETTE.sunYellow);
      px(ctx, 12, y + 6, 4, 3, PALETTE.tealHi);
      px(ctx, 18, y, 2, 10, PALETTE.grassSh);
      px(ctx, 28, y, 2, 10, PALETTE.grassSh);
      px(ctx, 19, y + 5, 10, 2, PALETTE.ink);
      px(ctx, 23, y + 5, 2, 2, PALETTE.sunYellow);
    } else if (outfitId === "top_apron") {
      // Cozy Teal Cafe Apron with pocket & cream ties
      const y = 26 + bodyBob;
      px(ctx, 18, y - 1, 12, 2, PALETTE.creamHi);
      px(ctx, 17, y + 1, 14, 12, PALETTE.ink);
      px(ctx, 18, y + 2, 12, 10, PALETTE.tealBase);
      px(ctx, 18, y + 2, 12, 1, PALETTE.tealHi);
      px(ctx, 20, y + 7, 8, 4, PALETTE.creamHi); // front pocket
      px(ctx, 21, y + 8, 6, 2, PALETTE.creamSh);
      px(ctx, 23, y + 4, 2, 2, PALETTE.sunYellow); // little coffee pin
    } else if (outfitId === "top_sweater") {
      // Festive Red & Cream Winter Sweater with pine tree motif
      const y = 26 + bodyBob;
      px(ctx, 15, y, 18, 13, PALETTE.ink);
      px(ctx, 16, y + 1, 16, 11, PALETTE.carRed);
      px(ctx, 16, y + 1, 16, 2, PALETTE.creamHi); // neckline trim
      px(ctx, 16, y + 10, 16, 2, PALETTE.creamHi); // hem trim
      // Tiny festive tree / snowflake pixels in center
      px(ctx, 23, y + 4, 2, 1, PALETTE.sunYellow);
      px(ctx, 22, y + 5, 4, 2, PALETTE.grassBase);
      px(ctx, 21, y + 7, 6, 2, PALETTE.grassBase);
      px(ctx, 18, y + 6, 1, 1, PALETTE.creamHi);
      px(ctx, 29, y + 6, 1, 1, PALETTE.creamHi);
    } else if (outfitId === "neck_scarf") {
      const y = 24 + bodyBob;
      px(ctx, 15, y - 1, 18, 6, PALETTE.ink);
      px(ctx, 16, y, 16, 4, PALETTE.tealBase);
      px(ctx, 19, y, 3, 4, PALETTE.creamHi);
      px(ctx, 25, y, 3, 4, PALETTE.creamHi);
      px(ctx, 16, y, 16, 1, PALETTE.tealHi);
      const sway = Math.round(Math.sin(pose.time * 4.2) * 1);
      px(ctx, 25 + sway, y + 4, 6, 8, PALETTE.ink);
      px(ctx, 26 + sway, y + 4, 4, 6, PALETTE.tealBase);
      px(ctx, 26 + sway, y + 6, 4, 2, PALETTE.creamHi);
      px(ctx, 26 + sway, y + 9, 4, 1, PALETTE.furBase);
      px(ctx, 26 + sway, y + 10, 1, 1, PALETTE.creamHi);
      px(ctx, 29 + sway, y + 10, 1, 1, PALETTE.creamHi);
    } else if (outfitId === "neck_bandana") {
      const y = 26 + bodyBob;
      px(ctx, 15, y - 1, 18, 4, PALETTE.ink);
      px(ctx, 16, y, 16, 3, PALETTE.carRed);
      px(ctx, 18, y + 3, 12, 2, PALETTE.carRed);
      px(ctx, 20, y + 5, 8, 2, PALETTE.furSh);
      px(ctx, 22, y + 7, 4, 2, PALETTE.furSh);
      px(ctx, 23, y + 9, 2, 1, PALETTE.ink);
      px(ctx, 20, y + 2, 1, 1, PALETTE.creamHi);
      px(ctx, 24, y + 4, 1, 1, PALETTE.creamHi);
      px(ctx, 27, y + 2, 1, 1, PALETTE.creamHi);
      px(ctx, 23, y + 6, 1, 1, PALETTE.creamHi);
    } else if (outfitId === "neck_tinsel") {
      // Sparkling festive garland collar with twinkling lights
      const y = 26 + bodyBob;
      const blink = Math.floor((pose.time || 0) * 5) % 2 === 0;
      px(ctx, 15, y - 1, 18, 6, PALETTE.ink);
      px(ctx, 16, y, 16, 4, PALETTE.grassBase);
      px(ctx, 17, y + 3, 14, 2, PALETTE.grassSh);
      px(ctx, 18, y + 1, 2, 2, blink ? PALETTE.sunYellow : PALETTE.carRed);
      px(ctx, 23, y + 2, 2, 2, blink ? PALETTE.tealHi : PALETTE.sunYellow);
      px(ctx, 28, y + 1, 2, 2, blink ? PALETTE.coral : PALETTE.creamHi);
    } else if (outfitId === "eyes_sunglasses") {
      const y = 17 + bob;
      px(ctx, 16, y, 16, 1, PALETTE.ink);
      px(ctx, 17, y, 6, 4, PALETTE.ink);
      px(ctx, 25, y, 6, 4, PALETTE.ink);
      px(ctx, 23, y + 1, 2, 1, PALETTE.ink);
      px(ctx, 18, y + 1, 2, 1, PALETTE.tealHi);
      px(ctx, 18, y + 2, 1, 1, PALETTE.creamHi);
      px(ctx, 26, y + 1, 2, 1, PALETTE.tealHi);
      px(ctx, 26, y + 2, 1, 1, PALETTE.creamHi);
    } else if (outfitId === "hat_cap") {
      const y = 6 + bob;
      px(ctx, 21, y - 3, 6, 4, PALETTE.ink);
      px(ctx, 22, y - 2, 4, 3, PALETTE.creamHi);
      px(ctx, 23, y - 3, 2, 1, PALETTE.creamHi);
      px(ctx, 22, y, 4, 1, PALETTE.creamSh);
      px(ctx, 17, y + 1, 14, 8, PALETTE.ink);
      px(ctx, 19, y + 1, 10, 5, PALETTE.tealBase);
      px(ctx, 18, y + 3, 12, 3, PALETTE.tealBase);
      px(ctx, 20, y + 2, 3, 2, PALETTE.tealHi);
      px(ctx, 17, y + 5, 14, 3, PALETTE.tealBase);
      px(ctx, 18, y + 5, 1, 3, PALETTE.tealHi);
      px(ctx, 21, y + 5, 1, 3, PALETTE.tealHi);
      px(ctx, 24, y + 5, 1, 3, PALETTE.tealHi);
      px(ctx, 27, y + 5, 1, 3, PALETTE.tealHi);
      px(ctx, 17, y + 7, 14, 1, PALETTE.ink);
    } else if (outfitId === "hat_wizard") {
      const y = 2 + bob;
      px(ctx, 24, y - 1, 5, 4, PALETTE.ink);
      px(ctx, 25, y, 3, 2, PALETTE.wizardPurple);
      px(ctx, 22, y + 1, 5, 3, PALETTE.wizardPurple);
      px(ctx, 20, y + 3, 8, 4, PALETTE.wizardPurple);
      px(ctx, 18, y + 6, 12, 4, PALETTE.wizardPurple);
      px(ctx, 18, y + 9, 12, 2, PALETTE.sunYellow);
      px(ctx, 23, y + 9, 2, 2, PALETTE.creamHi);
      px(ctx, 12, y + 10, 24, 3, PALETTE.ink);
      px(ctx, 13, y + 10, 22, 2, PALETTE.wizardPurple);
      px(ctx, 22, y + 4, 1, 1, PALETTE.sunYellow);
      px(ctx, 25, y + 6, 1, 1, PALETTE.sunYellow);
      px(ctx, 20, y + 7, 1, 1, PALETTE.creamHi);
    } else if (outfitId === "hat_explorer") {
      const y = 5 + bob;
      px(ctx, 17, y - 1, 14, 7, PALETTE.ink);
      px(ctx, 18, y + 1, 12, 4, PALETTE.creamSh);
      px(ctx, 19, y, 10, 2, PALETTE.creamHi);
      px(ctx, 18, y + 4, 12, 2, PALETTE.tealBase);
      px(ctx, 12, y + 6, 24, 3, PALETTE.ink);
      px(ctx, 13, y + 6, 22, 2, PALETTE.creamSh);
      px(ctx, 27, y + 1, 3, 2, PALETTE.grassBase);
      px(ctx, 29, y, 2, 2, PALETTE.grassSh);
    } else if (outfitId === "hat_barista") {
      // Cozy cafe barista newsboy cap with golden pin
      const y = 6 + bob;
      px(ctx, 17, y, 14, 7, PALETTE.ink);
      px(ctx, 18, y + 1, 12, 5, PALETTE.pawDark);
      px(ctx, 19, y + 1, 10, 2, PALETTE.furSh);
      px(ctx, 18, y + 5, 16, 3, PALETTE.ink); // peaked visor
      px(ctx, 19, y + 5, 14, 2, PALETTE.creamSh);
      px(ctx, 23, y + 3, 2, 2, PALETTE.sunYellow); // coffee pin
    } else if (outfitId === "hat_santa") {
      // Festive Red & Cream Santa Hat with floppy pom-pom
      const y = 3 + bob;
      px(ctx, 17, y + 2, 14, 8, PALETTE.ink);
      px(ctx, 19, y + 2, 10, 6, PALETTE.carRed);
      px(ctx, 21, y, 8, 4, PALETTE.carRed);
      px(ctx, 27, y + 2, 5, 4, PALETTE.carRed);
      // Cream pom-pom
      px(ctx, 30, y + 4, 5, 5, PALETTE.ink);
      px(ctx, 31, y + 5, 3, 3, PALETTE.creamHi);
      // Fluffy cream trim band
      px(ctx, 15, y + 7, 18, 4, PALETTE.ink);
      px(ctx, 16, y + 8, 16, 2, PALETTE.creamHi);
    }
  }

  function drawFox48(ctx, pose, equipped) {
    const t = pose.time || 0;
    const facing = pose.facing || 1;
    const jumpY = pose.jumpY || 0;
    const isWalking = pose.state === "WALK_TO";
    const isEmote = pose.state === "EMOTE";
    const emoteId = pose.emoteId || null;
    const isReact = pose.state === "REACT" || pose.state === "CAPSULE_OPEN";

    const hasPngBase = Boolean(getSpriteEntry("fox_base"));
    const pngFrameIdx = hasPngBase ? getFoxBaseFrameIndex(pose) : 0;
    const walkCycle = isWalking ? Math.sin(t * 14) : 0;
    const clapPhase = isEmote && emoteId === "clap" ? Math.floor(t * 9) % 2 : 0;
    const bodyBob = hasPngBase
      ? getPngFrameOffsetY(pngFrameIdx)
      : isWalking
        ? Math.abs(walkCycle) > 0.5 ? -1 : 0
        : isEmote && (emoteId === "clap" || emoteId === "jingle")
          ? -clapPhase
          : Math.round(Math.sin(t * 2.6) * 0.5);
    const headBob = bodyBob;
    const localPose = { ...pose, bodyBob, headBob };

    let scaleX = facing;
    if (isEmote && emoteId === "spin") {
      const phase = Math.floor(t * 10) % 4;
      scaleX = phase === 1 || phase === 2 ? -facing : facing;
    }

    // 1. SHADOW (ground baseline y = 44)
    const shrink = Math.min(6, Math.round(jumpY * 0.35));
    px(ctx, 14 + shrink / 2, 42, 20 - shrink, 3, "rgba(44, 27, 24, 0.24)");
    px(ctx, 16 + shrink / 2, 41, 16 - shrink, 1, "rgba(44, 27, 24, 0.14)");

    ctx.save();
    ctx.translate(24, Math.round(-jumpY));
    ctx.scale(scaleX, 1);
    ctx.translate(-24, 0);

    for (const layer of LAYER_ORDER) {
      if (layer === "shadow") continue;

      if (layer === "tail") {
        if (!drawSpriteFrame(ctx, "tail", getTailFrameIndex(pose), 0, 0)) {
          const wagSpeed =
            isReact || (isEmote && (emoteId === "clap" || emoteId === "jingle"))
              ? 15
              : isWalking
                ? 10
                : 3.2;
          const wagAmp = isReact ? 2.2 : 1.2;
          const wagY = Math.round(Math.sin(t * wagSpeed) * wagAmp);
          const ty = 29 + bodyBob + wagY;
          px(ctx, 4, ty - 1, 13, 10, PALETTE.ink);
          px(ctx, 7, ty + 2, 10, 6, PALETTE.furSh);
          px(ctx, 8, ty + 1, 9, 6, PALETTE.furBase);
          px(ctx, 6, ty + 1, 5, 5, PALETTE.furBase);
          px(ctx, 5, ty, 5, 4, PALETTE.creamHi);
          px(ctx, 6, ty - 1, 3, 2, PALETTE.creamHi);
          px(ctx, 7, ty + 4, 3, 1, PALETTE.creamSh);
        }
      } else if (layer === "body_back") {
        if (!hasPngBase) {
          if (isEmote && emoteId === "clap") {
            const armX = clapPhase === 0 ? 18 : 15;
            px(ctx, armX - 1, 26 + bodyBob, 7, 6, PALETTE.ink);
            px(ctx, armX, 27 + bodyBob, 5, 4, PALETTE.furSh);
            px(ctx, armX + 3, 27 + bodyBob, 3, 4, PALETTE.pawDark);
          } else {
            const robotStep = isEmote && emoteId === "robot" ? Math.floor(t * 5) % 2 : 0;
            const leftArmY = isEmote && emoteId === "robot" ? (robotStep === 0 ? 22 : 30) : 28 + bodyBob;
            px(ctx, 12, leftArmY - 1, 6, 9, PALETTE.ink);
            px(ctx, 13, leftArmY, 4, 6, PALETTE.furSh);
            px(ctx, 13, leftArmY + 5, 4, 2, PALETTE.pawDark);
          }
        }
      } else if (layer === "fox_base") {
        if (!drawSpriteFrame(ctx, "fox_base", getFoxBaseFrameIndex(pose), 0, 0)) {
          const leftFootY = 38 + (isWalking ? Math.round(walkCycle * 1.5) : 0);
          const rightFootY = 38 - (isWalking ? Math.round(walkCycle * 1.5) : 0);

          px(ctx, 17, leftFootY, 7, 7, PALETTE.ink);
          px(ctx, 18, leftFootY, 4, 4, PALETTE.furSh);
          px(ctx, 18, leftFootY + 3, 5, 3, PALETTE.pawDark);
          px(ctx, 25, rightFootY, 7, 7, PALETTE.ink);
          px(ctx, 26, rightFootY, 4, 4, PALETTE.furSh);
          px(ctx, 26, rightFootY + 3, 5, 3, PALETTE.pawDark);

          const by = 26 + bodyBob;
          px(ctx, 16, by - 1, 16, 15, PALETTE.ink);
          px(ctx, 17, by, 14, 13, PALETTE.furBase);
          px(ctx, 18, by + 12, 12, 1, PALETTE.furSh);
          px(ctx, 20, by + 2, 8, 9, PALETTE.creamHi);
          px(ctx, 21, by + 11, 6, 1, PALETTE.creamSh);

          if (isEmote && (emoteId === "wave" || emoteId === "jingle")) {
            const waveOffset = Math.round(Math.sin(t * 14) * 2);
            px(ctx, 30, 17 + bodyBob + waveOffset, 6, 11, PALETTE.ink);
            px(ctx, 31, 20 + bodyBob + waveOffset, 4, 7, PALETTE.furBase);
            px(ctx, 31, 18 + bodyBob + waveOffset, 4, 3, PALETTE.pawDark);
          } else if (isEmote && emoteId === "sip") {
            // Paw lifted holding cozy mug toward mouth
            const lift = Math.round(Math.sin(t * 4) * 1.5);
            px(ctx, 29, 22 + bodyBob + lift, 6, 7, PALETTE.ink);
            px(ctx, 30, 23 + bodyBob + lift, 4, 5, PALETTE.furBase);
            px(ctx, 30, 22 + bodyBob + lift, 4, 2, PALETTE.pawDark);
          } else if (isEmote && emoteId === "clap") {
            const armX = clapPhase === 0 ? 25 : 28;
            px(ctx, armX - 1, 26 + bodyBob, 7, 6, PALETTE.ink);
            px(ctx, armX, 27 + bodyBob, 5, 4, PALETTE.furBase);
            px(ctx, armX - 1, 27 + bodyBob, 3, 4, PALETTE.pawDark);
          } else if (isEmote && emoteId === "robot") {
            const robotStep = Math.floor(t * 5) % 2;
            const rightArmY = robotStep === 1 ? 22 : 30;
            px(ctx, 30, rightArmY - 1, 6, 9, PALETTE.ink);
            px(ctx, 31, rightArmY, 4, 6, PALETTE.furBase);
            px(ctx, 31, rightArmY + 5, 4, 2, PALETTE.pawDark);
          } else {
            const armSwing = isWalking ? Math.round(-walkCycle * 1.5) : 0;
            px(ctx, 30, 27 + bodyBob + armSwing, 6, 9, PALETTE.ink);
            px(ctx, 31, 28 + bodyBob + armSwing, 4, 6, PALETTE.furBase);
            px(ctx, 31, 33 + bodyBob + armSwing, 4, 2, PALETTE.pawDark);
          }

          const hy = 11 + headBob;
          const twitch = Math.sin(t * 1.7) > 0.96 ? 1 : 0;
          px(ctx, 13, hy - 7, 7, 8, PALETTE.ink);
          px(ctx, 14, hy - 5, 5, 6, PALETTE.furBase);
          px(ctx, 14, hy - 5, 1, 4, PALETTE.furHi);
          px(ctx, 15, hy - 6, 3, 2, PALETTE.pawDark);
          px(ctx, 16, hy - 4, 2, 4, PALETTE.creamHi);

          px(ctx, 28, hy - 7 + twitch, 7, 8, PALETTE.ink);
          px(ctx, 29, hy - 5 + twitch, 5, 6, PALETTE.furBase);
          px(ctx, 33, hy - 5 + twitch, 1, 4, PALETTE.furHi);
          px(ctx, 30, hy - 6 + twitch, 3, 2, PALETTE.pawDark);
          px(ctx, 30, hy - 4 + twitch, 2, 4, PALETTE.creamHi);

          px(ctx, 13, hy - 1, 22, 15, PALETTE.ink);
          px(ctx, 12, hy + 6, 24, 7, PALETTE.ink);
          px(ctx, 15, hy, 18, 13, PALETTE.furBase);
          px(ctx, 14, hy + 2, 20, 9, PALETTE.furBase);
          px(ctx, 17, hy, 14, 2, PALETTE.furHi);
          px(ctx, 13, hy + 7, 6, 5, PALETTE.creamHi);
          px(ctx, 29, hy + 7, 6, 5, PALETTE.creamHi);
          px(ctx, 16, hy + 9, 16, 4, PALETTE.creamHi);
          px(ctx, 17, hy + 13, 14, 1, PALETTE.creamSh);

          const blinking = !isReact && !isEmote && Math.sin(t * 1.9) > 0.965;
          const happyEyes = isReact || (isEmote && emoteId !== "robot");
          if (happyEyes) {
            px(ctx, 18, hy + 6, 1, 1, PALETTE.ink);
            px(ctx, 19, hy + 5, 2, 1, PALETTE.ink);
            px(ctx, 21, hy + 6, 1, 1, PALETTE.ink);
            px(ctx, 26, hy + 6, 1, 1, PALETTE.ink);
            px(ctx, 27, hy + 5, 2, 1, PALETTE.ink);
            px(ctx, 29, hy + 6, 1, 1, PALETTE.ink);
          } else if (blinking) {
            px(ctx, 18, hy + 6, 4, 1, PALETTE.ink);
            px(ctx, 26, hy + 6, 4, 1, PALETTE.ink);
          } else {
            px(ctx, 18, hy + 5, 3, 3, PALETTE.ink);
            px(ctx, 19, hy + 5, 1, 1, PALETTE.creamHi);
            px(ctx, 27, hy + 5, 3, 3, PALETTE.ink);
            px(ctx, 28, hy + 5, 1, 1, PALETTE.creamHi);
          }

          px(ctx, 15, hy + 8, 3, 2, PALETTE.coral);
          px(ctx, 30, hy + 8, 3, 2, PALETTE.coral);

          px(ctx, 23, hy + 8, 2, 2, PALETTE.pawDark);
          px(ctx, 22, hy + 11, 4, 1, PALETTE.pawDark);
          if (isReact || isEmote) {
            px(ctx, 23, hy + 11, 2, 2, PALETTE.carRed);
          }
        }
      } else if (layer === "outfit_top") {
        drawOutfitLayer(ctx, equipped.top, localPose);
      } else if (layer === "outfit_neck") {
        drawOutfitLayer(ctx, equipped.neck, localPose);
      } else if (layer === "outfit_eyes") {
        drawOutfitLayer(ctx, equipped.eyes, localPose);
      } else if (layer === "outfit_hat") {
        drawOutfitLayer(ctx, equipped.hat, localPose);
      } else if (layer === "fx_overlay") {
        if (isEmote && emoteId === "robot") {
          const blink = Math.floor(t * 8) % 2 === 0;
          px(ctx, 23, 1, 2, 4, PALETTE.pawDark);
          px(ctx, 22, 0, 4, 2, blink ? PALETTE.tealHi : PALETTE.sunYellow);
        } else if (isEmote && emoteId === "clap" && clapPhase === 0) {
          px(ctx, 23, 24 + bodyBob, 2, 1, PALETTE.sunYellow);
          px(ctx, 22, 26 + bodyBob, 1, 2, PALETTE.sunYellow);
          px(ctx, 25, 26 + bodyBob, 1, 2, PALETTE.sunYellow);
        } else if (isEmote && emoteId === "sip") {
          // Steaming pixel cocoa mug held in Milo's paw
          const lift = Math.round(Math.sin(t * 4) * 1.5);
          const mx = 31;
          const my = 18 + bodyBob + lift;
          px(ctx, mx - 1, my - 1, 8, 7, PALETTE.ink);
          px(ctx, mx, my, 6, 5, PALETTE.carRed);
          px(ctx, mx + 6, my + 1, 2, 3, PALETTE.ink);
          px(ctx, mx + 1, my, 4, 1, PALETTE.creamHi); // marshmallow foam
          // Rising steam pixel wisp
          const steamY = my - 4 - (Math.floor(t * 6) % 3);
          px(ctx, mx + 2, steamY, 2, 2, PALETTE.creamHi);
        } else if (isEmote && emoteId === "jingle") {
          // Sparkling golden jingle bell in Milo's waving paw
          const waveOffset = Math.round(Math.sin(t * 14) * 2);
          const bx = 31;
          const by = 13 + bodyBob + waveOffset;
          px(ctx, bx - 1, by - 1, 7, 7, PALETTE.ink);
          px(ctx, bx, by, 5, 5, PALETTE.sunYellow);
          px(ctx, bx + 1, by + 1, 2, 1, PALETTE.creamHi);
          px(ctx, bx + 1, by + 3, 3, 1, PALETTE.pawDark);
          if (Math.floor(t * 10) % 2 === 0) {
            px(ctx, bx + 6, by - 2, 2, 2, PALETTE.creamHi);
            px(ctx, bx - 3, by - 1, 2, 2, PALETTE.sunYellow);
          }
        } else if (isReact) {
          const floatY = Math.round(Math.sin(t * 8) * 1.5);
          const hx = 34;
          const hy = 4 + floatY;
          px(ctx, hx, hy, 2, 2, PALETTE.coral);
          px(ctx, hx + 3, hy, 2, 2, PALETTE.coral);
          px(ctx, hx, hy + 1, 5, 2, PALETTE.coral);
          px(ctx, hx + 1, hy + 3, 3, 1, PALETTE.coral);
          px(ctx, hx + 2, hy + 4, 1, 1, PALETTE.coral);
        }
      }
    }

    ctx.restore();
  }

  function createOutfitPreviewCanvas(outfitId) {
    const item = CATALOG.outfits[outfitId];
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 48;
    c.className = "closet-thumb";
    const cctx = c.getContext("2d");
    cctx.imageSmoothingEnabled = false;
    const previewEquipped = { top: null, neck: null, eyes: null, hat: null };
    if (item) {
      previewEquipped[item.slot] = outfitId;
    }
    drawFox48(cctx, { time: 0, facing: 1, state: "IDLE", jumpY: 0 }, previewEquipped);
    return c;
  }

  // --------------------------------------------------------------------------
  // 7. Parameterized Stage Renderers (Home, Park, Cafe, Christmas Eve, Car)
  // --------------------------------------------------------------------------
  const CAPSULE_COLORS = [
    [PALETTE.furBase, PALETTE.creamHi],
    [PALETTE.tealBase, PALETTE.creamHi],
    [PALETTE.sunYellow, PALETTE.creamHi],
    [PALETTE.coral, PALETTE.creamHi],
    [PALETTE.wizardPurple, PALETTE.creamHi],
  ];

  const DOME_CAPSULE_SLOTS = [
    { x: 189, y: 74 },
    { x: 199, y: 74 },
    { x: 209, y: 73 },
    { x: 194, y: 65 },
    { x: 204, y: 65 },
  ];

  function drawHomeBackdrop(ctx, time) {
    px(ctx, 0, 0, STAGE_W, 96, PALETTE.creamHi);
    for (let x = 0; x < STAGE_W; x += 16) {
      px(ctx, x, 0, 4, 96, PALETTE.creamSh);
    }

    px(ctx, 87, 15, 66, 50, PALETTE.ink);
    px(ctx, 88, 16, 64, 48, PALETTE.pawDark);
    px(ctx, 91, 19, 58, 42, PALETTE.parkSky);
    const cloudShift = Math.floor((time * 3) % 52);
    px(ctx, 92 + (cloudShift % 44), 25, 12, 4, PALETTE.creamHi);
    px(ctx, 95 + (cloudShift % 44), 23, 6, 2, PALETTE.creamHi);
    px(ctx, 92 + ((cloudShift + 26) % 44), 33, 10, 3, PALETTE.creamHi);
    px(ctx, 91, 49, 58, 12, PALETTE.grassBase);
    px(ctx, 95, 45, 24, 6, PALETTE.grassBase);
    px(ctx, 124, 47, 22, 5, PALETTE.grassSh);
    px(ctx, 119, 19, 2, 42, PALETTE.pawDark);
    px(ctx, 91, 39, 58, 2, PALETTE.pawDark);
    px(ctx, 85, 62, 70, 4, PALETTE.pawDark);
    px(ctx, 85, 65, 70, 2, PALETTE.ink);

    px(ctx, 0, 94, STAGE_W, 4, PALETTE.pawDark);
    px(ctx, 0, 98, STAGE_W, 20, PALETTE.creamSh);
    for (let x = 8; x < STAGE_W; x += 24) {
      px(ctx, x, 101, 16, 14, PALETTE.pawDark);
      px(ctx, x + 1, 102, 14, 12, PALETTE.creamHi);
    }

    px(ctx, 0, 118, STAGE_W, 42, PALETTE.furSh);
    px(ctx, 0, 118, STAGE_W, 2, PALETTE.ink);
    for (let y = 126; y < STAGE_H; y += 8) {
      px(ctx, 0, y, STAGE_W, 1, PALETTE.pawDark);
    }
    for (let row = 0; row < 5; row++) {
      const offset = (row % 2) * 24;
      for (let x = offset; x < STAGE_W; x += 48) {
        px(ctx, x, 119 + row * 8, 1, 7, PALETTE.pawDark);
      }
    }

    px(ctx, 73, 125, 94, 20, PALETTE.ink);
    px(ctx, 74, 126, 92, 18, PALETTE.tealBase);
    px(ctx, 78, 124, 84, 22, PALETTE.tealBase);
    px(ctx, 80, 127, 80, 16, PALETTE.furHi);
    px(ctx, 85, 130, 70, 10, PALETTE.creamHi);
    px(ctx, 90, 133, 60, 4, PALETTE.sunYellow);
  }

  function drawParkBackdrop(ctx, time) {
    px(ctx, 0, 0, STAGE_W, 74, PALETTE.parkSky);
    px(ctx, 0, 74, STAGE_W, 34, PALETTE.creamHi);
    px(ctx, 0, 74, STAGE_W, 20, "rgba(156, 214, 232, 0.55)");

    px(ctx, 26, 14, 16, 16, PALETTE.sunYellow);
    px(ctx, 28, 12, 12, 20, PALETTE.sunYellow);
    px(ctx, 24, 16, 20, 12, PALETTE.sunYellow);
    px(ctx, 29, 17, 10, 10, PALETTE.creamHi);

    const c1 = Math.floor((time * 4) % (STAGE_W + 40)) - 28;
    const c2 = Math.floor((time * 2.5 + 120) % (STAGE_W + 40)) - 28;
    px(ctx, c1, 20, 22, 6, PALETTE.creamHi);
    px(ctx, c1 + 4, 16, 14, 4, PALETTE.creamHi);
    px(ctx, c2, 34, 18, 5, PALETTE.creamHi);
    px(ctx, c2 + 3, 31, 10, 3, PALETTE.creamHi);

    px(ctx, 0, 88, STAGE_W, 24, PALETTE.grassSh);
    px(ctx, 10, 78, 72, 14, PALETTE.grassSh);
    px(ctx, 22, 73, 46, 8, PALETTE.grassBase);
    px(ctx, 146, 80, 84, 14, PALETTE.grassSh);
    px(ctx, 162, 74, 52, 8, PALETTE.grassBase);

    px(ctx, 0, 106, STAGE_W, 54, PALETTE.grassBase);
    px(ctx, 0, 106, STAGE_W, 2, PALETTE.grassSh);

    px(ctx, 0, 124, STAGE_W, 22, PALETTE.creamSh);
    px(ctx, 0, 124, STAGE_W, 2, PALETTE.pawDark);
    px(ctx, 0, 144, STAGE_W, 2, PALETTE.pawDark);
    px(ctx, 42, 130, 3, 2, PALETTE.furSh);
    px(ctx, 114, 137, 4, 2, PALETTE.furSh);
    px(ctx, 152, 129, 3, 2, PALETTE.furSh);

    px(ctx, 82, 150, 2, 3, PALETTE.grassSh);
    px(ctx, 84, 151, 2, 2, PALETTE.sunYellow);
    px(ctx, 164, 151, 2, 3, PALETTE.grassSh);
    px(ctx, 166, 150, 2, 2, PALETTE.coral);
    px(ctx, 24, 150, 2, 3, PALETTE.grassSh);
    px(ctx, 26, 151, 2, 2, PALETTE.creamHi);
  }

  function drawCafeBackdrop(ctx, time, isCocoaHovered, cocoaShakeTimer) {
    // Warm amber-lit cafe wall
    px(ctx, 0, 0, STAGE_W, 92, PALETTE.creamSh);
    for (let x = 0; x < STAGE_W; x += 20) {
      px(ctx, x, 0, 8, 92, PALETTE.creamHi);
    }

    // Back menu chalkboard & mug shelf
    px(ctx, 22, 22, 46, 30, PALETTE.ink);
    px(ctx, 24, 24, 42, 26, PALETTE.pawDark);
    px(ctx, 28, 28, 18, 2, PALETTE.creamHi);
    px(ctx, 28, 33, 28, 2, PALETTE.sunYellow);
    px(ctx, 28, 38, 22, 2, PALETTE.creamSh);
    px(ctx, 28, 43, 14, 2, PALETTE.coral);

    // Two glowing hanging cafe lamps (warm amber glow)
    const lampXs = [86, 146];
    const glowPulse = Math.sin(time * 3) > 0 ? 1 : 0;
    for (const lx of lampXs) {
      px(ctx, lx + 5, 0, 2, 16, PALETTE.ink);
      // Warm amber halo
      px(ctx, lx - 4 - glowPulse, 22, 20 + glowPulse * 2, 12, "rgba(242, 201, 76, 0.25)");
      px(ctx, lx, 16, 12, 6, PALETTE.ink);
      px(ctx, lx + 1, 17, 10, 4, PALETTE.furBase);
      px(ctx, lx + 3, 22, 6, 3, PALETTE.sunYellow);
      px(ctx, lx + 4, 23, 4, 2, PALETTE.creamHi);
    }

    // Wooden cafe service counter (background y = 84..118)
    px(ctx, 68, 84, 108, 34, PALETTE.ink);
    px(ctx, 70, 86, 104, 5, PALETTE.furHi); // polished countertop
    px(ctx, 70, 91, 104, 25, PALETTE.pawDark);
    for (let x = 76; x < 170; x += 18) {
      px(ctx, x, 95, 12, 17, PALETTE.furSh);
    }

    // Glass pastry display case (right side of counter)
    px(ctx, 138, 60, 32, 26, PALETTE.ink);
    px(ctx, 140, 62, 28, 22, PALETTE.parkSky);
    px(ctx, 141, 63, 26, 20, PALETTE.creamHi);
    px(ctx, 140, 73, 28, 2, PALETTE.pawDark); // middle shelf
    // Tiny pixel pastries (croissants & berry tarts)
    px(ctx, 144, 68, 6, 4, PALETTE.furHi);
    px(ctx, 155, 68, 6, 4, PALETTE.sunYellow);
    px(ctx, 144, 78, 6, 4, PALETTE.coral);
    px(ctx, 146, 77, 2, 2, PALETTE.carRed);
    px(ctx, 155, 78, 7, 4, PALETTE.furBase);
    px(ctx, 142, 64, 2, 7, PALETTE.parkSky); // glass glint

    // Interactive Cocoa Machine (left/center on counter)
    const shakeX = cocoaShakeTimer > 0 ? Math.round(Math.sin(time * 42) * 1.5) : 0;
    const cmx = 96 + shakeX;
    const cmy = 54;
    if (isCocoaHovered) {
      px(ctx, cmx - 2, cmy - 2, 38, 36, "rgba(242, 201, 76, 0.4)");
    }
    px(ctx, cmx, cmy, 34, 32, PALETTE.ink);
    px(ctx, cmx + 2, cmy + 2, 30, 28, PALETTE.carRed);
    px(ctx, cmx + 2, cmy + 2, 30, 5, PALETTE.creamHi); // chrome top tray
    px(ctx, cmx + 5, cmy + 9, 24, 4, PALETTE.pawDark); // brew bar
    px(ctx, cmx + 8, cmy + 10, 3, 2, PALETTE.sunYellow); // warm indicator light
    px(ctx, cmx + 14, cmy + 10, 3, 2, PALETTE.tealHi);
    // Brew recess & waiting cocoa mug
    px(ctx, cmx + 6, cmy + 14, 22, 14, PALETTE.ink);
    px(ctx, cmx + 8, cmy + 15, 18, 12, PALETTE.creamSh);
    px(ctx, cmx + 15, cmy + 15, 4, 3, PALETTE.pawDark); // spout
    px(ctx, cmx + 13, cmy + 21, 8, 6, PALETTE.tealBase); // mug
    px(ctx, cmx + 14, cmy + 21, 6, 1, PALETTE.creamHi); // foam

    // Cozy checkered cafe floor
    px(ctx, 0, 118, STAGE_W, 42, PALETTE.creamHi);
    px(ctx, 0, 118, STAGE_W, 2, PALETTE.ink);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 15; col++) {
        if ((row + col) % 2 === 0) {
          px(ctx, col * 16, 120 + row * 10, 16, 10, PALETTE.creamSh);
        }
      }
    }
  }

  function drawXmasBackdrop(ctx, time, isTreeHovered, treeShakeTimer) {
    // Twilight winter sky (Ink + Wizard Purple glow)
    px(ctx, 0, 0, STAGE_W, 56, PALETTE.ink);
    px(ctx, 0, 56, STAGE_W, 38, PALETTE.wizardPurple);
    px(ctx, 0, 44, STAGE_W, 18, "rgba(107, 76, 165, 0.55)");

    // Crescent moon & twinkling winter stars
    px(ctx, 26, 16, 10, 10, PALETTE.sunYellow);
    px(ctx, 29, 15, 8, 8, PALETTE.ink);
    const starCoords = [
      [56, 18],
      [78, 28],
      [158, 16],
      [182, 26],
      [212, 18],
      [44, 36],
    ];
    starCoords.forEach(([sx, sy], idx) => {
      const bright = Math.floor(time * 3 + idx) % 2 === 0;
      px(ctx, sx, sy, 2, 2, bright ? PALETTE.creamHi : PALETTE.sunYellow);
    });

    // Twinkling overhead holiday string lights
    px(ctx, 0, 8, STAGE_W, 1, PALETTE.pawDark);
    const bulbColors = [PALETTE.sunYellow, PALETTE.carRed, PALETTE.tealHi, PALETTE.coral];
    for (let x = 10; x < STAGE_W; x += 18) {
      const sag = Math.round(Math.sin((x / STAGE_W) * Math.PI) * 5);
      const col = bulbColors[(Math.floor(x / 18) + Math.floor(time * 2)) % bulbColors.length];
      px(ctx, x, 9 + sag, 3, 3, col);
      px(ctx, x + 1, 10 + sag, 1, 1, PALETTE.creamHi);
    }

    // Snowy distant hills & snow-trimmed ground
    px(ctx, 0, 88, STAGE_W, 20, PALETTE.parkSky);
    px(ctx, 12, 82, 68, 10, PALETTE.creamHi);
    px(ctx, 152, 84, 78, 10, PALETTE.creamHi);

    px(ctx, 0, 106, STAGE_W, 54, PALETTE.creamHi);
    px(ctx, 0, 106, STAGE_W, 3, PALETTE.parkSky);
    // Cleared cozy twilight path
    px(ctx, 0, 124, STAGE_W, 22, PALETTE.creamSh);
    px(ctx, 0, 124, STAGE_W, 2, PALETTE.parkSky);
    px(ctx, 0, 144, STAGE_W, 2, PALETTE.parkSky);

    // Interactive Glowing Christmas Tree & Presents (center)
    const shakeX = treeShakeTimer > 0 ? Math.round(Math.sin(time * 44) * 2) : 0;
    const tx = 118 + shakeX;
    const ty = 22;

    px(ctx, 96, 113, 46, 6, "rgba(44, 27, 24, 0.25)");
    if (isTreeHovered) {
      px(ctx, tx - 24, ty, 52, 86, "rgba(242, 201, 76, 0.26)");
    }

    // Trunk
    px(ctx, tx - 4, ty + 74, 10, 18, PALETTE.ink);
    px(ctx, tx - 3, ty + 74, 8, 17, PALETTE.pawDark);

    // Tiered evergreen boughs + snow trim
    const tiers = [
      { y: ty + 10, w: 18, h: 16 },
      { y: ty + 24, w: 30, h: 18 },
      { y: ty + 40, w: 42, h: 20 },
      { y: ty + 56, w: 50, h: 20 },
    ];
    for (const tier of tiers) {
      const left = tx + 1 - Math.floor(tier.w / 2);
      px(ctx, left - 1, tier.y - 1, tier.w + 2, tier.h + 2, PALETTE.ink);
      px(ctx, left, tier.y, tier.w, tier.h, PALETTE.grassSh);
      px(ctx, left + 2, tier.y + 1, tier.w - 4, tier.h - 4, PALETTE.grassBase);
      px(ctx, left + 1, tier.y + tier.h - 2, tier.w - 2, 2, PALETTE.creamHi); // snow trim
    }

    // Glowing star topper
    const starGlow = Math.floor(time * 4) % 2 === 0;
    px(ctx, tx - 2, ty + 2, 6, 6, PALETTE.sunYellow);
    px(ctx, tx, ty, 2, 10, PALETTE.sunYellow);
    px(ctx, tx - 4, ty + 4, 10, 2, PALETTE.sunYellow);
    if (starGlow) {
      px(ctx, tx - 1, ty + 3, 4, 4, PALETTE.creamHi);
    }

    // Twinkling tree ornaments
    const ornaments = [
      [tx - 4, ty + 20, PALETTE.carRed],
      [tx + 5, ty + 30, PALETTE.sunYellow],
      [tx - 9, ty + 36, PALETTE.tealHi],
      [tx + 10, ty + 48, PALETTE.coral],
      [tx - 2, ty + 50, PALETTE.sunYellow],
      [tx - 14, ty + 62, PALETTE.carRed],
      [tx + 12, ty + 64, PALETTE.tealHi],
      [tx + 1, ty + 66, PALETTE.sunYellow],
    ];
    ornaments.forEach(([ox, oy, col], i) => {
      const twinkle = Math.floor(time * 4 + i) % 3 === 0;
      px(ctx, ox, oy, 3, 3, twinkle ? PALETTE.creamHi : col);
    });

    // Wrapped Presents under the tree
    // Red gift with gold ribbon
    px(ctx, tx - 18, ty + 78, 12, 12, PALETTE.ink);
    px(ctx, tx - 17, ty + 79, 10, 10, PALETTE.carRed);
    px(ctx, tx - 13, ty + 79, 2, 10, PALETTE.sunYellow);
    px(ctx, tx - 17, ty + 83, 10, 2, PALETTE.sunYellow);
    // Teal gift with coral bow
    px(ctx, tx + 8, ty + 80, 12, 10, PALETTE.ink);
    px(ctx, tx + 9, ty + 81, 10, 8, PALETTE.tealBase);
    px(ctx, tx + 13, ty + 81, 2, 8, PALETTE.coral);
    px(ctx, tx + 9, ty + 84, 10, 2, PALETTE.coral);

    // Gentle drifting snowfall
    for (let i = 0; i < 16; i++) {
      const sx = Math.round((i * 17 + Math.sin(time * 1.4 + i) * 6 + STAGE_W) % STAGE_W);
      const sy = Math.round((i * 13 + time * 14) % 124);
      px(ctx, sx, sy, 2, 2, PALETTE.creamHi);
    }
  }

  function drawAcornTree(ctx, isHovered, shakeTimer, time) {
    const shakeX = shakeTimer > 0 ? Math.round(Math.sin(time * 48) * 2.5) : 0;
    const tx = 114 + shakeX;
    const ty = 20;

    px(ctx, 98, 114, 48, 6, "rgba(44, 27, 24, 0.24)");

    if (isHovered) {
      px(ctx, tx - 22, ty + 2, 60, 52, "rgba(242, 201, 76, 0.35)");
    }

    px(ctx, tx + 1, ty + 46, 16, 51, PALETTE.ink);
    px(ctx, tx + 2, ty + 46, 14, 50, PALETTE.pawDark);
    px(ctx, tx + 4, ty + 48, 4, 46, PALETTE.furSh);
    px(ctx, tx - 2, ty + 90, 22, 6, PALETTE.pawDark);
    px(ctx, tx + 10, ty + 62, 3, 6, PALETTE.ink);

    px(ctx, tx - 19, ty + 15, 54, 34, PALETTE.ink);
    px(ctx, tx - 18, ty + 16, 52, 32, PALETTE.grassSh);
    px(ctx, tx - 14, ty + 6, 44, 38, PALETTE.grassBase);
    px(ctx, tx - 6, ty, 28, 14, PALETTE.grassBase);
    px(ctx, tx - 12, ty + 12, 16, 12, PALETTE.grassBase);
    px(ctx, tx + 10, ty + 10, 16, 12, PALETTE.grassBase);
    px(ctx, tx - 10, ty + 36, 40, 8, PALETTE.grassSh);

    const acornPositions = [
      [tx - 8, ty + 30],
      [tx + 18, ty + 28],
      [tx + 5, ty + 18],
    ];
    for (const [ax, ay] of acornPositions) {
      px(ctx, ax, ay, 4, 2, PALETTE.ink);
      px(ctx, ax + 1, ay + 2, 2, 3, PALETTE.furHi);
    }
  }

  // 64x36 Red Coupe/Roadster — Back-to-Front Cabin Pass for Unobstructed Milo Eyes
  // Order:
  //   1) Rear seat & cabin interior
  //   2) Milo's integer-snapped head + crisp 2x2 glossy eyes + equipped hat/shades + 2-frame waving paw
  //   3) Front A-pillar/roof trim (well ahead of Milo's eye band) & lower red chassis + wheels
  function drawPixelCar(ctx, x, y, isHovered, isMoving, time, equipped, honkSquashPx = 0) {
    const engineBounce = isMoving ? (Math.floor(time * 12) % 2 === 0 ? -1 : 0) : 0;
    const cx = Math.round(x);
    const cy = Math.round(y + engineBounce + honkSquashPx);
    const hatId = equipped && equipped.hat ? equipped.hat : null;
    const eyesId = equipped && equipped.eyes ? equipped.eyes : null;

    // Ground shadow
    px(ctx, cx + 4, Math.round(y) + 33, 56, 4, "rgba(44, 27, 24, 0.26)");

    if (isHovered) {
      px(ctx, cx - 2, cy + 1, 68, 35, "rgba(242, 201, 76, 0.42)");
    }

    // Exhaust puffs when cruising
    if (isMoving) {
      const pOff = Math.floor(time * 16) % 10;
      px(ctx, cx - 6 - pOff, cy + 25, 4, 4, PALETTE.creamHi);
      px(ctx, cx - 12 - pOff, cy + 22, 3, 3, PALETTE.creamSh);
    }

    // Helper: integer-snapped Milo head, unobstructed eyes, equipped hat/shades, & 2-frame waving paw
    const drawMiloDriver = () => {
      if (!isMoving) return;
      const mx = cx + 27;
      const my = cy + 5;
      const waveUp = Math.floor(time * 5.5) % 2 === 0;

      // Pointy ears behind hat
      px(ctx, mx, my - 3, 4, 4, PALETTE.ink);
      px(ctx, mx + 1, my - 2, 2, 3, PALETTE.furBase);
      px(ctx, mx + 1, my - 2, 2, 1, PALETTE.pawDark);

      px(ctx, mx + 8, my - 3, 4, 4, PALETTE.ink);
      px(ctx, mx + 9, my - 2, 2, 3, PALETTE.furBase);
      px(ctx, mx + 9, my - 2, 2, 1, PALETTE.pawDark);

      // Clean 12x11 head block (integer snapped)
      px(ctx, mx - 1, my, 14, 11, PALETTE.ink);
      px(ctx, mx, my + 1, 12, 9, PALETTE.furBase);
      px(ctx, mx + 1, my + 1, 10, 2, PALETTE.furHi);

      // Fluffy cream muzzle & cheeks
      px(ctx, mx, my + 7, 12, 4, PALETTE.creamHi);
      px(ctx, mx + 1, my + 10, 10, 1, PALETTE.creamSh);

      // Crisp, unobstructed 2x2 glossy eyes (eye band my+4..my+6 sits cleanly in open window!)
      if (eyesId === "eyes_sunglasses") {
        px(ctx, mx + 1, my + 4, 10, 3, PALETTE.ink);
        px(ctx, mx + 2, my + 4, 2, 1, PALETTE.tealHi);
        px(ctx, mx + 7, my + 4, 2, 1, PALETTE.tealHi);
      } else {
        // Left eye (2x2 ink + 1x1 cream catchlight)
        px(ctx, mx + 2, my + 4, 2, 2, PALETTE.ink);
        px(ctx, mx + 2, my + 4, 1, 1, PALETTE.creamHi);
        // Right eye (2x2 ink + 1x1 cream catchlight)
        px(ctx, mx + 8, my + 4, 2, 2, PALETTE.ink);
        px(ctx, mx + 8, my + 4, 1, 1, PALETTE.creamHi);
      }

      // Blush & cute nose
      px(ctx, mx + 1, my + 7, 2, 1, PALETTE.coral);
      px(ctx, mx + 9, my + 7, 2, 1, PALETTE.coral);
      px(ctx, mx + 5, my + 7, 2, 2, PALETTE.pawDark);

      // Equipped hat perched cleanly above Milo's brow (never covering eye band)
      if (hatId === "hat_cap") {
        px(ctx, mx + 2, my - 3, 8, 4, PALETTE.tealBase);
        px(ctx, mx + 3, my - 2, 6, 1, PALETTE.tealHi);
        px(ctx, mx + 5, my - 5, 2, 2, PALETTE.creamHi);
      } else if (hatId === "hat_wizard") {
        px(ctx, mx + 1, my - 1, 10, 2, PALETTE.wizardPurple);
        px(ctx, mx + 3, my - 4, 6, 3, PALETTE.wizardPurple);
        px(ctx, mx + 5, my - 6, 3, 2, PALETTE.wizardPurple);
        px(ctx, mx + 3, my - 1, 6, 1, PALETTE.sunYellow);
      } else if (hatId === "hat_explorer") {
        px(ctx, mx, my - 1, 12, 2, PALETTE.creamSh);
        px(ctx, mx + 2, my - 3, 8, 2, PALETTE.creamHi);
        px(ctx, mx + 2, my - 2, 8, 1, PALETTE.tealBase);
      } else if (hatId === "hat_barista") {
        px(ctx, mx + 2, my - 3, 8, 3, PALETTE.pawDark);
        px(ctx, mx + 2, my - 1, 10, 2, PALETTE.creamSh);
        px(ctx, mx + 5, my - 2, 2, 1, PALETTE.sunYellow);
      } else if (hatId === "hat_santa") {
        px(ctx, mx + 1, my - 1, 10, 2, PALETTE.creamHi);
        px(ctx, mx + 2, my - 4, 7, 3, PALETTE.carRed);
        px(ctx, mx + 8, my - 3, 3, 2, PALETTE.creamHi);
      }

      // 2-frame waving paw out the open coupe window (clear of face & eyes)
      const pawX = Math.round(waveUp ? cx + 41 : cx + 42);
      const pawY = Math.round(waveUp ? cy + 8 : cy + 11);
      px(ctx, pawX - 1, pawY - 1, 5, 6, PALETTE.ink);
      px(ctx, pawX, pawY, 3, 4, PALETTE.furHi);
      px(ctx, pawX, pawY, 3, 2, PALETTE.pawDark);
    };

    // If assets/props/car_red.png (64x36) is present:
    // Back-to-front pass -> interior/car PNG (open window cavity) -> Milo driver -> wheel hub flicker
    if (getSpriteEntry("car_red")) {
      if (isMoving) {
        // Subtle rear seat behind Milo inside the open window cavity
        px(ctx, cx + 26, cy + 10, 4, 5, PALETTE.pawDark);
      }
      drawSpriteFrame(ctx, "car_red", 0, cx, cy);
      drawMiloDriver();
      const wheelFrame = isMoving ? Math.floor(time * 12) % 2 : 0;
      if (!drawSpriteFrame(ctx, "car_wheel", wheelFrame, cx + 10, cy + 24)) {
        if (isMoving && wheelFrame === 1) {
          px(ctx, cx + 14, cy + 28, 2, 2, PALETTE.creamSh);
          px(ctx, cx + 48, cy + 28, 2, 2, PALETTE.creamSh);
        }
      } else {
        drawSpriteFrame(ctx, "car_wheel", wheelFrame, cx + 44, cy + 24);
      }
      return;
    }

    // PASS 1: Rear cabin back-wall, interior seat & open window sky backdrop
    px(ctx, cx + 11, cy + 2, 37, 15, PALETTE.ink);
    px(ctx, cx + 12, cy + 3, 35, 13, PALETTE.carRed);
    px(ctx, cx + 14, cy + 3, 31, 2, PALETTE.coral);
    // Rear window
    px(ctx, cx + 14, cy + 6, 9, 10, PALETTE.parkSky);
    px(ctx, cx + 15, cy + 7, 2, 3, PALETTE.creamHi);
    // Generous open driver window (cx+25..44, cy+5..16) with rear seat headrest behind Milo
    px(ctx, cx + 25, cy + 5, 19, 11, PALETTE.parkSky);
    px(ctx, cx + 25, cy + 11, 5, 5, PALETTE.pawDark); // rear seat cushion behind Milo

    // PASS 2: Milo's head + crisp unobstructed eyes + hat + 2-frame waving paw
    drawMiloDriver();

    // PASS 3: Front window pillar/frame (ahead of eye band!) & lower red coupe chassis
    px(ctx, cx + 44, cy + 4, 3, 12, PALETTE.carRed);
    px(ctx, cx + 47, cy + 4, 1, 12, PALETTE.ink);
    // Lower door & coupe body (64px wide)
    px(ctx, cx + 1, cy + 16, 62, 14, PALETTE.ink);
    px(ctx, cx + 2, cy + 17, 60, 12, PALETTE.carRed);
    px(ctx, cx + 2, cy + 22, 60, 3, PALETTE.creamHi);
    px(ctx, cx + 2, cy + 27, 60, 2, PALETTE.furSh);
    // Bumpers, headlight & taillight
    px(ctx, cx, cy + 24, 3, 4, PALETTE.creamSh);
    px(ctx, cx + 61, cy + 24, 3, 4, PALETTE.creamSh);
    px(ctx, cx + 59, cy + 18, 3, 4, PALETTE.sunYellow);
    px(ctx, cx + 2, cy + 18, 2, 4, PALETTE.coral);

    // Wheels (2-frame rotating hub flicker)
    const wheelSpin = isMoving && Math.floor(time * 14) % 2 === 0;
    const drawWheel = (wx) => {
      px(ctx, wx, cy + 25, 10, 10, PALETTE.ink);
      px(ctx, wx + 1, cy + 24, 8, 12, PALETTE.ink);
      px(ctx, wx + 3, cy + 27, 4, 6, PALETTE.creamHi);
      px(ctx, wx + (wheelSpin ? 4 : 3), cy + 29, 2, 2, PALETTE.pawDark);
    };
    drawWheel(cx + 10);
    drawWheel(cx + 44);
  }

  function drawBeepBubble(ctx, puff) {
    const x = Math.round(puff.x);
    const y = Math.round(puff.y);
    px(ctx, x, y, 25, 11, PALETTE.ink);
    px(ctx, x + 1, y + 1, 23, 9, PALETTE.creamHi);
    px(ctx, x - 2, y + 6, 3, 3, PALETTE.ink);
    px(ctx, x - 1, y + 7, 2, 1, PALETTE.creamHi);
    drawPixelText(ctx, "BEEP!", x + 3, y + 3, PALETTE.carRed);
  }

  function getLiveDriveCarRect() {
    const progress = Math.min(1, drive.timer / drive.duration);
    const carX = Math.round(getDriveCarX(progress));
    const carY = 94;
    return { x: carX - 4, y: carY - 4, w: 72, h: 46, carX, carY };
  }

  function drawDriveTransition(ctx, driveState, time) {
    const goingXmas = driveState.nextLocation === "xmas";
    px(ctx, 0, 0, STAGE_W, 74, goingXmas ? PALETTE.wizardPurple : PALETTE.parkSky);
    px(ctx, 0, 74, STAGE_W, 34, goingXmas ? PALETTE.creamHi : PALETTE.grassBase);

    const hillScroll = Math.floor(driveState.timer * 32);
    for (let i = 0; i < 5; i++) {
      const hx = ((i * 78 - hillScroll) % (STAGE_W + 78) + (STAGE_W + 78)) % (STAGE_W + 78) - 48;
      px(ctx, hx, 60, 54, 16, goingXmas ? PALETTE.parkSky : PALETTE.grassSh);
      px(ctx, hx + 10, 54, 34, 8, goingXmas ? PALETTE.creamHi : PALETTE.grassBase);
    }

    const treeScroll = Math.floor(driveState.timer * 58);
    for (let i = 0; i < 4; i++) {
      const tx = ((i * 86 - treeScroll) % (STAGE_W + 86) + (STAGE_W + 86)) % (STAGE_W + 86) - 24;
      px(ctx, tx + 6, 86, 4, 18, PALETTE.pawDark);
      px(ctx, tx, 72, 16, 16, PALETTE.grassSh);
      px(ctx, tx + 2, 68, 12, 14, PALETTE.grassBase);
    }

    px(ctx, 0, 106, STAGE_W, 34, PALETTE.pawDark);
    px(ctx, 0, 106, STAGE_W, 2, PALETTE.ink);
    px(ctx, 0, 108, STAGE_W, 3, PALETTE.creamSh);
    px(ctx, 0, 138, STAGE_W, 22, goingXmas ? PALETTE.creamHi : PALETTE.grassBase);

    const dashScroll = Math.floor(driveState.timer * 95);
    for (let i = 0; i < 10; i++) {
      const dx = ((i * 32 - dashScroll) % (STAGE_W + 32) + (STAGE_W + 32)) % (STAGE_W + 32) - 20;
      px(ctx, dx, 121, 14, 3, PALETTE.sunYellow);
    }

    const rect = getLiveDriveCarRect();
    const honkSquashPx = driveState.honkBounce > 0.11 ? 2 : driveState.honkBounce > 0 ? -1 : 0;
    drawPixelCar(ctx, rect.carX, rect.carY, hoveredTarget === "drive_car", true, time, save.equipped, honkSquashPx);

    for (const puff of beepPuffs) {
      ctx.globalAlpha = Math.max(0, Math.min(1, puff.life / 0.35));
      drawBeepBubble(ctx, puff);
    }
    ctx.globalAlpha = 1;
  }

  function drawCloset(ctx, isOpen, isHovered) {
    const x = 14;
    const y = 52;
    px(ctx, x - 2, 134, 52, 4, "rgba(44, 27, 24, 0.22)");
    if (isHovered) {
      px(ctx, x - 2, y - 2, 50, 86, "rgba(242, 201, 76, 0.45)");
    }
    px(ctx, x - 1, y - 3, 48, 88, PALETTE.ink);
    px(ctx, x, y, 46, 84, PALETTE.pawDark);
    px(ctx, x - 2, y - 2, 50, 5, PALETTE.furSh);
    px(ctx, x + 2, y + 4, 42, 76, PALETTE.pawDark);
    px(ctx, x + 3, y + 82, 6, 3, PALETTE.ink);
    px(ctx, x + 37, y + 82, 6, 3, PALETTE.ink);

    if (isOpen) {
      px(ctx, x + 4, y + 7, 38, 69, PALETTE.ink);
      px(ctx, x + 5, y + 16, 36, 2, PALETTE.creamSh);
      px(ctx, x + 9, y + 19, 8, 16, PALETTE.tealBase);
      px(ctx, x + 19, y + 19, 8, 18, PALETTE.sunYellow);
      px(ctx, x + 29, y + 19, 8, 15, PALETTE.furBase);
      px(ctx, x - 4, y + 6, 6, 70, PALETTE.furSh);
      px(ctx, x + 44, y + 6, 6, 70, PALETTE.furSh);
    } else {
      px(ctx, x + 4, y + 6, 18, 70, PALETTE.furSh);
      px(ctx, x + 24, y + 6, 18, 70, PALETTE.furSh);
      px(ctx, x + 6, y + 10, 14, 28, PALETTE.pawDark);
      px(ctx, x + 6, y + 42, 14, 28, PALETTE.pawDark);
      px(ctx, x + 26, y + 10, 14, 28, PALETTE.pawDark);
      px(ctx, x + 26, y + 42, 14, 28, PALETTE.pawDark);
      px(ctx, x + 19, y + 40, 2, 3, PALETTE.sunYellow);
      px(ctx, x + 25, y + 40, 2, 3, PALETTE.sunYellow);
    }
  }

  function drawCapsuleMachine(ctx, loc, remainingCount, credits, isHovered, isDispensing, time) {
    const x = 180;
    const y = 46;
    px(ctx, x - 2, 134, 50, 4, "rgba(44, 27, 24, 0.22)");
    if (isHovered) {
      px(ctx, x - 2, y - 2, 50, 92, "rgba(87, 177, 180, 0.45)");
    }

    px(ctx, x + 1, y + 35, 44, 54, PALETTE.ink);
    px(ctx, x + 2, y + 36, 42, 52, loc.machineBody);
    px(ctx, x + 4, y + 38, 4, 46, loc.machineBodyHi);
    px(ctx, x, y + 84, 46, 5, loc.machineTrim);

    px(ctx, x + 9, y - 1, 28, 6, PALETTE.ink);
    px(ctx, x + 10, y, 26, 4, loc.machineCap);
    px(ctx, x + 18, y - 3, 10, 3, PALETTE.sunYellow);

    px(ctx, x + 4, y + 3, 38, 34, PALETTE.ink);
    px(ctx, x + 5, y + 4, 36, 31, PALETTE.parkSky);
    px(ctx, x + 6, y + 6, 34, 28, PALETTE.creamHi);
    px(ctx, x + 3, y + 34, 40, 3, loc.machineTrim);

    const wobble = isDispensing ? Math.round(Math.sin(time * 28) * 1.5) : 0;
    for (let i = 0; i < Math.min(remainingCount, DOME_CAPSULE_SLOTS.length); i++) {
      const slot = DOME_CAPSULE_SLOTS[i];
      const [topCol, botCol] = CAPSULE_COLORS[i % CAPSULE_COLORS.length];
      const cx = slot.x + (i % 2 === 0 ? wobble : -wobble);
      const cy = slot.y;
      px(ctx, cx, cy, 8, 4, topCol);
      px(ctx, cx + 1, cy - 1, 6, 1, topCol);
      px(ctx, cx, cy + 4, 8, 3, botCol);
      px(ctx, cx + 1, cy + 7, 6, 1, PALETTE.creamSh);
      px(ctx, cx, cy + 3, 8, 1, PALETTE.ink);
      px(ctx, cx + 2, cy + 1, 2, 1, PALETTE.sunYellow);
    }

    px(ctx, x + 7, y + 8, 2, 14, PALETTE.creamHi);
    px(ctx, x + 9, y + 7, 2, 5, PALETTE.sunYellow);

    px(ctx, x + 6, y + 40, 34, 11, PALETTE.ink);
    const label = remainingCount > 0 ? `CAPS:${remainingCount}` : "DONE!";
    const labelColor = remainingCount > 0 ? PALETTE.tealHi : PALETTE.sunYellow;
    const textWidth = label.length * 4 - 1;
    drawPixelText(ctx, label, x + 23 - Math.floor(textWidth / 2), y + 43, labelColor);

    px(ctx, x + 16, y + 53, 14, 14, PALETTE.ink);
    px(ctx, x + 17, y + 54, 12, 12, PALETTE.creamHi);
    px(ctx, x + 18, y + 55, 10, 10, PALETTE.creamSh);
    if (isDispensing && Math.floor(time * 12) % 2 === 0) {
      px(ctx, x + 22, y + 55, 2, 10, loc.machineCap);
    } else {
      px(ctx, x + 18, y + 59, 10, 2, loc.machineCap);
    }

    px(ctx, x + 15, y + 70, 16, 11, PALETTE.ink);
    px(ctx, x + 17, y + 72, 12, 7, PALETTE.pawDark);

    if (credits > 0 && remainingCount > 0 && Math.floor(time * 3) % 2 === 0) {
      px(ctx, x + 36, y + 1, 3, 1, PALETTE.sunYellow);
      px(ctx, x + 37, y, 1, 3, PALETTE.sunYellow);
    }
  }

  // --------------------------------------------------------------------------
  // 8. Application State, FSM & Controllers
  // --------------------------------------------------------------------------
  const dom = {
    canvas: document.getElementById("stage"),
    statusPill: document.getElementById("status-pill"),
    emoteBar: document.getElementById("emote-bar"),
    creditBadge: document.getElementById("credit-badge"),
    btnMute: document.getElementById("btn-mute"),
    btnSave: document.getElementById("btn-save"),
    btnCloset: document.getElementById("btn-closet"),
    btnDrive: document.getElementById("btn-drive"),
    btnTask: document.getElementById("btn-task"),
    btnGacha: document.getElementById("btn-gacha"),
    modalCloset: document.getElementById("modal-closet"),
    closetGrid: document.getElementById("closet-grid"),
    modalMap: document.getElementById("modal-map"),
    mapGrid: document.getElementById("map-grid"),
    modalTask: document.getElementById("modal-task"),
    taskTitle: document.getElementById("task-title"),
    taskPrompt: document.getElementById("task-prompt"),
    taskOptions: document.getElementById("task-options"),
    taskFeedback: document.getElementById("task-feedback"),
    modalCapsule: document.getElementById("modal-capsule"),
    capsuleTitle: document.getElementById("capsule-title"),
    capsulePreview: document.getElementById("capsule-preview"),
    capsuleDesc: document.getElementById("capsule-desc"),
    capsuleLeft: document.getElementById("capsule-left"),
    btnCapsuleOk: document.getElementById("btn-capsule-ok"),
    modalSave: document.getElementById("modal-save"),
    saveCode: document.getElementById("save-code"),
    importCode: document.getElementById("import-code"),
    btnCopyCode: document.getElementById("btn-copy-code"),
    btnDownloadJson: document.getElementById("btn-download-json"),
    btnImportCode: document.getElementById("btn-import-code"),
    btnResetSave: document.getElementById("btn-reset-save"),
    saveMsg: document.getElementById("save-msg"),
  };

  const ctx = dom.canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  let save = loadSave();
  persistSave(save);

  const sfx = new FoxAudio(save.muted);

  function activeLocation() {
    const loc = LOCATIONS[save.location];
    return loc && loc.active !== false ? loc : LOCATIONS[DEFAULT_LOCATION];
  }

  const fsm = {
    state: "IDLE",
    targetX: 120,
    pendingAction: null,
    emoteId: null,
    timer: 0,
    duration: 0,
    stepTimer: 0,
  };

  const drive = {
    nextLocation: null,
    timer: 0,
    duration: DRIVE_DURATION,
    swapped: false,
    honkBounce: 0,
  };

  const fox = {
    x: activeLocation().arriveX || 120,
    facing: 1,
    speed: 62,
  };

  let activeModalId = null;
  let hoveredTarget = null;
  let propShakeTimer = 0;
  let particles = [];
  let beepPuffs = [];
  let taskQueue = [];
  let currentTask = null;
  let taskSolved = false;
  let taskAutoCloseTimer = null;
  let resetConfirmTimer = null;
  let resetArmed = false;

  function setStatus(text) {
    dom.statusPill.textContent = text;
  }

  function spawnConfetti(x, y, count = 20) {
    const palette = [
      PALETTE.furBase,
      PALETTE.tealBase,
      PALETTE.sunYellow,
      PALETTE.coral,
      PALETTE.creamHi,
      PALETTE.wizardPurple,
    ];
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const speed = 28 + Math.random() * 58;
      particles.push({
        kind: "confetti",
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        size: Math.random() > 0.45 ? 3 : 2,
        color: palette[i % palette.length],
        life: 0.9 + Math.random() * 0.65,
        gravity: 125,
      });
    }
  }

  function spawnTreeDrops() {
    const leafColors = [PALETTE.grassBase, PALETTE.grassSh, PALETTE.sunYellow, PALETTE.furBase];
    for (let i = 0; i < 12; i++) {
      particles.push({
        kind: "leaf",
        x: 100 + Math.random() * 44,
        y: 34 + Math.random() * 24,
        vx: (Math.random() - 0.5) * 26,
        vy: 14 + Math.random() * 16,
        size: 3,
        color: leafColors[i % leafColors.length],
        life: 1.1 + Math.random() * 0.55,
        gravity: 28,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 2; i++) {
      particles.push({
        kind: "acorn",
        x: 108 + i * 24 + (Math.random() - 0.5) * 8,
        y: 48,
        vx: (Math.random() - 0.5) * 16,
        vy: -12,
        size: 4,
        color: PALETTE.pawDark,
        life: 1.3,
        gravity: 165,
      });
    }
  }

  function spawnSteamPuffs() {
    for (let i = 0; i < 10; i++) {
      particles.push({
        kind: "steam",
        x: 108 + (Math.random() - 0.5) * 14,
        y: 66 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 14,
        vy: -22 - Math.random() * 18,
        size: Math.random() > 0.4 ? 4 : 3,
        color: i % 3 === 0 ? PALETTE.sunYellow : PALETTE.creamHi,
        life: 0.9 + Math.random() * 0.45,
        gravity: -8,
      });
    }
  }

  function spawnHolidaySparkles() {
    const colors = [PALETTE.sunYellow, PALETTE.creamHi, PALETTE.carRed, PALETTE.tealHi, PALETTE.coral];
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 42;
      particles.push({
        kind: "sparkle",
        x: 118 + (Math.random() - 0.5) * 26,
        y: 60 + (Math.random() - 0.5) * 32,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        size: Math.random() > 0.5 ? 3 : 2,
        color: colors[i % colors.length],
        life: 0.75 + Math.random() * 0.55,
        gravity: 22,
      });
    }
  }

  function triggerDriveHonk(carRect) {
    sfx.honk();
    drive.honkBounce = 0.22;
    beepPuffs.push({
      x: Math.min(STAGE_W - 28, Math.max(4, carRect.carX + 58)),
      y: carRect.carY + 4,
      vx: 14,
      vy: -24,
      life: 0.85,
    });
    const dest = LOCATIONS[drive.nextLocation];
    setStatus(`Beep-beep! Milo waves on the way to ${dest ? dest.title : "the next spot"}!`);
  }

  function isHardLocked() {
    return (
      fsm.state === "TASK_MODAL" ||
      fsm.state === "CAPSULE_OPEN" ||
      fsm.state === "DRIVE_TO" ||
      activeModalId === "modal-save" ||
      activeModalId === "modal-task" ||
      activeModalId === "modal-capsule"
    );
  }

  function isStageBlocked() {
    return isHardLocked() || fsm.state === "DRESSING" || activeModalId !== null;
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    activeModalId = modalId;
    el.classList.remove("hidden");
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return false;
    if (el.classList.contains("hidden")) return false;
    el.classList.add("hidden");

    if (activeModalId === modalId) {
      activeModalId = null;
    }

    if (modalId === "modal-task") {
      clearTaskAutoClose();
      if (fsm.state === "TASK_MODAL") {
        fsm.state = "IDLE";
      }
    } else if (modalId === "modal-capsule") {
      if (fsm.state === "CAPSULE_OPEN") {
        fsm.state = "IDLE";
      }
    } else if (modalId === "modal-closet") {
      if (fsm.state === "DRESSING") {
        fsm.state = "IDLE";
      }
    } else if (modalId === "modal-save") {
      disarmReset();
    }

    return true;
  }

  function closeActiveModal() {
    if (!activeModalId) return false;
    return closeModal(activeModalId);
  }

  function clearTaskAutoClose() {
    if (taskAutoCloseTimer !== null) {
      clearTimeout(taskAutoCloseTimer);
      taskAutoCloseTimer = null;
    }
  }

  // --------------------------------------------------------------------------
  // 9. UI Rendering (Emotes, Credits, Mute, Closet, Map, Tasks, Capsule, Save)
  // --------------------------------------------------------------------------
  function syncHud() {
    dom.creditBadge.textContent = String(save.credits);
    dom.btnMute.textContent = save.muted ? "🔇" : "🔊";
    dom.btnMute.classList.toggle("muted", save.muted);
    dom.btnMute.setAttribute("aria-pressed", String(save.muted));
    renderEmoteBar();
  }

  function renderEmoteBar() {
    dom.emoteBar.innerHTML = "";
    const owned = new Set(save.unlockedEmotes);
    for (const id of Object.keys(CATALOG.emotes)) {
      const emote = CATALOG.emotes[id];
      const isOwned = owned.has(id);
      // Hide unowned emotes from inactive seasonal machines so off-season UI stays clean
      if (!isOwned && emote.machine !== "starter" && !isLocationActive(emote.machine)) {
        continue;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emote-btn";

      if (isOwned) {
        btn.textContent = `${emote.icon} ${emote.name}`;
        btn.dataset.emote = id;
        if (fsm.state === "EMOTE" && fsm.emoteId === id) {
          btn.classList.add("active");
        }
        btn.addEventListener("click", () => {
          sfx.unlock();
          triggerEmote(id);
        });
      } else {
        const locTitle = LOCATIONS[emote.machine] ? LOCATIONS[emote.machine].title : "Capsule";
        btn.classList.add("locked");
        btn.textContent = "🔒 ???";
        btn.disabled = true;
        btn.title = `Find in the ${locTitle} Capsule Machine!`;
      }
      dom.emoteBar.appendChild(btn);
    }
  }

  function renderClosetGrid() {
    dom.closetGrid.innerHTML = "";
    const owned = new Set(save.unlockedOutfits);

    for (const id of Object.keys(CATALOG.outfits)) {
      const item = CATALOG.outfits[id];
      const isOwned = owned.has(id);
      if (!isOwned && item.machine !== "starter" && !isLocationActive(item.machine)) {
        continue;
      }

      const isWearing = save.equipped[item.slot] === id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "closet-item";

      if (isOwned) {
        if (isWearing) btn.classList.add("equipped");
        btn.appendChild(createOutfitPreviewCanvas(id));

        const nameEl = document.createElement("span");
        nameEl.className = "closet-name";
        nameEl.textContent = item.name;
        btn.appendChild(nameEl);

        const tagEl = document.createElement("span");
        tagEl.className = "closet-tag";
        tagEl.textContent = isWearing ? "Wearing ✓" : item.slotLabel;
        btn.appendChild(tagEl);

        btn.addEventListener("click", () => {
          sfx.unlock();
          toggleOutfit(id);
        });
      } else {
        const locTitle = LOCATIONS[item.machine] ? LOCATIONS[item.machine].title : "Capsule";
        btn.classList.add("locked");
        btn.disabled = true;

        const mystery = document.createElement("span");
        mystery.style.fontSize = "1.7rem";
        mystery.textContent = "🎁";
        btn.appendChild(mystery);

        const nameEl = document.createElement("span");
        nameEl.className = "closet-name";
        nameEl.textContent = `${locTitle} Prize`;
        btn.appendChild(nameEl);

        const tagEl = document.createElement("span");
        tagEl.className = "closet-tag";
        tagEl.textContent = item.slotLabel;
        btn.appendChild(tagEl);
      }

      dom.closetGrid.appendChild(btn);
    }
  }

  function renderMapGrid() {
    dom.mapGrid.innerHTML = "";
    for (const loc of getActiveLocations()) {
      const remaining = getRemainingCapsules(save, loc.id).length;
      const isHere = save.location === loc.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = isHere ? "map-card current" : "map-card";
      btn.dataset.location = loc.id;

      const iconEl = document.createElement("span");
      iconEl.className = "map-icon";
      iconEl.textContent = loc.icon;
      btn.appendChild(iconEl);

      const titleEl = document.createElement("span");
      titleEl.className = "map-title";
      titleEl.textContent = loc.title;
      btn.appendChild(titleEl);

      const subEl = document.createElement("span");
      subEl.className = "map-sub";
      subEl.textContent = loc.subtitle;
      btn.appendChild(subEl);

      const badges = document.createElement("span");
      badges.className = "map-badges";

      const capPill = document.createElement("span");
      capPill.className = remaining > 0 ? "map-pill" : "map-pill done";
      capPill.textContent = remaining > 0 ? `${remaining} left` : "DONE!";
      badges.appendChild(capPill);

      if (loc.seasonal) {
        const seasonPill = document.createElement("span");
        seasonPill.className = "map-pill seasonal";
        seasonPill.textContent = "✨ Seasonal";
        badges.appendChild(seasonPill);
      }

      if (isHere) {
        const herePill = document.createElement("span");
        herePill.className = "map-pill here";
        herePill.textContent = "Here now";
        badges.appendChild(herePill);
      }

      btn.appendChild(badges);

      btn.addEventListener("click", () => {
        sfx.unlock();
        selectDestination(loc.id);
      });

      dom.mapGrid.appendChild(btn);
    }
  }

  function toggleOutfit(outfitId) {
    const item = CATALOG.outfits[outfitId];
    if (!item || !save.unlockedOutfits.includes(outfitId)) return;

    const alreadyOn = save.equipped[item.slot] === outfitId;
    save.equipped[item.slot] = alreadyOn ? null : outfitId;
    persistSave(save);
    sfx.boop();
    spawnConfetti(fox.x, GROUND_Y - 28, alreadyOn ? 6 : 14);
    setStatus(alreadyOn ? `Milo took off ${item.name}.` : `Milo put on ${item.name}!`);
    renderClosetGrid();
  }

  // --------------------------------------------------------------------------
  // 10. FSM Actions
  // --------------------------------------------------------------------------
  function walkTo(targetX, pendingAction = null) {
    if (isStageBlocked()) return;
    const clampedX = Math.max(58, Math.min(182, targetX));
    const dist = Math.abs(clampedX - fox.x);

    if (dist <= 3) {
      fox.x = clampedX;
      if (pendingAction) {
        completeArrivalAction(pendingAction);
      } else {
        fsm.state = "IDLE";
      }
      return;
    }

    fsm.state = "WALK_TO";
    fsm.targetX = clampedX;
    fsm.pendingAction = pendingAction;
    fsm.emoteId = null;
    fsm.stepTimer = 0.08;
    fox.facing = clampedX >= fox.x ? 1 : -1;
    renderEmoteBar();
  }

  function openClosetDirect() {
    fsm.state = "DRESSING";
    sfx.boop();
    renderClosetGrid();
    openModal("modal-closet");
    setStatus("Pick cozy outfits for Milo!");
  }

  function openMapModal() {
    if (isStageBlocked()) return;
    sfx.boop();
    renderMapGrid();
    setStatus("Pick where Milo should drive next!");
    openModal("modal-map");
  }

  function selectDestination(nextLocationId) {
    const targetLoc = LOCATIONS[nextLocationId];
    if (!targetLoc || !isLocationActive(nextLocationId)) return;
    closeModal("modal-map");

    if (nextLocationId === save.location) {
      sfx.boop();
      setStatus(`Milo is already at ${targetLoc.title}!`);
      return;
    }

    startDriveTo(nextLocationId);
  }

  function startDriveTo(nextLocationId) {
    if (isHardLocked()) return;
    const targetLoc = LOCATIONS[nextLocationId];
    if (!targetLoc || !isLocationActive(nextLocationId)) return;

    fsm.state = "DRIVE_TO";
    fsm.pendingAction = null;
    fsm.emoteId = null;
    hoveredTarget = null;
    particles = [];
    beepPuffs = [];

    drive.nextLocation = nextLocationId;
    drive.timer = 0;
    drive.duration = DRIVE_DURATION;
    drive.swapped = false;
    drive.honkBounce = 0;

    sfx.honk();
    setStatus(`Beep-beep! Tap Milo's car to honk on the way to ${targetLoc.title}!`);
    renderEmoteBar();
  }

  function completeArrivalAction(action) {
    if (action === "closet") {
      fox.facing = -1;
      openClosetDirect();
    } else if (action === "map") {
      fox.facing = -1;
      fsm.state = "IDLE";
      openMapModal();
    } else if (action === "capsule") {
      fox.facing = 1;
      attemptOpenCapsule();
    } else {
      fsm.state = "IDLE";
    }
  }

  function triggerEmote(emoteId) {
    if (isStageBlocked()) return;
    const emote = CATALOG.emotes[emoteId];
    if (!emote || !save.unlockedEmotes.includes(emoteId)) return;

    fsm.state = "EMOTE";
    fsm.emoteId = emoteId;
    fsm.pendingAction = null;
    fsm.timer = 0;
    fsm.duration = emote.duration;

    if (emoteId === "jingle") {
      sfx.jingle();
    } else if (emoteId === "sip") {
      sfx.steam();
    } else {
      sfx.play(emoteId === "hop" || emoteId === "spin" ? "boing" : "boop");
    }

    if (emoteId === "spin" || emoteId === "robot" || emoteId === "clap" || emoteId === "jingle") {
      spawnConfetti(fox.x, GROUND_Y - 30, 12);
    }
    setStatus(`Milo does ${emote.name}! ${emote.icon}`);
    renderEmoteBar();
  }

  function boopFox() {
    if (isStageBlocked()) return;
    fsm.state = "REACT";
    fsm.emoteId = null;
    fsm.pendingAction = null;
    fsm.timer = 0;
    fsm.duration = 0.85;
    sfx.boop();
    spawnConfetti(fox.x, GROUND_Y - 32, 16);
    setStatus(BOOP_LINES[Math.floor(Math.random() * BOOP_LINES.length)]);
    renderEmoteBar();
  }

  function triggerBonusInteractable(kind) {
    if (isStageBlocked()) return;
    propShakeTimer = 0.6;
    fsm.state = "REACT";
    fsm.emoteId = null;
    fsm.pendingAction = null;
    fsm.timer = 0;
    fsm.duration = 0.75;

    if (kind === "tree") {
      sfx.rustle();
      spawnTreeDrops();
      setStatus(TREE_LINES[Math.floor(Math.random() * TREE_LINES.length)]);
    } else if (kind === "cocoa") {
      sfx.steam();
      spawnSteamPuffs();
      setStatus(COCOA_LINES[Math.floor(Math.random() * COCOA_LINES.length)]);
    } else if (kind === "xmas_tree") {
      sfx.jingle();
      spawnHolidaySparkles();
      setStatus(XMAS_LINES[Math.floor(Math.random() * XMAS_LINES.length)]);
    }
    renderEmoteBar();
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function drawNextTask() {
    if (taskQueue.length === 0) {
      taskQueue = shuffleArray(TASKS);
    }
    return taskQueue.pop();
  }

  function openTaskModal() {
    if (isStageBlocked()) return;
    clearTaskAutoClose();
    fsm.state = "TASK_MODAL";
    fsm.pendingAction = null;
    fsm.emoteId = null;
    taskSolved = false;
    currentTask = drawNextTask();

    dom.taskTitle.textContent = currentTask.title;
    dom.taskPrompt.textContent = currentTask.prompt;
    dom.taskFeedback.textContent = "Tap the answer to earn +1 Capsule Token!";
    dom.taskFeedback.className = "task-feedback gentle";
    dom.taskOptions.innerHTML = "";

    const choices = shuffleArray(currentTask.options);
    for (const choice of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "task-opt-btn";
      btn.textContent = choice;
      btn.addEventListener("click", () => {
        sfx.unlock();
        handleTaskAnswer(btn, choice);
      });
      dom.taskOptions.appendChild(btn);
    }

    sfx.boop();
    openModal("modal-task");
    renderEmoteBar();
  }

  function handleTaskAnswer(btn, choice) {
    if (taskSolved || !currentTask) return;

    if (choice === currentTask.answer) {
      taskSolved = true;
      btn.classList.add("correct");
      const allBtns = dom.taskOptions.querySelectorAll("button");
      allBtns.forEach((b) => {
        b.disabled = true;
      });

      save.credits = Math.min(999, save.credits + 1);
      save.tasksDone += 1;
      persistSave(save);
      syncHud();

      sfx.win();
      spawnConfetti(fox.x, GROUND_Y - 32, 26);
      dom.taskFeedback.textContent = "Yay! Milo earned +1 Capsule Token! 🎉";
      dom.taskFeedback.className = "task-feedback";
      setStatus(`Awesome job! Milo now has ${save.credits} capsule token${save.credits === 1 ? "" : "s"}!`);

      clearTaskAutoClose();
      taskAutoCloseTimer = setTimeout(() => {
        taskAutoCloseTimer = null;
        closeModal("modal-task");
      }, 950);
    } else {
      btn.classList.remove("tried");
      void btn.offsetWidth;
      btn.classList.add("tried");
      sfx.nope();
      dom.taskFeedback.textContent =
        GENTLE_RETRIES[Math.floor(Math.random() * GENTLE_RETRIES.length)];
      dom.taskFeedback.className = "task-feedback gentle";
    }
  }

  function attemptOpenCapsule() {
    if (isHardLocked()) return;
    const loc = activeLocation();
    const remaining = getRemainingCapsules(save, loc.id);

    if (remaining.length === 0) {
      fsm.state = "REACT";
      fsm.timer = 0;
      fsm.duration = 0.9;
      sfx.win();
      spawnConfetti(202, 74, 24);
      const otherLoc = findNextLocationWithCapsules(save, loc.id);
      if (otherLoc) {
        setStatus(`Empty! Hop in the car to visit ${otherLoc.title}!`);
      } else {
        setStatus("All done here! Milo collected every capsule everywhere!");
      }
      return;
    }

    if (save.credits < 1) {
      fsm.state = "REACT";
      fsm.timer = 0;
      fsm.duration = 0.65;
      sfx.nope();
      setStatus("Need 1 token! Tap Task Card to earn a Capsule Token.");
      return;
    }

    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    save.credits = Math.max(0, save.credits - 1);

    if (pick.kind === "outfit") {
      save.unlockedOutfits.push(pick.id);
      save.equipped[pick.item.slot] = pick.id;
    } else {
      save.unlockedEmotes.push(pick.id);
    }

    save = sanitizeSave(save);
    persistSave(save);
    syncHud();

    const leftAfter = getRemainingCapsules(save, loc.id).length;
    const otherLoc = leftAfter === 0 ? findNextLocationWithCapsules(save, loc.id) : null;

    fsm.state = "CAPSULE_OPEN";
    fsm.pendingAction = null;
    fsm.emoteId = null;
    fsm.timer = 0;
    fsm.duration = 1.4;

    sfx.win();
    spawnConfetti(202, 70, 32);
    spawnConfetti(fox.x, GROUND_Y - 30, 22);

    dom.capsuleTitle.textContent =
      pick.kind === "outfit" ? `New Outfit: ${pick.item.name}!` : `New Move: ${pick.item.name}!`;
    dom.capsulePreview.innerHTML = "";
    if (pick.kind === "outfit") {
      dom.capsulePreview.appendChild(createOutfitPreviewCanvas(pick.id));
    } else {
      const iconEl = document.createElement("span");
      iconEl.className = "capsule-emoji";
      iconEl.textContent = pick.item.icon;
      dom.capsulePreview.appendChild(iconEl);
    }

    dom.capsuleDesc.textContent =
      pick.kind === "outfit"
        ? `${pick.item.desc} Milo put it right on!`
        : `${pick.item.desc} Try it on Milo's emote bar!`;
    dom.capsuleLeft.textContent =
      leftAfter > 0
        ? `${leftAfter} capsule${leftAfter === 1 ? "" : "s"} left at ${loc.title}.`
        : otherLoc
          ? `DONE at ${loc.title}! Drive to ${otherLoc.title} for more prizes!`
          : "DONE! Milo collected every single capsule everywhere!";

    setStatus(`${loc.title} capsule opened: ${pick.item.name}!`);
    openModal("modal-capsule");
  }

  // --------------------------------------------------------------------------
  // 11. Save / Transfer Modal Controls
  // --------------------------------------------------------------------------
  function openSaveModal() {
    if (isHardLocked()) return;
    if (activeModalId && activeModalId !== "modal-save") {
      closeModal(activeModalId);
    }
    dom.saveCode.value = encodeSaveCode(save);
    dom.importCode.value = "";
    dom.saveMsg.textContent = "";
    dom.saveMsg.className = "task-feedback";
    disarmReset();
    sfx.boop();
    openModal("modal-save");
  }

  function disarmReset() {
    resetArmed = false;
    if (resetConfirmTimer !== null) {
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = null;
    }
    dom.btnResetSave.textContent = "Reset";
  }

  async function copySaveCode() {
    const code = encodeSaveCode(save);
    dom.saveCode.value = code;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        dom.saveCode.focus();
        dom.saveCode.select();
        document.execCommand("copy");
      }
      sfx.boop();
      dom.saveMsg.textContent = "Save code copied!";
      dom.saveMsg.className = "task-feedback";
    } catch (_) {
      dom.saveCode.focus();
      dom.saveCode.select();
      dom.saveMsg.textContent = "Code selected — press Ctrl+C / Copy!";
      dom.saveMsg.className = "task-feedback gentle";
    }
  }

  function downloadSaveJson() {
    const clean = sanitizeSave(save);
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "milo-sandbox-save.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    sfx.boop();
    dom.saveMsg.textContent = "Downloaded milo-sandbox-save.json!";
    dom.saveMsg.className = "task-feedback";
  }

  function handleImportCode() {
    const decoded = decodeSaveCode(dom.importCode.value);
    if (!decoded.ok) {
      sfx.nope();
      dom.saveMsg.textContent = decoded.error;
      dom.saveMsg.className = "task-feedback gentle";
      return;
    }

    save = mergeSaves(save, decoded.save);
    sfx.setMuted(save.muted);
    persistSave(save);
    fox.x = activeLocation().arriveX;
    syncHud();
    dom.saveCode.value = encodeSaveCode(save);
    dom.importCode.value = "";
    sfx.win();
    spawnConfetti(fox.x, GROUND_Y - 30, 22);
    dom.saveMsg.textContent = "Milo's save loaded & merged!";
    dom.saveMsg.className = "task-feedback";
    setStatus(`Welcome back! Milo is at ${activeLocation().title}.`);
  }

  function handleResetClick() {
    if (!resetArmed) {
      resetArmed = true;
      dom.btnResetSave.textContent = "Tap Again";
      dom.saveMsg.textContent = "Tap 'Tap Again' to start a fresh save for Milo.";
      dom.saveMsg.className = "task-feedback gentle";
      resetConfirmTimer = setTimeout(() => {
        disarmReset();
      }, 4500);
      return;
    }

    disarmReset();
    save = createDefaultSave();
    sfx.setMuted(save.muted);
    persistSave(save);
    fox.x = activeLocation().arriveX;
    syncHud();
    dom.saveCode.value = encodeSaveCode(save);
    dom.importCode.value = "";
    sfx.boop();
    dom.saveMsg.textContent = "Fresh save started for Milo with 1 free capsule token!";
    dom.saveMsg.className = "task-feedback";
    setStatus(activeLocation().prompt);
  }

  // --------------------------------------------------------------------------
  // 12. Pointer, Canvas Hit-Testing & Keyboard Handlers
  // --------------------------------------------------------------------------
  function clientToLogical(clientX, clientY) {
    const rect = dom.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 120, y: 120 };
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_W,
      y: ((clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  function inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function hitTestStage(pt) {
    const loc = activeLocation();
    const foxBox = { x: fox.x - 20, y: GROUND_Y - 44, w: 40, h: 46 };
    if (inRect(pt, foxBox)) return "fox";
    if (loc.leftZone && inRect(pt, loc.leftZone)) return loc.leftZone.kind;
    if (loc.rightZone && inRect(pt, loc.rightZone)) return loc.rightZone.kind;
    if (loc.bonusZone && inRect(pt, loc.bonusZone)) return loc.bonusZone.kind;
    return "floor";
  }

  dom.canvas.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    const pt = clientToLogical(e.clientX, e.clientY);

    if (fsm.state === "DRIVE_TO") {
      const carRect = getLiveDriveCarRect();
      if (inRect(pt, carRect)) {
        triggerDriveHonk(carRect);
      }
      return;
    }

    if (isStageBlocked()) return;
    const loc = activeLocation();
    const hit = hitTestStage(pt);

    if (hit === "fox") {
      boopFox();
    } else if (hit === "closet") {
      setStatus("Milo is walking to the closet...");
      walkTo(loc.leftZone.standX, "closet");
    } else if (hit === "car") {
      setStatus("Milo is hopping over to the car...");
      walkTo(loc.leftZone.standX, "map");
    } else if (hit === "gacha") {
      setStatus("Milo is walking to the capsule machine...");
      walkTo(loc.rightZone.standX, "capsule");
    } else if (hit === "tree" || hit === "cocoa" || hit === "xmas_tree") {
      triggerBonusInteractable(hit);
    } else {
      walkTo(pt.x, null);
    }
  });

  dom.canvas.addEventListener("pointermove", (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);
    if (fsm.state === "DRIVE_TO") {
      hoveredTarget = inRect(pt, getLiveDriveCarRect()) ? "drive_car" : null;
      return;
    }
    if (isStageBlocked()) {
      hoveredTarget = null;
      return;
    }
    const hit = hitTestStage(pt);
    hoveredTarget = hit === "floor" ? null : hit;
  });

  dom.canvas.addEventListener("pointerleave", () => {
    hoveredTarget = null;
  });

  dom.btnMute.addEventListener("click", () => {
    sfx.unlock();
    save.muted = !save.muted;
    sfx.setMuted(save.muted);
    persistSave(save);
    syncHud();
    if (!save.muted) sfx.boop();
  });

  dom.btnSave.addEventListener("click", () => {
    sfx.unlock();
    openSaveModal();
  });

  dom.btnCloset.addEventListener("click", () => {
    sfx.unlock();
    if (isStageBlocked()) return;
    const loc = activeLocation();
    if (loc.leftZone && loc.leftZone.kind === "closet") {
      setStatus("Milo is heading to the closet!");
      walkTo(loc.leftZone.standX, "closet");
    } else {
      openClosetDirect();
    }
  });

  dom.btnDrive.addEventListener("click", () => {
    sfx.unlock();
    openMapModal();
  });

  dom.btnTask.addEventListener("click", () => {
    sfx.unlock();
    openTaskModal();
  });

  dom.btnGacha.addEventListener("click", () => {
    sfx.unlock();
    if (isStageBlocked()) return;
    const loc = activeLocation();
    setStatus("Milo is heading to the capsule machine!");
    walkTo(loc.rightZone.standX, "capsule");
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.unlock();
      closeModal(btn.getAttribute("data-close"));
    });
  });

  dom.btnCapsuleOk.addEventListener("click", () => {
    sfx.unlock();
    sfx.boop();
    closeModal("modal-capsule");
  });

  [dom.modalCloset, dom.modalMap, dom.modalTask, dom.modalCapsule, dom.modalSave].forEach((modalEl) => {
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) {
        closeModal(modalEl.id);
      }
    });
  });

  dom.btnCopyCode.addEventListener("click", () => {
    sfx.unlock();
    copySaveCode();
  });
  dom.btnDownloadJson.addEventListener("click", () => {
    sfx.unlock();
    downloadSaveJson();
  });
  dom.btnImportCode.addEventListener("click", () => {
    sfx.unlock();
    handleImportCode();
  });
  dom.btnResetSave.addEventListener("click", () => {
    sfx.unlock();
    handleResetClick();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (closeActiveModal()) {
        e.preventDefault();
      }
      return;
    }

    if (e.target.closest("a, textarea, input")) return;

    sfx.unlock();

    if (e.key === "m" || e.key === "M") {
      save.muted = !save.muted;
      sfx.setMuted(save.muted);
      persistSave(save);
      syncHud();
      if (!save.muted) sfx.boop();
      return;
    }

    if (isStageBlocked()) return;

    if (e.key >= "1" && e.key <= "9") {
      const idx = Number(e.key) - 1;
      const emoteIds = Object.keys(CATALOG.emotes);
      const targetId = emoteIds[idx];
      if (targetId && save.unlockedEmotes.includes(targetId)) {
        triggerEmote(targetId);
      }
    }
  });

  // --------------------------------------------------------------------------
  // 13. Main Animation Loop
  // --------------------------------------------------------------------------
  let lastTime = performance.now();
  let elapsed = 0;

  function update(dt) {
    elapsed += dt;
    if (propShakeTimer > 0) {
      propShakeTimer = Math.max(0, propShakeTimer - dt);
    }

    if (fsm.state === "DRIVE_TO") {
      drive.timer += dt;
      if (drive.honkBounce > 0) {
        drive.honkBounce = Math.max(0, drive.honkBounce - dt);
      }
      for (let i = beepPuffs.length - 1; i >= 0; i--) {
        const puff = beepPuffs[i];
        puff.life -= dt;
        if (puff.life <= 0) {
          beepPuffs.splice(i, 1);
          continue;
        }
        puff.x += puff.vx * dt;
        puff.y += puff.vy * dt;
        puff.vy *= Math.pow(0.2, dt);
      }
      if (!drive.swapped && drive.timer >= drive.duration * 0.5) {
        drive.swapped = true;
        save.location = sanitizeLocation(drive.nextLocation);
        persistSave(save);
        fox.x = activeLocation().arriveX;
        fox.facing = 1;
        syncHud();
      }
      if (drive.timer >= drive.duration) {
        const arrived = activeLocation();
        fsm.state = "IDLE";
        drive.nextLocation = null;
        drive.honkBounce = 0;
        beepPuffs = [];
        hoveredTarget = null;
        sfx.boop();
        spawnConfetti(fox.x, GROUND_Y - 28, 14);
        setStatus(`Arrived at ${arrived.title}!`);
        renderEmoteBar();
      }
    } else if (fsm.state === "WALK_TO") {
      const dx = fsm.targetX - fox.x;
      const step = fox.speed * dt;
      fsm.stepTimer -= dt;
      if (fsm.stepTimer <= 0) {
        sfx.step();
        fsm.stepTimer = 0.2;
      }
      if (Math.abs(dx) <= step) {
        fox.x = fsm.targetX;
        const action = fsm.pendingAction;
        fsm.pendingAction = null;
        completeArrivalAction(action);
      } else {
        fox.x += Math.sign(dx) * step;
      }
    } else if (fsm.state === "EMOTE" || fsm.state === "REACT") {
      fsm.timer += dt;
      if (fsm.timer >= fsm.duration) {
        const wasEmote = fsm.state === "EMOTE";
        fsm.state = "IDLE";
        fsm.emoteId = null;
        fsm.timer = 0;
        if (wasEmote) renderEmoteBar();
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += (p.gravity || 125) * dt;
      if (p.kind === "leaf") {
        p.x += (p.vx + Math.sin(elapsed * 7 + p.swayPhase) * 14) * dt;
        p.y += p.vy * dt;
      } else if (p.kind === "acorn") {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > GROUND_Y - 3) {
          p.y = GROUND_Y - 3;
          p.vy = -Math.abs(p.vy) * 0.35;
          p.vx *= 0.6;
        }
      } else if (p.kind === "steam") {
        p.x += (p.vx + Math.sin(elapsed * 5 + i) * 6) * dt;
        p.y += p.vy * dt;
      } else {
        p.vx *= Math.pow(0.25, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    if (fsm.state === "DRIVE_TO") {
      drawDriveTransition(ctx, drive, elapsed);
      return;
    }

    const loc = activeLocation();

    if (loc.id === "park") {
      drawParkBackdrop(ctx, elapsed);
      drawAcornTree(ctx, hoveredTarget === "tree", propShakeTimer, elapsed);
      drawPixelCar(ctx, 4, 98, hoveredTarget === "car", false, elapsed, null, 0);
    } else if (loc.id === "cafe") {
      drawCafeBackdrop(ctx, elapsed, hoveredTarget === "cocoa", propShakeTimer);
      drawPixelCar(ctx, 4, 98, hoveredTarget === "car", false, elapsed, null, 0);
    } else if (loc.id === "xmas") {
      drawXmasBackdrop(ctx, elapsed, hoveredTarget === "xmas_tree", propShakeTimer);
      drawPixelCar(ctx, 4, 98, hoveredTarget === "car", false, elapsed, null, 0);
    } else {
      drawHomeBackdrop(ctx, elapsed);
      drawCloset(ctx, fsm.state === "DRESSING", hoveredTarget === "closet");
    }

    const remainingCount = getRemainingCapsules(save, loc.id).length;
    drawCapsuleMachine(
      ctx,
      loc,
      remainingCount,
      save.credits,
      hoveredTarget === "gacha",
      fsm.state === "CAPSULE_OPEN",
      elapsed
    );

    let jumpY = 0;
    if (fsm.state === "EMOTE" && fsm.emoteId === "hop") {
      const p = Math.min(1, fsm.timer / fsm.duration);
      jumpY = Math.abs(Math.sin(p * Math.PI * 2)) * 12;
    } else if (fsm.state === "EMOTE" && (fsm.emoteId === "clap" || fsm.emoteId === "jingle")) {
      const p = Math.min(1, fsm.timer / fsm.duration);
      jumpY = Math.abs(Math.sin(p * Math.PI * 3)) * 5;
    } else if (fsm.state === "REACT") {
      const p = Math.min(1, fsm.timer / fsm.duration);
      jumpY = Math.sin(p * Math.PI) * 6;
    } else if (fsm.state === "CAPSULE_OPEN") {
      jumpY = Math.abs(Math.sin(elapsed * 8)) * 7;
    }

    ctx.save();
    ctx.translate(Math.round(fox.x - 24), GROUND_Y - 44);
    drawFox48(
      ctx,
      {
        time: elapsed,
        facing: fox.facing,
        state: fsm.state,
        emoteId: fsm.emoteId,
        jumpY,
      },
      save.equipped
    );
    ctx.restore();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.45));
      if (p.kind === "acorn") {
        px(ctx, p.x, p.y, 4, 2, PALETTE.ink);
        px(ctx, p.x + 1, p.y + 2, 2, 2, PALETTE.furHi);
      } else {
        px(ctx, p.x, p.y, p.size, p.size, p.color);
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(tick);
  }

  setStatus(activeLocation().prompt);
  syncHud();
  requestAnimationFrame(tick);
})(typeof window !== "undefined" ? window : globalThis);
