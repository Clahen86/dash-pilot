/* Dash Pilot – a Home Assistant dashboard that builds itself from your home.
 *
 * Two parts in one file:
 *  - the dashboard strategy "custom:dash-pilot": a home view and one view per room, made from HA's areas and floors
 *  - the card "custom:dash-pilot-card" (mode: home | room) that draws them in the chosen design
 * Rooms, lights, sensors and devices are found from the registries; our own apps (Glow Pilot, Varmepilot,
 * Energy Pilot, Appliance Watch) add more when they are there, and nothing shows when something is missing.
 */
const VERSION = "0.27.1";
const GP_SHEET = new CSSStyleSheet(); GP_SHEET.replaceSync(".foot{display:none!important}");

// ---------- small helpers ----------
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = (s) => String(s || "").toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const fold = (s) => String(s || "").toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa");
const da = (h) => lang(h) === "da";
const lang = (h) => ((h?.locale?.language || h?.language || "en").split("-")[0]);
const fmt = (h, n, d = 1) => n == null ? "" : n.toLocaleString(h?.locale?.language || "da", { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- texts (Danish and English for now) ----------
const T = {
  da: {
    morning: "God morgen", day: "God eftermiddag", evening: "God aften", night: "God nat",
    lightsOn: (n) => n === 1 ? "1 lys tændt" : `${n} lys tændt`, off: "Slukket", someone: "Nogen er her", nobody: "Ingen her",
    inMood: (r, m) => `${r} er i <b>${m}</b>`, done: (m, t) => `${m} er færdig om <b>${t}</b>`, cheap: (a, b) => `strømmen er billig kl. <b>${a}–${b}</b>`,
    allHome: "Alle er hjemme", home: (n) => `${n} er hjemme`, nobodyHome: "Ingen er hjemme",
    and: "og", now: "Lige nu", withApps: "med dine apps", light: "Lys", heat: "Varme", media: "TV og musik", covers: "Persienner",
    temp: "Temperatur", hum: "Fugt", target: "mål", up: "Op", down: "Ned", stop: "Stop", warm: "varm", cold: "kold",
    sun: "Sol", battery: "Batteri", price: "Pris nu", peopleHome: "hjemme", heating: "Varmer op", idle: "Holder temperaturen",
    cooling: "Køler", hvacOff: "Slukket", rest: "Kælder", nothing: "Ingen rum fundet. Tilføj områder i Home Assistant.",
    min: "min", lamps: (on, n) => `${on} af ${n} lamper`, more: "Mere", homeTxt: "Hjemme", away: "Ude", food: "Mad", tonight: "I aften", recipe: "Se opskrift", perPerson: "pr. person", pers: "pers.", machinesT: "Maskiner", vac: { cleaning: "Gør rent", docked: "I dock", returning: "Kører hjem", paused: "Pause", idle: "Klar", error: "Fejl" }, start: "Start", pause: "Pause", dock: "Hjem", kinds: { curtain: "Gardin", vertical: "Lamelgardin", roller: "Rullegardin", venetian: "Persienne", shutter: "Skodde" }, tilt: "Vip", kindAsk: "Hvad slags er det?", dh: "Fjernvarme", supply: "Frem", ret: "Retur", cool: "Afkøling", power: "Effekt", flow: "Flow", coolGood: "God afkøling", coolLow: "Lav afkøling", vent: "Ventilation", level: "Niveau", filter: "Filter", days: (n) => `${n} dage tilbage`, outside: "Ude", left: "tilbage", energy: "Energi", priceNow: "Strøm nu",
  },
  en: {
    morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night",
    lightsOn: (n) => n === 1 ? "1 light on" : `${n} lights on`, off: "Off", someone: "Someone is here", nobody: "Nobody here",
    inMood: (r, m) => `${r} is in <b>${m}</b>`, done: (m, t) => `${m} is done in <b>${t}</b>`, cheap: (a, b) => `power is cheap <b>${a}–${b}</b>`,
    allHome: "Everyone is home", home: (n) => `${n} home`, nobodyHome: "Nobody is home",
    and: "and", now: "Right now", withApps: "with your apps", light: "Light", heat: "Heating", media: "TV and music", covers: "Blinds",
    temp: "Temperature", hum: "Humidity", target: "target", up: "Up", down: "Down", stop: "Stop", warm: "warm", cold: "cool",
    sun: "Sun", battery: "Battery", price: "Price now", peopleHome: "home", heating: "Heating", idle: "Holding",
    cooling: "Cooling", hvacOff: "Off", rest: "Basement", nothing: "No rooms found. Add areas in Home Assistant.",
    min: "min", lamps: (on, n) => `${on} of ${n} lamps`, more: "More", homeTxt: "Home", away: "Away", food: "Food", tonight: "Tonight", recipe: "See recipe", perPerson: "per person", pers: "people", machinesT: "Machines", vac: { cleaning: "Cleaning", docked: "Docked", returning: "Returning", paused: "Paused", idle: "Ready", error: "Error" }, start: "Start", pause: "Pause", dock: "Dock", kinds: { curtain: "Curtain", vertical: "Vertical blind", roller: "Roller blind", venetian: "Venetian blind", shutter: "Shutter" }, tilt: "Tilt", kindAsk: "What kind is it?", dh: "District heating", supply: "Supply", ret: "Return", cool: "Cooling", power: "Power", flow: "Flow", coolGood: "Good cooling", coolLow: "Low cooling", vent: "Ventilation", level: "Level", filter: "Filter", days: (n) => `${n} days left`, outside: "Outside", left: "left", energy: "Energy", priceNow: "Power now",
  },
};
// ---------- Opdag: the family of apps, gently ----------
const APPS = [
  { d: "energy_pilot", repo: "Energy-pilot", n: "Energy Pilot", i: "mdi:lightning-bolt", c: "#ffd36b", da: "Lader batteri og bil, når strømmen er billigst, og bruger solen klogt.", en: "Charges battery and car when power is cheapest and uses the sun wisely." },
  { d: "heat_pilot", repo: "Heat-pilot", n: "Heat Pilot", nda: "Varmepilot", i: "mdi:radiator", c: "#ff7a59", da: "Varmer hvert rum klogt efter vejret og hvem der er hjemme.", en: "Heats each room wisely by the weather and who is home." },
  { d: "glow_pilot", repo: "glow-pilot", n: "Glow Pilot", i: "mdi:lightbulb-auto", c: "#b59bff", da: "Stemninger og lys, der passer til rummet og tiden på dagen.", en: "Moods and light that fit the room and the time of day." },
  { d: "appliance_watch", repo: "appliance-watch", n: "Appliance Watch", i: "mdi:washing-machine", c: "#64d2ff", da: "Ved hvornår vask, tørretumbler og opvask er færdig.", en: "Knows when the washer, dryer and dishwasher are done." },
  { d: "madplan", repo: "ha-madplan", n: "Madplan", i: "mdi:silverware-fork-knife", c: "#4cd28a", da: "Ugens aftensmad, opskrifter og indkøbsliste til familien.", en: "The week's dinners, recipes and shopping list for the family." },
  { d: "hus_chat", repo: "ha-hus-chat", n: "Hus-chat", i: "mdi:chat-processing-outline", c: "#5ac8fa", da: "Familiens chat med huset: godmorgen, aftensmad og beskeder.", en: "The family's chat with the house: good morning, dinner and messages." },
  { d: "pligt_pilot", repo: "Pligt-pilot", n: "Pligt-pilot", i: "mdi:broom", c: "#ff9f0a", da: "Pligter og point, så hjemmet deles retfærdigt.", en: "Chores and points, so the home is shared fairly." },
  { d: "database_doctor", repo: "ha-database-doctor", n: "Database Doctor", i: "mdi:database-check-outline", c: "#7dffcf", da: "Holder databasen og disken sund og ryddelig.", en: "Keeps the database and disk healthy and tidy." },
  { d: "update_guard", repo: "ha-update-guard", n: "Update Guard", i: "mdi:shield-check-outline", c: "#9ccc3d", da: "Tjekker opdateringer for kendte fejl, før du installerer.", en: "Checks updates for known problems before you install." },
  { d: "replace_device", repo: "ha-replace-device", n: "Replace Device", i: "mdi:swap-horizontal", c: "#ff6f91", da: "Skift en enhed uden at miste automationer og navne.", en: "Swap a device without losing automations and names." },
];
const KOFI = "https://ko-fi.com/clahen86";
// switches that are an app's or a device's own settings, not something you turn on in a room
const OWN_PLATFORMS = ["glow_pilot", "heat_pilot", "energy_pilot", "appliance_watch", "adaptive_lighting", "circadian_lighting", "pligt_pilot", "hus_chat", "update_guard"];
const SWITCH_NOT = /child|lock|b[øo]rn|indicat|indikat|led_indic|power_on|restore|update|auto_?off|do_?not|buzzer|sound|alarm|motion_detect|privacy|ota|firmware|charg|lader|wallbox|easee|zaptec|inverter|battery|export|grid|eco_?mode|away_?mode|config|heartbeat|linkage|adaptive|interference|sensitiv|reverse|direction|dock|camera|enabled|calibrat|_mode|selfident|detect/i;
// a switch is a room's own (a plug, a relay) only when its device isn't something else - not a blind's, a camera's, a robot's …
const SWITCH_DEV_NOT = ["light", "cover", "climate", "camera", "vacuum", "fan", "media_player", "lock", "lawn_mower", "water_heater"];
// Nordlys: two curtains, each a soft wavy lower edge drawn again and again higher up, fading from bright green to violet -
// so the light follows the wave like a real aurora; uneven rays rise from it (a still mask), and the waves move slowly.
const AURORA = (() => {
  const wave = (id, a, b, c, dur) => `<path id="${id}" fill="none" d="${a}"><animate attributeName="d" dur="${dur}s" repeatCount="indefinite" calcMode="spline"
    keyTimes="0;.33;.66;1" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1" values="${a};${b};${c};${a}"/></path>`;
  const layers = (id, n, step, cols) => Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1), col = cols[Math.min(cols.length - 1, Math.floor(f * cols.length))];
    return `<use href="#${id}" transform="translate(0,${-i * step})" stroke="${col}" stroke-width="${i ? 16 : 6}" stroke-opacity="${(i ? 0.5 * Math.pow(1 - f, 1.3) : 0.95).toFixed(3)}"/>`;
  }).join("");
  const rays = Array.from({ length: 130 }, (_, i) => { const x = i * 3.1 + ((i * 37) % 3), w = 0.6 + ((i * 13) % 4) * 0.5; return `<rect x="${x}" y="0" width="${w}" height="300" fill="#fff" opacity="${(0.35 + ((i * 29) % 7) / 10).toFixed(2)}"/>`; }).join("");
  return `<svg class="aur" data-keep data-key="aur" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><defs>
    ${wave("aw1", "M-20 230 C 60 190, 140 250, 220 205 S 360 160, 430 200", "M-20 215 C 70 240, 150 185, 230 225 S 350 190, 430 170", "M-20 240 C 50 210, 160 200, 240 240 S 360 210, 430 225", 26)}
    ${wave("aw2", "M-20 160 C 90 120, 170 175, 260 130 S 380 110, 430 140", "M-20 140 C 80 170, 190 120, 270 155 S 370 140, 430 115", "M-20 150 C 100 135, 160 110, 250 140 S 390 160, 430 130", 34)}
    <mask id="arays"><rect width="400" height="300" fill="#555"/>${rays}</mask>
    <linearGradient id="afade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff"/></linearGradient>
    <mask id="afadem"><rect width="400" height="300" fill="url(#afade)"/></mask></defs>
    <g mask="url(#afadem)"><g mask="url(#arays)">
      <g class="cur2">${layers("aw2", 14, 7, ["#9d7bff", "#8a5cff", "#c056e0", "#ff4fb8"])}</g>
      <g class="cur1">${layers("aw1", 18, 8, ["#b8ffe1", "#5dffb0", "#2bd6a2", "#2bd6a2", "#4fb3c9", "#6b4dff", "#8a5cff"])}</g>
    </g></g></svg>`;
})();
const WXI = { sunny: "mdi:weather-sunny", "clear-night": "mdi:weather-night", partlycloudy: "mdi:weather-partly-cloudy", cloudy: "mdi:weather-cloudy",
  rainy: "mdi:weather-rainy", pouring: "mdi:weather-pouring", snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", fog: "mdi:weather-fog",
  lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", windy: "mdi:weather-windy", hail: "mdi:weather-hail" };
// the sky follows the real weather: rain, snow, clouds, fog, a storm
const wxKind = (c) => /pour|rain|hail/.test(c || "") ? (/lightning/.test(c) ? "storm" : "rain") : /snow/.test(c || "") ? "snow" : /lightning/.test(c || "") ? "storm" :
  /fog/.test(c || "") ? "fog" : /cloud/.test(c || "") && c !== "partlycloudy" ? "cloud" : "";
// English names work in the YAML too: aurora, deep-sea, horizon (once "sunset"), e-paper
const DESIGN_ALIAS = { aurora: "nordlys", "deep-sea": "dybhav", deepsea: "dybhav", ocean: "dybhav", sunset: "sol", solnedgang: "sol", horizon: "sol", horisont: "sol", "e-paper": "paper", epaper: "paper", "e-papir": "paper" };
const designKey = (d) => { const k = String(d || "nordlys").toLowerCase(); return DESIGN_ALIAS[k] || (["nordlys", "dybhav", "sol", "paper"].includes(k) ? k : "nordlys"); };
const PRESET = { automatic: ["Automatisk", "Automatic"], auto: ["Automatisk", "Automatic"], manual: ["Manuel", "Manual"], week_program: ["Ugeprogram", "Week program"],
  away: ["Ude", "Away"], summer: ["Sommer", "Summer"], fireplace: ["Brændeovn", "Fireplace"], night: ["Nat", "Night"], boost: ["Boost", "Boost"], eco: ["Eco", "Eco"],
  sleep: ["Sove", "Sleep"], standby: ["Standby", "Standby"] };
const VSTATE = { cleaning: ["Gør rent", "Cleaning", "#30d158"], docked: ["I dock", "Docked", "#64d2ff"], returning: ["Kører hjem", "Returning", "#ff9f0a"],
  paused: ["Pause", "Paused", "#ffd60a"], idle: ["Klar", "Ready", "#64d2ff"], error: ["Fejl", "Error", "#ff453a"] };
const FAN = { quiet: ["Stille", "Quiet"], balanced: ["Normal", "Normal"], turbo: ["Turbo", "Turbo"], max: ["Max", "Max"] };
// cleaning modes as Roborock, Ecovacs and Dreame name them
const CMODE = { vacuum: ["Støvsug", "Vacuum", "mdi:robot-vacuum"], sweeping: ["Støvsug", "Vacuum", "mdi:robot-vacuum"],
  mop: ["Mop", "Mop", "mdi:water"], mopping: ["Mop", "Mop", "mdi:water"],
  vac_and_mop: ["Begge", "Both", "mdi:robot-vacuum-variant"], vacuum_and_mop: ["Begge", "Both", "mdi:robot-vacuum-variant"], sweeping_and_mopping: ["Begge", "Both", "mdi:robot-vacuum-variant"],
  vac_then_mop: ["Først støvsug", "Vacuum first", "mdi:numeric-1-circle"], mop_after_vacuum: ["Først støvsug", "Vacuum first", "mdi:numeric-1-circle"], mopping_after_sweeping: ["Først støvsug", "Vacuum first", "mdi:numeric-1-circle"] };
const MOOD = {
  cosy: { da: "Hygge", en: "Cosy", c: "#ffb35c" }, film: { da: "Film", en: "Film", c: "#7c6cf0" }, dinner: { da: "Middag", en: "Dinner", c: "#f4a259" },
  christmas: { da: "Jul", en: "Christmas", c: "#e5484d" }, bright: { da: "Klar", en: "Bright", c: "#fff2c6" }, night: { da: "Nat", en: "Night", c: "#5c7cfa" },
  auto: { da: "Automatisk", en: "Automatic", c: "#7fe0ff" },
};

// Room kind from its name: icon and colour (the same words Glow Pilot knows).
const KINDS = [
  ["bath", "mdi:shower-head", "#7fe0ff", ["bad", "bath", "wc", "toilet", "toilet", "dusch", "badevaerelse"]],
  ["kitchen", "mdi:pot-steam-outline", "#ffd36b", ["koekken", "kokken", "kitchen", "kueche", "keuken"]],
  ["dining", "mdi:table-chair", "#9ccc3d", ["spisestue", "dining", "esszimmer"]],
  ["living", "mdi:sofa-outline", "#ffb35c", ["stue", "living", "lounge", "wohnzimmer", "tv"]],
  ["bed", "mdi:bed-outline", "#8c7bff", ["sove", "bed", "vaerelse", "schlaf", "slaap"]],
  ["hall", "mdi:door-open", "#5ac8fa", ["gang", "hall", "entre", "trappe", "flur"]],
  ["garden", "mdi:sprout-outline", "#4cd28a", ["udestue", "have", "garden", "terrasse", "altan", "uden"]],
  ["utility", "mdi:washing-machine", "#26c6da", ["vaske", "bryggers", "laundry", "utility"]],
  ["work", "mdi:desk", "#f78fb3", ["kontor", "office", "hobby", "krea", "work"]],
];
const kindOf = (name) => {
  const n = fold(name);
  // the word that comes first decides ("Gang stueetagen" is a hallway, "Spisestue" a dining room)
  let best = null;
  for (const [k, icon, c, words] of KINDS) for (const w of words) {
    const i = n.indexOf(w);
    if (i >= 0 && (!best || i < best.i)) best = { i, k, icon, c };
  }
  return best ? { k: best.k, icon: best.icon, c: best.c } : { k: "other", icon: "mdi:home-outline", c: "#b59bff" };
};

// Only what changed is touched, so icons, animations and a slider being dragged stay as they are.
function morph(from, to) {
  if (from.nodeType === 1 && from.hasAttribute("data-keep") && to.nodeType === 1 && to.hasAttribute("data-keep")) {
    if ((from.getAttribute("data-key") || "") === (to.getAttribute("data-key") || "")) return;
    from.replaceWith(to.cloneNode(true)); return;
  }
  if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) { from.replaceWith(to.cloneNode(true)); return; }
  if (from.nodeType === 3 || from.nodeType === 8) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  if (from.nodeType === 1) {
    for (const at of [...from.attributes]) if (!to.hasAttribute(at.name)) from.removeAttribute(at.name);
    for (const at of [...to.attributes]) if (from.getAttribute(at.name) !== at.value) from.setAttribute(at.name, at.value);
    if (from.nodeName === "INPUT" && from !== from.getRootNode().activeElement && from.value !== to.getAttribute("value")) from.value = to.getAttribute("value");
  }
  const a = [...from.childNodes], b = [...to.childNodes];
  for (let i = 0; i < b.length; i++) { if (i < a.length) morph(a[i], b[i]); else from.appendChild(b[i].cloneNode(true)); }
  for (let i = b.length; i < a.length; i++) a[i].remove();
}

// ---------- what the home holds (read from the registries, nothing configured) ----------
function areaOf(h, id) {
  const e = h.entities?.[id];
  if (!e) return null;
  return e.area_id || (e.device_id && h.devices?.[e.device_id]?.area_id) || null;
}
function dc(h, id) { return h.states[id]?.attributes?.device_class; }

function buildHome(h) {
  const rooms = {};
  for (const a of Object.values(h.areas || {})) {
    rooms[a.area_id] = { id: a.area_id, name: a.name.charAt(0).toUpperCase() + a.name.slice(1), floor: a.floor_id || null, ...kindOf(a.name), ...(a.icon ? { icon: a.icon } : {}),
      lights: [], temp: [], hum: [], co2: [], occ: [], climate: [], media: [], covers: [], machines: [], vacuums: [], mowers: [], mood: null,
      scripts: [], switches: [], moist: [], batt: [], status: [] };
  }
  const moods = [], fans = [], vacuums = [], mowers = [], machines = [], meals = [];
  const devKinds = {};  // device -> the kinds of entity it has (to tell a plug's switch from a blind's setting)
  for (const [id, e] of Object.entries(h.entities || {})) if (e.device_id) (devKinds[e.device_id] = devKinds[e.device_id] || new Set()).add(id.split(".")[0]);
  for (const [id, e] of Object.entries(h.entities || {})) {
    if (e.hidden || e.entity_category) continue;
    const st = h.states[id];
    if (!st) continue;
    const domain = id.split(".")[0];
    if (domain === "select" && e.platform === "glow_pilot") { moods.push(id); continue; }
    if (domain === "fan") { fans.push(id); continue; }  // ventilation: shown for the whole house
    if (domain === "vacuum") { vacuums.push(id); continue; }
    if (domain === "lawn_mower") { mowers.push(id); continue; }
    if (domain === "sensor" && e.platform === "madplan" && Array.isArray(st.attributes.dag_entiteter)) { meals.push(id); continue; }
    if (domain === "sensor" && e.platform === "appliance_watch" && (e.translation_key === "status" || (st.attributes.kind && "finish_time" in st.attributes))) { machines.push(id); continue; }
    const r = rooms[areaOf(h, id)];
    if (!r) continue;
    const d = dc(h, id);
    if (domain === "light") r.lights.push(id);
    else if (domain === "sensor" && d === "temperature") r.temp.push(id);
    else if (domain === "sensor" && d === "humidity") r.hum.push(id);
    else if (domain === "sensor" && d === "carbon_dioxide") r.co2.push(id);
    else if (domain === "binary_sensor" && ["occupancy", "presence", "motion"].includes(d)) r.occ.push(id);
    else if (domain === "climate") r.climate.push(id);
    else if (domain === "media_player") r.media.push(id);
    else if (domain === "cover" && !["damper", "garage", "gate", "door"].includes(d)) r.covers.push(id);
    // shortcuts in the room: its scripts and its plain switches (a lamp on a plug, a fan) - never an app's own controls or
    // a device's settings (child lock, indicator light …)
    else if (domain === "script") r.scripts.push(id);
    else if (domain === "switch" && !OWN_PLATFORMS.includes(e.platform) && !SWITCH_NOT.test(`${id} ${st.attributes.friendly_name || ""}`)
      && !SWITCH_DEV_NOT.some((k) => devKinds[e.device_id]?.has(k))) r.switches.push(id);
    // small status: water on the floor, a sensor running out of battery, "occupied" (a bathroom in use)
    else if (domain === "binary_sensor" && d === "moisture") r.moist.push(id);
    else if (domain === "sensor" && d === "battery" && st.attributes.unit_of_measurement === "%") r.batt.push(id);
    else if (domain === "sensor" && !d && /optaget|occupied|in use|besetzt|bezet|upptagen/i.test(`${id} ${st.attributes.friendly_name || ""}`)) r.status.push(id);
  }
  // "occupied" sensors made by hand (a template) often have no room: the room whose name is in theirs
  for (const [id, st] of Object.entries(h.states)) {
    if (!id.startsWith("sensor.") || areaOf(h, id) || !/optaget|occupied|in_use|besetzt|bezet|upptagen/i.test(id)) continue;
    const r = Object.values(rooms).map((x) => [x, slug(x.name)]).filter(([, sl]) => sl && id.includes(sl)).sort((a, b) => b[1].length - a[1].length)[0]?.[0];
    if (r && !r.status.includes(id)) r.status.push(id);
  }
  for (const r of Object.values(rooms)) {
    // a light group stands for its bulbs
    const inGroup = new Set();
    for (const id of r.lights) { const m = h.states[id]?.attributes?.entity_id; if (Array.isArray(m)) m.forEach((x) => x !== id && inGroup.add(x)); }
    r.lights = r.lights.filter((id) => !inGroup.has(id));
    // several thermostats in a room (radiators + Varmepilot's room thermostat): the one that runs the room
    const vp = r.climate.filter((c) => (h.entities[c]?.platform || "").includes("heat_pilot") || c.includes("varmepilot"));
    r.climate = (vp.length ? vp : r.climate).slice(0, 1);
    // Glow Pilot's mood for the room: its select carries the area's name in its id
    const s = slug(r.name);
    r.mood = moods.find((m) => m === `select.glow_pilot_${s}_stemning` || m === `select.glow_pilot_${s}_mood`)
      || moods.find((m) => m.startsWith(`select.glow_pilot_${s}_`)) || null;
  }
  const list = Object.values(rooms).filter((r) => r.lights.length || r.temp.length || r.climate.length || r.media.length || r.covers.length || r.occ.length);
  const keep = (r) => !list.includes(r) && (r.machines.length || r.vacuums.length || r.mowers.length) && list.push(r);
  // ground floor first, the basement last (levels when set, else the name), then where most is going on
  const rank = (f) => { const n = fold(f.name); if (/(stue|ground|erdgeschoss|begane|bottenv|main)/.test(n)) return 0; if (/(kaelder|kjeller|basement|keller|kelder|source)/.test(n)) return 2; return 1; };
  // the floor where most is going on first (lights on, then rooms), so the home opens where people are
  const busy = (f) => list.filter((r) => r.floor === f.floor_id).reduce((n, r) => n + 100 * r.lights.filter((l) => h.states[l]?.state === "on").length + 1, 0);
  const floors = Object.values(h.floors || {}).filter((f) => list.some((r) => r.floor === f.floor_id))
    .map((f) => ({ ...f, name: f.name.charAt(0).toUpperCase() + f.name.slice(1) }))
    .sort((a, b) => (a.level != null && b.level != null ? a.level - b.level : 0) || rank(a) - rank(b) || busy(b) - busy(a));
  // heat meters (district heating): a device with both a supply and a return temperature
  const byDev = {};
  for (const [id, e] of Object.entries(h.entities || {})) {
    if (!id.startsWith("sensor.") || !e.device_id || e.hidden) continue;
    (byDev[e.device_id] = byDev[e.device_id] || []).push(id);
  }
  const meters = [];
  const nm = (id) => fold(`${id} ${h.states[id]?.attributes?.friendly_name || ""}`);
  for (const ids of Object.values(byDev)) {
    const temp = ids.filter((id) => dc(h, id) === "temperature" && !/avg|month|year|maaned|aar|min_|max_/.test(nm(id)));
    const supply = temp.find((id) => /supply|forward|fremloeb|frem\b|flow_temp|temperature_1/.test(nm(id)));
    const ret = temp.find((id) => /return|retur/.test(nm(id)));
    if (!supply || !ret) continue;
    const flow = ids.find((id) => /flow/.test(nm(id)) && !/avg|min|max|month|year/.test(nm(id)) && /l\/h|m³\/h|m3\/h/.test(String(h.states[id]?.attributes?.unit_of_measurement || "")));
    const energy = ids.find((id) => dc(h, id) === "energy" && /heat|varme/.test(nm(id))) || ids.find((id) => dc(h, id) === "energy");
    meters.push({ supply, ret, flow, energy, name: h.devices?.[h.entities[supply].device_id]?.name || "" });
  }
  // machines and robots in their rooms: a machine without a room of its own lives where its power meter is
  const powerArea = (name) => {
    const re = new RegExp(`(^|_)${name}(_|$)`);
    const hit = Object.keys(h.entities || {}).find((id) => id.startsWith("sensor.") && dc(h, id) === "power" && re.test(id.split(".")[1]) && areaOf(h, id));
    return hit ? areaOf(h, hit) : null;
  };
  for (const m of machines) { const a = areaOf(h, m) || powerArea(m.split(".")[1].replace(/_status$/, "")); if (rooms[a]) rooms[a].machines.push(m); }
  for (const v of vacuums) { const a = areaOf(h, v); if (rooms[a]) rooms[a].vacuums.push(v); }
  // a robot mower lives outdoors: its own area, else the house's outdoor area (garden, "udendørs" …)
  const outdoor = Object.values(rooms).find((r) => /(udend|udenfor|(^|\s)haven?(\s|$)|garden|garten|tuin|tr.dg|(^|\s)hage(n)?(\s|$)|outdoor|outside|exterieur|jardin|plaene|lawn)/.test(fold(r.name)));
  for (const m of mowers) { const a = areaOf(h, m); const r = rooms[a] || outdoor; if (r) r.mowers.push(m); }
  Object.values(rooms).forEach(keep);
  return { rooms: list, floors, fans, meters, vacuums, mowers, machines, meals };
}

// ---------- design tokens handed to our apps' own cards (Energy Pilot, Varmepilot, Glow Pilot) ----------
// They read HA's theme variables plus a few --dp-* of ours, so every design dresses them its own way.
const TOKENS = {
  nordlys: { card: "rgba(255,255,255,.06)", panel: "rgba(13,11,24,.92)", bg: "#05040b", fg: "#f4f1ff", muted: "rgba(244,241,255,.68)", faint: "rgba(244,241,255,.5)",
    line: "rgba(255,255,255,.1)", field: "rgba(255,255,255,.08)", off: "rgba(255,255,255,.16)", accent: "#7dffcf", accent2: "#b59bff", onAccent: "#05040b",
    fill: "linear-gradient(90deg,#2bd6a2,#7dffcf)", glow: "0 0 16px rgba(125,255,207,.45)", radius: "26px",
    base: "linear-gradient(165deg,rgba(22,18,40,.94),rgba(10,8,20,.94))", corner: "radial-gradient(120% 70% at 100% 108%,rgba(107,77,255,.25),transparent 62%)" },
  dybhav: { card: "rgba(60,170,230,.10)", panel: "rgba(6,40,70,.55)", bg: "#010812", fg: "#e8f7ff", muted: "rgba(232,247,255,.7)", faint: "rgba(232,247,255,.5)",
    line: "rgba(90,200,255,.16)", field: "rgba(90,200,255,.1)", off: "rgba(255,255,255,.14)", accent: "#4ff2ff", accent2: "#7d8bff", onAccent: "#01121f",
    fill: "linear-gradient(90deg,#0a6aa8,#4ff2ff)", glow: "0 0 18px rgba(79,242,255,.5)", radius: "34px",
    base: "linear-gradient(165deg,rgba(60,170,230,.16),rgba(10,40,80,.32))", corner: "radial-gradient(80% 60% at 20% 110%,rgba(79,242,255,.16),transparent 62%)" },
  sol: { card: "rgba(255,220,200,.10)", panel: "rgba(60,22,48,.55)", bg: "#1a0b12", fg: "#fff3ea", muted: "rgba(255,243,234,.72)", faint: "rgba(255,243,234,.5)",
    line: "rgba(255,190,150,.18)", field: "rgba(255,200,160,.1)", off: "rgba(255,255,255,.16)", accent: "#ffb35c", accent2: "#ff6f91", onAccent: "#2a0f18",
    fill: "linear-gradient(90deg,#ff6f91,#ffd36b)", glow: "0 0 16px rgba(255,140,90,.5)", radius: "6px",
    base: "linear-gradient(180deg,rgba(255,225,205,.14),rgba(90,30,70,.28))", corner: "radial-gradient(120% 70% at 100% 108%,rgba(255,111,145,.18),transparent 62%)" },
  paper: { card: "#fff", panel: "#fff", bg: "#fff", fg: "#000", muted: "#333", faint: "#555", line: "#000", field: "#fff", off: "#ddd", accent: "#000", accent2: "#000",
    onAccent: "#fff", fill: "#000", glow: "none", radius: "18px", base: "#fff", corner: "linear-gradient(#fff,#fff)" },
};
function tokenStyle(design) {
  const t = TOKENS[design] || TOKENS.nordlys;
  return [`--ha-card-background:${t.card}`, `--card-background-color:${t.panel}`, `--primary-background-color:${t.bg}`, `--secondary-background-color:${t.field}`,
    `--primary-text-color:${t.fg}`, `--secondary-text-color:${t.muted}`, `--divider-color:${t.line}`, `--ha-card-border-color:${t.line}`, "--ha-card-border-width:1px",
    `--ha-card-border-radius:${t.radius}`, "--ha-card-box-shadow:none", `--primary-color:${t.accent}`, `--accent-color:${t.accent2}`, `--text-primary-color:${t.onAccent}`,
    `--state-icon-color:${t.accent2}`, `--mdc-theme-primary:${t.accent}`, `--switch-checked-color:${t.accent}`,
    `--dp-accent:${t.accent}`, `--dp-off:${t.off}`, `--dp-field:${t.field}`, "--dp-radius-s:12px", `--dp-fg:${t.fg}`, `--dp-muted:${t.muted}`, `--dp-faint:${t.faint}`,
    // the same glass as our own cards: the app cards' base is the design's card colour, nothing darker behind it
    `--dp-line:${t.line}`, `--dp-radius:${t.radius}`, "--dp-shadow:none", `--dp-base:linear-gradient(${t.card},${t.card})`, "--dp-corner:linear-gradient(transparent,transparent)", `--dp-accent-fill:${t.fill}`, `--dp-accent-glow:${t.glow}`, "--dp-off-glow:0", "--dp-gp-foot:none"].join(";");
}

// ---------- the owner's own layout (edit mode): order, hidden rooms, own name / colour / icon, chosen people ----------
// Kept in the dashboard's own config (strategy.layout), so the whole family sees the same.
function applyLayout(home, layout) {
  const L = layout || {}, own = L.rooms || {};
  for (const r of home.rooms) {
    const o = own[r.id] || {};
    if (o.name) r.name = o.name;
    if (o.color) { r.c = o.color; r.ownColor = true; }
    if (o.icon) r.icon = o.icon;
    r.hidden = (L.hidden || []).includes(r.id);
  }
  if (Array.isArray(L.order) && L.order.length) {
    const pos = (id) => { const i = L.order.indexOf(id); return i < 0 ? 1e6 : i; };
    home.rooms.sort((a, b) => pos(a.id) - pos(b.id));
  }
  return home;
}
// ---------- your own cards: found on your other dashboards, shown in Dash Pilot's design ----------
const ENERGY_CARDS = ["custom:power-flow-card-plus", "custom:power-flow-card", "custom:sunsynk-power-flow-card", "custom:tesla-style-solar-power-card",
  "custom:energy-flow-card-plus", "custom:power-distribution-card", "energy-distribution"];
let SCAN = null;  // one look per page load is enough
function scanCards(hass) {
  if (SCAN) return SCAN;
  SCAN = (async () => {
    const out = [];
    let dashes = [];
    try { dashes = await hass.callWS({ type: "lovelace/dashboards/list" }); } catch (e) { /* only the default one */ }
    const list = [{ url_path: null, title: "Overview" }, ...dashes.filter((d) => d.mode === "storage")];
    for (const d of list) {
      let cfg; try { cfg = await hass.callWS({ type: "lovelace/config", url_path: d.url_path }); } catch (e) { continue; }
      if (!cfg || cfg.strategy) continue;  // made by a strategy (this one too): nothing of your own there
      for (const v of cfg.views || []) {
        if (v.strategy) continue;
        const cards = [...(v.cards || []), ...(v.sections || []).flatMap((x) => x.cards || [])];
        for (const c of cards) {
          if (!c?.type || /dash-pilot|^heading$/.test(c.type)) continue;
          out.push({ dash: d.title || d.url_path || "Overview", view: v.title || v.path || "", cfg: c });
        }
      }
    }
    return out;
  })();
  return SCAN;
}
function cardLabel(hass, c) {
  const ent = c.entity || (Array.isArray(c.entities) && (c.entities[0]?.entity || c.entities[0]));
  const name = c.title || c.name || c.header || (typeof ent === "string" ? hass.states[ent]?.attributes?.friendly_name || ent : "");
  const type = String(c.type).replace(/^custom:/, "").replace(/-card$/, "").replace(/-/g, " ");
  return { name: name || type, type };
}
const hashCfg = (c) => { const t = JSON.stringify(c); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const PALETTE = ["#ffb35c", "#ff7a59", "#ff5c8a", "#b59bff", "#7c6cf0", "#5ac8fa", "#7fe0ff", "#4cd28a", "#9ccc3d", "#ffd36b", "#c9a27e", "#94a3b8"];
const ICONS = ["mdi:sofa-outline", "mdi:bed-outline", "mdi:bed-king-outline", "mdi:pot-steam-outline", "mdi:table-chair", "mdi:shower-head", "mdi:toilet",
  "mdi:door-open", "mdi:stairs", "mdi:washing-machine", "mdi:desk", "mdi:palette", "mdi:dumbbell", "mdi:sprout-outline", "mdi:teddy-bear", "mdi:hanger", "mdi:garage", "mdi:home-outline"];

// ---------- the card ----------
class DashPilotCard extends HTMLElement {
  connectedCallback() { DashPilotCard._all.add(this); }
  disconnectedCallback() { DashPilotCard._all.delete(this); }
  setConfig(c) {
    this._c = { mode: "home", ...c, design: designKey(c.design) };
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this._wire(); }
    this._sig = null;
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: "full" }; }
  static getStubConfig() { return { mode: "home", design: "nordlys" }; }
  set hass(h) {
    const first = !this._h;
    this._h = h;
    if (first || !this._home || h.entities !== this._ents || h.areas !== this._areas) {
      this._ents = h.entities; this._areas = h.areas; this._home = applyLayout(buildHome(h), this._c.layout);
    }
    const s = this._signature();
    if (s !== this._sig) { this._sig = s; this._render(); }
    else for (const el of Object.values(this._emb || {})) el.hass = h;
  }
  get t() { return T[lang(this._h)] || T.en; }
  _st(id) { return id ? this._h.states[id] : undefined; }
  _signature() {
    const ids = new Set(["sun.sun"]);
    for (const r of this._home.rooms) [...r.lights, ...r.temp, ...r.hum, ...r.co2, ...r.occ, ...r.climate, ...r.media, ...r.covers, r.mood].forEach((x) => x && ids.add(x));
    for (const m of this._home.mowers || []) { ids.add(m); const b = this._mowParts(m).batteryId; if (b) ids.add(b); }
    for (const id of Object.keys(this._h.states)) if (id.startsWith("person.") || id.startsWith("weather.") || id.startsWith("sensor.energipilot") || /_status$/.test(id)) ids.add(id);
    const minute = new Date().getMinutes();
    return minute + "|" + [...ids].map((id) => { const s = this._h.states[id]; return s ? s.last_updated : ""; }).join("|");
  }
  // Assist: a pipeline per room (named after it) and one for the whole house (the preferred one)
  _loadPipelines() {
    if (DashPilotCard._pipes || DashPilotCard._pipesLoading || !this._h.callWS) return;
    DashPilotCard._pipesLoading = true;
    this._h.callWS({ type: "assist_pipeline/pipeline/list" }).then((r) => { DashPilotCard._pipes = r; DashPilotCard._all.forEach((c) => { if (c.isConnected) { c._sig = null; c._render(); } }); })
      .catch(() => { DashPilotCard._pipes = { pipelines: [] }; });
  }
  _pipeFor(room) {
    const p = DashPilotCard._pipes; if (!p?.pipelines?.length) return null;
    if (!room) {
      const roomNames = this._home.rooms.map((r) => fold(r.name));
      const house = p.pipelines.find((x) => x.id === p.preferred_pipeline && !roomNames.some((n) => fold(x.name).includes(n)))
        || p.pipelines.find((x) => !roomNames.some((n) => fold(x.name).includes(n)));
      return house?.id || null;
    }
    // one assistant for the whole house is enough: the room goes along with the question (a device in it).
    // Only without one, a room's own assistant (named after it) is used.
    const house = this._pipeFor(null);
    if (house) return house;
    const n = fold(room.name);
    return (p.pipelines.filter((x) => fold(x.name).includes(n)).sort((a, b) => a.name.length - b.name.length)[0])?.id || null;
  }
  // HA's own Assist window: through a hidden button card, which runs HA's action handling itself (a plain
  // "hass-action" event isn't picked up everywhere, e.g. in the companion app's panel views)
  async _assist(pipeline) {
    const tap = { action: "assist", pipeline_id: pipeline, start_listening: true };
    try {
      const helpers = await window.loadCardHelpers();
      const el = helpers.createCardElement({ type: "button", tap_action: tap, show_name: false, show_icon: false });
      await customElements.whenDefined("hui-button-card");
      el.hass = this._h;
      el.style.display = "none";
      this.shadowRoot.appendChild(el);
      await el.updateComplete;
      if (typeof el._handleAction === "function") el._handleAction({ detail: { action: "tap" } });
      else throw new Error("no handler");
      setTimeout(() => el.remove(), 2000);
      return;
    } catch (e) { /* fall back to the event */ }
    this.dispatchEvent(new CustomEvent("hass-action", { bubbles: true, composed: true, detail: { action: "tap", config: { tap_action: tap } } }));
  }
  _call(domain, service, data) { this._h.callService(domain, service, data); }
  _go(path) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
  _base() { const p = location.pathname.split("/").filter(Boolean); return "/" + (p[0] || "lovelace"); }

  // --- values a room shows ---
  _roomNow(r) {
    const h = this._h;
    const on = r.lights.filter((l) => this._st(l)?.state === "on");
    let t = null;
    for (const c of r.climate) { const v = num(this._st(c)?.attributes?.current_temperature); if (v != null) { t = v; break; } }
    if (t == null) for (const s of r.temp) { const v = num(this._st(s)?.state); if (v != null) { t = v; break; } }
    const hum = r.hum.map((s) => num(this._st(s)?.state)).find((v) => v != null) ?? null;
    const co2 = r.co2.map((s) => num(this._st(s)?.state)).find((v) => v != null) ?? null;
    const occ = r.occ.some((o) => this._st(o)?.state === "on");
    const moodKey = r.mood ? this._st(r.mood)?.state : null;
    const mood = moodKey && MOOD[moodKey] ? MOOD[moodKey] : null;
    // the colour the room's lights show now, for the glow
    let glow = null;
    for (const l of on) {
      const a = this._st(l).attributes;
      if (Array.isArray(a.rgb_color)) { glow = `rgb(${a.rgb_color.join(",")})`; break; }
    }
    return { on: on.length, n: r.lights.length, t, hum, co2, occ, moodKey, mood, glow: r.ownColor ? r.c : glow || r.c, color: r.c };
  }
  _moodName(k) { const m = MOOD[k]; return m ? (m[lang(this._h)] || m.en) : k; }

  // --- home ---
  _sentence() {
    const t = this.t, h = this._h, bits = [];
    const hr = new Date().getHours();
    const greet = hr < 5 ? t.night : hr < 11 ? t.morning : hr < 18 ? t.day : hr < 23 ? t.evening : t.night;
    for (const r of this._home.rooms) {
      const n = this._roomNow(r);
      if (n.on && n.moodKey && MOOD[n.moodKey] && n.moodKey !== "auto") { bits.push(t.inMood(esc(r.name), this._moodName(n.moodKey))); break; }
    }
    const m = this._machines().find((x) => x.left != null);
    if (m) bits.push(t.done(esc(m.name), `${m.left} ${t.min}`));
    const cheap = this._cheap();
    if (cheap) bits.push(t.cheap(cheap[0], cheap[1]));
    if (!bits.length) {
      const people = this._people(), home = people.filter((p) => p.home).length;
      bits.push(people.length && home === people.length ? t.allHome : home ? t.home(home) : t.nobodyHome);
    }
    const last = bits.pop();
    return `${greet}. ${bits.length ? bits.join(", ") + ` ${t.and} ` + last : last.charAt(0).toUpperCase() + last.slice(1)}.`;
  }
  _people() {
    // the people the owner chose (persons or a phone), else every person in use - one nobody knows where is is left out
    const chosen = (this._draft || this._c.layout || {}).people;
    const list = Array.isArray(chosen) ? chosen.map((id) => this._h.states[id]).filter(Boolean)
      : Object.values(this._h.states).filter((s) => s.entity_id.startsWith("person.") && !["unknown", "unavailable"].includes(s.state));
    return list
      .map((s) => ({ id: s.entity_id, name: s.attributes.friendly_name || s.entity_id, home: s.state === "home", pic: s.attributes.entity_picture,
        where: s.state === "home" ? this.t.homeTxt : s.state === "not_home" ? this.t.away : ["unknown", "unavailable"].includes(s.state) ? "" : (this._h.states[`zone.${s.state}`]?.attributes?.friendly_name || s.state) }));
  }
  _weather() {
    const w = Object.values(this._h.states).find((s) => s.entity_id.startsWith("weather.") && s.state !== "unavailable");
    return w ? { t: num(w.attributes.temperature), cond: w.state, unit: w.attributes.temperature_unit || "°" } : null;
  }
  // morning, day, evening or night: what the home page puts first
  _period(d = new Date()) { const hr = d.getHours(); return hr >= 5 && hr < 10 ? "morning" : hr < 15 && hr >= 10 ? "day" : hr >= 15 && hr < 21 ? "evening" : "night"; }
  // "Right now" chips: what matters at this time of day - nothing to set up, only what the home has
  _nowChips() {
    const h = this._h, dk = da(h), P = this._period(), out = [], st = Object.values(h.states);
    const chip = (icon, text, act = "", extra = "") => `<button class="nc" ${act ? `data-act="${act}"` : "disabled"} ${extra}><ha-icon icon="${icon}"></ha-icon><span>${text}</span></button>`;
    const w = this._weather(), ws = st.find((x) => x.entity_id.startsWith("weather.") && x.state !== "unavailable");
    const done = Object.values(h.states).filter((x) => x.entity_id.startsWith("sensor.") && x.attributes.kind && "finish_time" in x.attributes && x.state === "done");
    // open windows and doors: one per device (a window with three sensors is one window), never a machine's door
    const APPL = /vask|wash|opvask|dish|t[øo]rre|dry|ovn|oven|k[øo]l|fridge|frys|freez|mikro|micro|skab|cabinet|postkasse|mailbox/i;
    const openDev = new Set(st.filter((x) => x.entity_id.startsWith("binary_sensor.") && ["window", "door", "opening", "garage_door"].includes(x.attributes.device_class)
      && x.state === "on" && !APPL.test(`${x.entity_id} ${x.attributes.friendly_name || ""}`)).map((x) => h.entities?.[x.entity_id]?.device_id || x.entity_id));
    const open = [...openDev];
    // door locks - not a charger's authorisation or a child lock
    const unlocked = st.filter((x) => x.entity_id.startsWith("lock.") && x.state === "unlocked" && !/auth|charg|lader|keba|wallbox|easee|zaptec|evse|child|b[øo]rn/i.test(`${x.entity_id} ${x.attributes.friendly_name || ""}`));
    const lit = this._home.rooms.flatMap((r) => r.lights).filter((l) => this._st(l)?.state === "on");
    // bins: one chip for the nearest pickup day, short names ("Tekstilaffald" -> "Tekstil"), "+2" for more
    const due = this._waste().filter((x) => x.days <= 1 || (P === "morning" && x.days <= 2));
    if (due.length) {
      const d0 = due[0].days, same = due.filter((x) => x.days === d0);
      const short = (n) => n.replace(/\s*(affald|waste|bin|collection|m[üu]ll|afval|avfall)$/i, "").replace(/(affald|waste)$/i, "").replace(/^(.)/, (c) => c.toUpperCase()).trim() || n;
      const when = d0 <= 0 ? (dk ? "I dag" : "Today") : d0 === 1 ? (dk ? "I morgen" : "Tomorrow") : (dk ? `Om ${d0} dage` : `In ${d0} days`);
      const names = same.slice(0, 2).map((x) => esc(short(x.name))).join(", "), more = due.length - Math.min(2, same.length);
      out.push(chip("mdi:trash-can-outline", `${when}: ${names}${more > 0 ? ` <em class="ncm">+${more}</em>` : ""}`, "waste", d0 <= 1 ? 'data-soon="1"' : ""));
    }
    const bd = this._birthday(); if (bd) out.push(chip("mdi:cake-variant", `${dk ? "Tillykke" : "Happy birthday"} · ${esc(bd)}`));
    if (P === "morning" && w) out.push(chip(WXI[w.cond] || "mdi:weather-partly-cloudy", `${w.t != null ? Math.round(w.t) + "° · " : ""}${esc(ws && h.formatEntityState ? h.formatEntityState(ws) : w.cond)}`));
    if ((P === "morning" || P === "day") && this._cheap()) out.push(chip("mdi:lightning-bolt", `${dk ? "Billig strøm" : "Cheap power"} ${this._cheap().join("–")}`, "go", 'data-path="energi"'));
    for (const m of done) out.push(chip("mdi:check-circle", `${esc(m.attributes.name || m.attributes.friendly_name || "")} ${dk ? "er færdig" : "is done"}`, "go", 'data-path="maskiner"'));
    if (P === "evening") {
      const liv = this._home.rooms.find((r) => r.k === "living" && r.mood && (this._st(r.mood)?.attributes?.options || []).includes("cosy"));
      for (const k of ["cosy", "film"]) if (liv && (this._st(liv.mood).attributes.options || []).includes(k))
        out.push(chip(k === "film" ? "mdi:movie-open" : "mdi:candle", `${this._moodName(k)} · ${esc(liv.name)}`, "mood", `data-id="${esc(liv.mood)}" data-opt="${k}"`));
    }
    if (P === "night" || P === "evening") {
      if (open.length) out.push(chip("mdi:window-open-variant", dk ? `${open.length} ${open.length === 1 ? "vindue eller dør åben" : "vinduer eller døre åbne"}` : `${open.length} ${open.length === 1 ? "window or door open" : "windows or doors open"}`));
      if (unlocked.length) out.push(chip("mdi:lock-open-variant", `${dk ? "Lås" : "Lock"} ${esc(unlocked[0].attributes.friendly_name || "")}`, "lock", `data-id="${esc(unlocked.map((x) => x.entity_id).join(","))}"`));
    }
    if (P === "night" && lit.length) out.push(chip("mdi:lightbulb-off", dk ? `Sluk ${lit.length} lys` : `Turn off ${lit.length} lights`, "alloff"));
    return out.length ? `<div class="nows">${out.join("")}</div>` : "";
  }
  _machines() {
    // Appliance Watch: a status sensor per machine with kind, finish_time and progress
    return Object.values(this._h.states).filter((s) => s.entity_id.startsWith("sensor.") && s.attributes.kind && "finish_time" in s.attributes)
      .filter((s) => s.state === "running").map((s) => {
        const ft = s.attributes.finish_time ? new Date(s.attributes.finish_time) : null;
        const left = ft && !isNaN(ft) ? Math.max(0, Math.round((ft - Date.now()) / 60000)) : null;
        return { name: s.attributes.name || s.attributes.friendly_name, left, progress: num(s.attributes.progress), kind: s.attributes.kind };
      });
  }
  _ep() { return this._st("sensor.energipilot")?.attributes || null; }
  _cheap() {
    const ch = (this._ep()?.cheapest || []).map((x) => new Date(x)).filter((d) => !isNaN(d) && d > Date.now() - 3600e3).sort((a, b) => a - b);
    if (!ch.length) return null;
    const hm = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    let end = 0; const step = ch.length > 1 ? ch[1] - ch[0] : 3600e3;
    while (end + 1 < ch.length && ch[end + 1] - ch[end] === step) end++;
    return [hm(ch[0]), hm(new Date(ch[end].getTime() + step))];
  }
  _energyDock() {
    const ep = this._ep(), r = ep?.roles || {}, out = [];
    const w = (id) => { const s = this._st(id); if (!s) return null; let v = num(s.state); if (v == null) return null; if (String(s.attributes.unit_of_measurement).toLowerCase() === "kw") v *= 1000; return v; };
    const pv = w(r.pv_power); if (pv != null) out.push([`${fmt(this._h, pv / 1000)} kW`, this.t.sun]);
    const soc = num(this._st(r.battery_soc)?.state); if (soc != null) out.push([`${Math.round(soc)} %`, this.t.battery]);
    const price = this._st("sensor.energipilot_pris_nu");
    if (price && num(price.state) != null) out.push([`${fmt(this._h, num(price.state), 2)} ${price.attributes.unit_of_measurement?.split("/")[0] || ""}`.trim(), this.t.price]);
    const ppl = this._people(); if (ppl.length) out.push([String(ppl.filter((p) => p.home).length), this.t.peopleHome]);
    return out;
  }
  _pricePlan() {
    const plan = (this._ep()?.plan || []).slice(0, 18);
    if (plan.length < 4) return null;
    const ps = plan.map((p) => num(p.price)).filter((v) => v != null), lo = Math.min(...ps), hi = Math.max(...ps);
    return plan.map((p) => { const v = num(p.price); const x = hi > lo ? (v - lo) / (hi - lo) : .5; return { x, c: x < .34 ? "#7dffcf" : x > .66 ? "#ff7a7a" : "#ffd36b" }; });
  }

  _header(title) {
    const h = this._h, now = new Date();
    // 12-hour locales: "4:01" big and "PM" small beside it, so the clock stays on one line
    const parts = new Intl.DateTimeFormat(h.locale?.language || "da", { hour: "numeric", minute: "2-digit" }).formatToParts(now);
    const time = parts.filter((p) => p.type !== "dayPeriod").map((p) => esc(p.value)).join("").trim(), ampm = parts.find((p) => p.type === "dayPeriod")?.value;
    const date = now.toLocaleDateString(h.locale?.language || "da", { weekday: "long", day: "numeric", month: "long" });
    const ws = Object.values(h.states).find((s) => s.entity_id.startsWith("weather.") && s.state !== "unavailable");
    const w = this._weather();
    return `<div class="sky"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>${AURORA}${!title && this._c.design === "sol" ? this._sunArc() : ""}
      <div class="top"><div>${title ? `<div class="ptitle">${esc(title)}</div>` : `<div class="time">${time}${ampm ? `<small class="ap">${esc(ampm)}</small>` : ""}</div>`}<div class="date">${esc(date)}${this._c.design === "sol" && !title && w ? `<span class="dwx"><ha-icon icon="${WXI[w.cond] || "mdi:weather-partly-cloudy"}"></ha-icon>${w.t != null ? Math.round(w.t) + "° " : ""}${esc(h.formatEntityState && ws ? h.formatEntityState(ws) : w.cond)}</span>` : ""}</div></div>
        <div class="wx">${w ? `<b>${w.t != null ? Math.round(w.t) + "°" : ""}</b>${esc(h.formatEntityState && ws ? h.formatEntityState(ws) : w.cond)}` : ""}
        ${!title && this._pipeFor(null) && this._c.design !== "sol" ? `<button class="mic" data-act="assist" data-id="${esc(this._pipeFor(null))}" aria-label="Assist"><ha-icon icon="mdi:microphone"></ha-icon></button>` : ""}</div></div>
      ${!title && this._pipeFor(null) && this._c.design === "sol" ? `<button class="mic hmic" data-act="assist" data-id="${esc(this._pipeFor(null))}" aria-label="Assist"><ha-icon icon="mdi:microphone"></ha-icon></button>` : ""}`;
  }
  // Horisont: the day as an arc - where the sun is, when it rose and sets
  _sunArc() {
    const s = this._st("sun.sun"); if (!s) return "";
    const a = s.attributes, up = s.state === "above_horizon", hm = (x) => x ? new Date(x).toLocaleTimeString(this._h.locale?.language || "da", { hour: "numeric", minute: "2-digit" }) : "";
    const az = num(a.azimuth), f = up && az != null ? Math.max(0, Math.min(1, (az - 90) / 180)) : (az != null && az > 180 ? 1 : 0);
    const ang = Math.PI * (1 - f), cx = 195, cy = 190, r = 160, sx = cx + r * Math.cos(ang), sy = cy - r * Math.sin(ang) * (up ? 1 : -.25);
    return `<svg class="sunarc" viewBox="0 0 390 230" preserveAspectRatio="xMidYMin meet"><path d="M35 190 A160 160 0 0 1 355 190" fill="none" stroke="rgba(255,245,230,.4)" stroke-width="1.5" stroke-dasharray="2 5"/>
      ${up ? `<path d="M35 190 A160 160 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}" fill="none" stroke="#fff3d6" stroke-width="2.5"/>` : ""}
      <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="28" fill="#fff0c0" opacity="${up ? .25 : .08}"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="14" fill="${up ? "#fff4d0" : "#c9c3ff"}"/>
      <line x1="0" y1="190" x2="390" y2="190" stroke="rgba(255,245,230,.45)" stroke-width="1"/>
      <text x="22" y="212" fill="rgba(255,245,230,.85)" font-size="11" letter-spacing="1.5">↑ ${hm(a.next_rising)}</text><text x="368" y="212" fill="rgba(255,245,230,.85)" font-size="11" text-anchor="end" letter-spacing="1.5">${hm(a.next_setting)} ↓</text></svg>`;
  }
  _floorTabs() {
    const floors = this._home.floors.length ? this._home.floors : [{ floor_id: null, name: "" }];
    const tab = this._floor && floors.some((f) => f.floor_id === this._floor) ? this._floor : floors[0].floor_id;
    const rooms = this._home.rooms.filter((r) => !this._home.floors.length || r.floor === tab || (!r.floor && tab === floors[0].floor_id));
    const bar = floors.length > 1 ? floors.map((f) => { const n = this._home.rooms.filter((r) => r.floor === f.floor_id && r.lights.some((l) => this._st(l)?.state === "on")).length;
      return `<button class="fl ${f.floor_id === tab ? "on" : ""}" data-act="floor" data-id="${esc(f.floor_id)}">${esc(f.name)}${n ? `<span class="cnt">${n}</span>` : ""}</button>`; }).join("") : "";
    return { rooms, bar };
  }
  _homeHtml() {
    const t = this.t, h = this._h;
    if (this._editing) return this._editHtml();
    const { rooms: all, bar } = this._floorTabs();
    const arr = this._arr?.home, rooms = all.filter((r) => arr || !r.hidden);
    const tile = (r) => {
      const n = this._roomNow(r);
      let sub = n.on ? (n.mood ? `${this._moodName(n.moodKey)} · ${t.lightsOn(n.on)}` : t.lightsOn(n.on)) : (n.hum != null && !r.lights.length ? `${Math.round(n.hum)} %` : n.occ ? t.someone : t.off);
      // a machine running in the room says so on its tile
      const run = r.machines.map((m) => this._st(m)).find((x) => x?.state === "running");
      if (run) { const ft = run.attributes.finish_time ? new Date(run.attributes.finish_time) : null; const left = ft && !isNaN(ft) ? Math.max(0, Math.round((ft - Date.now()) / 60000)) : null; sub = `${run.attributes.name || ""}${left != null ? ` · ${left} ${t.min}` : ""}`; }
      const busy = n.on * 2 + (n.occ ? 2 : 0) + (run ? 2 : 0) + (n.mood ? 1 : 0), size = busy >= 4 ? "l" : busy >= 2 ? "m" : "s";
      return `<button class="r ${n.on ? "on" : ""} sz-${size} ${r.hidden ? "gone" : ""}" style="--c:${n.glow};--rc:${n.color}" data-act="room" data-id="${esc(r.id)}" data-hb="${esc(r.id)}">${
        this._canArrange() ? `<span class="beye" data-act="hhide" data-id="${esc(r.id)}"><ha-icon icon="${r.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline"}"></ha-icon></span>` : ""}
        <div class="hd"><ha-icon icon="${esc(r.icon)}"></ha-icon><span class="tflags">${this._roomFlags(r, true)}</span><span class="t">${n.t != null ? fmt(h, n.t) : ""}</span></div>
        <div><div class="n">${esc(r.name)}</div><div class="s">${esc(sub)}</div></div></button>`;
    };
    const canEdit = h.user?.is_admin && this._dashPath();
    // two columns on a wide screen: the house on the left, the rooms on the right (one column on a phone)
    return `<div class="wrap home ${arr ? "arranging" : ""}"><div class="hl">${this._header()}
      <div class="say">${this._sentence()}</div>
      <div class="slot">${this._nowChips()}</div>
      <div class="slot">${["day", "evening"].includes(this._period()) ? this._mealLine() : ""}</div>
      <div class="slot">${this._agendaHtml()}</div>
      <div class="slot">${this._people().length ? this._peopleRow() : ""}</div></div><div class="hr">
      <div class="floors">${bar}${canEdit ? `<button class="pen" data-act="edit" aria-label="${da(h) ? "Rediger" : "Edit"}"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>` : ""}</div>
      <div class="rooms">${rooms.length ? rooms.map(tile).join("") : `<div class="empty">${esc(t.nothing)}</div>`}</div>
      ${this._discoverLink()}
    </div>${arr ? this._arrDone() : ""}${this._wasteSheet()}</div>`;
  }
  _arrDone() { return `<button class="arrdone" data-act="arrdone">${da(this._h) ? "Færdig" : "Done"}</button>`; }
  // ---- Opdag ----
  _discoverLink() {
    const h = this._h, dk = da(h), have = new Set(h.config?.components || []), n = APPS.filter((a) => !have.has(a.d)).length;
    return `<button class="dlink" data-act="go" data-path="opdag"><ha-icon icon="mdi:compass-outline"></ha-icon><span>${n ? (dk ? `Opdag ${n} apps mere` : `Discover ${n} more apps`) : (dk ? "Opdag og støt" : "Discover and support")}</span><span class="cup">☕</span></button>`;
  }
  _discoverHtml() {
    const h = this._h, dk = da(h), have = new Set(h.config?.components || []);
    const mine = APPS.filter((a) => have.has(a.d)), more = APPS.filter((a) => !have.has(a.d));
    const gh = (a) => `https://github.com/Clahen86/${a.repo}`;
    const hacs = (a) => `https://my.home-assistant.io/redirect/hacs_repository/?owner=Clahen86&repository=${a.repo}&category=integration`;
    const big = (a) => `<div class="app" style="--ac:${a.c}"><a class="ahd" href="${gh(a)}" target="_blank" rel="noopener"><span class="aic"><ha-icon icon="${a.i}"></ha-icon></span><span><b>${esc(dk && a.nda ? a.nda : a.n)}</b><small>${esc(dk ? a.da : a.en)}</small></span></a>
      <div class="abt"><a class="get" href="${hacs(a)}" target="_blank" rel="noopener"><ha-icon icon="mdi:download"></ha-icon>${dk ? "Hent" : "Get"}</a><a href="${gh(a)}" target="_blank" rel="noopener">${dk ? "Læs mere" : "Read more"}</a></div></div>`;
    const small = (a) => `<a class="mine" style="--ac:${a.c}" href="${gh(a)}" target="_blank" rel="noopener"><span class="aic"><ha-icon icon="${a.i}"></ha-icon></span><b>${esc(dk && a.nda ? a.nda : a.n)}</b><ha-icon class="ok" icon="mdi:check-circle"></ha-icon></a>`;
    return `<div class="wrap disc">${this._header(dk ? "Opdag" : "Discover")}
      <div class="say">${more.length ? (dk ? `Dash Pilot bliver bedre med <b>flere apps</b>. De er gratis og passer ind i dit design.` : `Dash Pilot gets better with <b>more apps</b>. They are free and fit your design.`) : (dk ? "Du har <b>alle apps</b>. Tak!" : "You have <b>every app</b>. Thank you!")}</div>
      ${more.length ? `<div class="sec"><span>${dk ? "Prøv også" : "Try also"}</span></div><div class="apps">${more.map(big).join("")}</div>` : ""}
      ${mine.length ? `<div class="sec"><span>${dk ? "Dine apps" : "Your apps"}</span></div><div class="mines">${mine.map(small).join("")}</div>` : ""}
      <a class="kofi" href="${KOFI}" target="_blank" rel="noopener"><span class="cup">☕</span><span><b>${dk ? "Giv en kop kaffe" : "Buy me a coffee"}</b><small>${dk ? "Alle apps er gratis og laves i fritiden. Kan du lide dem, gør en kop kaffe en stor forskel." : "Every app is free and made in spare time. If you like them, a coffee makes a big difference."}</small></span><ha-icon icon="mdi:heart"></ha-icon></a>
      <div class="ver">Dash Pilot ${VERSION}</div></div>`;
  }
  // ---- edit mode ----
  _dashPath() { const p = location.pathname.split("/").filter(Boolean)[0]; return p && p !== "lovelace" ? p : (this._c.layout_dashboard || null); }
  _ucEditHtml() {
    const h = this._h, dk = da(h), d = this._draft, pg = this._ucFor || "home";
    const pages = [["home", dk ? "Hjem" : "Home"], ["energy", dk ? "Energi" : "Energy"], ["lights", dk ? "Lys" : "Light"], ["heat", dk ? "Varme" : "Heating"],
      ["machines", dk ? "Maskiner" : "Machines"], ["food", dk ? "Mad" : "Food"], ...this._home.rooms.map((r) => [r.id, (d.rooms[r.id]?.name || r.name)])];
    const mine = d.cards[pg] || [];
    return `<div class="sec"><span>${dk ? "Egne kort" : "Your own cards"}</span></div>
      <div class="ucbox"><select data-epage>${pages.map(([k, n]) => `<option value="${esc(k)}" ${k === pg ? "selected" : ""}>${esc(n)}${(d.cards[k] || []).length ? ` (${d.cards[k].length})` : ""}</option>`).join("")}</select>
        ${mine.map((c, i) => { const l = cardLabel(h, c); return `<div class="ucrow"><ha-icon icon="mdi:card-outline"></ha-icon><span><b>${esc(l.name)}</b><small>${esc(l.type)}</small></span>
          ${i ? `<button data-act="ucup" data-i="${i}" aria-label="${dk ? "Op" : "Up"}"><ha-icon icon="mdi:arrow-up"></ha-icon></button>` : ""}<button data-act="ucdel" data-i="${i}" aria-label="${dk ? "Fjern" : "Remove"}"><ha-icon icon="mdi:close"></ha-icon></button></div>`; }).join("")}
        <button class="ucadd" data-act="ucadd"><ha-icon icon="mdi:plus"></ha-icon>${dk ? "Tilføj kort" : "Add a card"}</button>
        <div class="mdesc">${dk ? "Vælg et kort fra dine andre dashboards. Det får Dash Pilots farver og vises nederst på siden." : "Pick a card from your other dashboards. It gets Dash Pilot's colours and shows at the bottom of the page."}</div></div>`;
  }
  _ucSheet() {
    if (!this._ucPick) return "";
    const h = this._h, dk = da(h);
    const head = `<div class="sh"><b>${dk ? "Tilføj kort" : "Add a card"}</b><button data-act="ucclose">${dk ? "Luk" : "Close"}</button></div>`;
    if (!this._scan) return `<div class="sheet uc-sheet">${head}<div class="mdesc">${dk ? "Kigger i dine dashboards …" : "Looking through your dashboards …"}</div></div>`;
    if (!this._scan.length) return `<div class="sheet uc-sheet">${head}<div class="mdesc">${dk ? "Ingen kort fundet på dine andre dashboards." : "No cards found on your other dashboards."}</div></div>`;
    let last = "";
    const rows = this._scan.map((x, i) => {
      const l = cardLabel(h, x.cfg), grp = `${x.dash}${x.view ? " · " + x.view : ""}`;
      const head2 = grp !== last ? `<div class="ucgrp">${esc(grp)}</div>` : ""; last = grp;
      return `${head2}<button class="ucpick" data-act="ucpick" data-i="${i}"><ha-icon icon="${ENERGY_CARDS.includes(x.cfg.type) ? "mdi:lightning-bolt" : "mdi:card-outline"}"></ha-icon><span><b>${esc(l.name)}</b><small>${esc(l.type)}</small></span><ha-icon icon="mdi:plus"></ha-icon></button>`;
    }).join("");
    return `<div class="sheet uc-sheet">${head}<div class="uclist">${rows}</div></div>`;
  }
  _editHtml() {
    const t = this.t, h = this._h, dk = da(h), d = this._draft;
    const { rooms, bar } = this._floorTabs();
    const order = (r) => { const i = d.order.indexOf(r.id); return i < 0 ? 1e6 : i; };
    const list = [...rooms].sort((a, b) => order(a) - order(b));
    const tile = (r) => {
      const o = d.rooms[r.id] || {}, hidden = d.hidden.includes(r.id), c = o.color || r.c0 || r.c;
      return `<div class="r edit ${hidden ? "gone" : ""} ${this._drag === r.id ? "dragging" : ""}" style="--c:${c};--rc:${c}" data-room="${esc(r.id)}">
        <div class="hd"><ha-icon icon="${esc(o.icon || r.icon)}"></ha-icon><span class="grip" data-grip="${esc(r.id)}"><ha-icon icon="mdi:drag"></ha-icon></span></div>
        <div><div class="n">${esc(o.name || r.name)}</div>
        <div class="etools"><button data-act="ehide" data-id="${esc(r.id)}" aria-label="${dk ? "Skjul" : "Hide"}"><ha-icon icon="${hidden ? "mdi:eye-off-outline" : "mdi:eye-outline"}"></ha-icon></button>
          <button data-act="estyle" data-id="${esc(r.id)}" aria-label="${dk ? "Farve og ikon" : "Colour and icon"}"><ha-icon icon="mdi:palette-outline"></ha-icon></button></div></div></div>`;
    };
    // people: every person and every phone (a device tracker that knows where it is)
    const cands = Object.values(h.states).filter((s) => s.entity_id.startsWith("person.") || (s.entity_id.startsWith("device_tracker.") && s.attributes.source_type === "gps"));
    const chosen = Array.isArray(d.people) ? d.people : this._people().map((p) => p.id);
    const sheet = this._styleFor ? (() => {
      const r = this._home.rooms.find((x) => x.id === this._styleFor), o = d.rooms[r.id] || {};
      return `<div class="sheet"><div class="sh"><b>${esc(o.name || r.name)}</b><button data-act="estyle" data-id="">${dk ? "Luk" : "Close"}</button></div>
        <label class="nm">${dk ? "Navn" : "Name"}<input data-ename="${esc(r.id)}" value="${esc(o.name || r.name)}"></label>
        <div class="pal">${PALETTE.map((c) => `<button class="${(o.color || r.c) === c ? "on" : ""}" style="--c:${c}" data-act="ecolor" data-id="${esc(r.id)}" data-c="${c}"></button>`).join("")}</div>
        <div class="ics">${ICONS.map((i) => `<button class="${(o.icon || r.icon) === i ? "on" : ""}" data-act="eicon" data-id="${esc(r.id)}" data-i="${i}"><ha-icon icon="${i}"></ha-icon></button>`).join("")}</div></div>`;
    })() : "";
    return `<div class="wrap home editing">${this._header()}
      <div class="say small">${dk ? "Træk rummene på plads. Tryk på øjet for at skjule et rum, og på paletten for farve, ikon og navn." : "Drag the rooms into place. Tap the eye to hide a room, the palette for colour, icon and name."}</div>
      <div class="sec"><span>${dk ? "Design" : "Design"}</span></div>
      <div class="chips ppick">${[["nordlys", "Nordlys", "Aurora"], ["dybhav", "Dybhav", "Deep sea"], ["sol", "Horisont", "Horizon"], ["paper", "E-papir", "E-paper"]].map(([k, a, b]) => `<button class="${(d.design || this._c.design) === k ? "on" : ""}" data-act="edesign" data-id="${k}">${dk ? a : b}</button>`).join("")}</div>
      <div class="sec"><span>${dk ? "Personer" : "People"}</span></div>
      <div class="chips ppick">${cands.map((s) => `<button class="${chosen.includes(s.entity_id) ? "on" : ""}" data-act="eperson" data-id="${esc(s.entity_id)}">${esc(s.attributes.friendly_name || s.entity_id)}</button>`).join("")}</div>
      <div class="floors">${bar}</div>
      <div class="rooms">${list.map(tile).join("")}</div>
      ${this._ucEditHtml()}
      ${sheet}${this._ucSheet()}
      <div class="ebar"><button data-act="ereset">${dk ? "Nulstil" : "Reset"}</button><button data-act="ecancel">${dk ? "Fortryd" : "Cancel"}</button><button class="go" data-act="esave">${dk ? "Færdig" : "Done"}</button></div></div>`;
  }
  _startEdit() {
    const L = this._c.layout || {};
    this._draft = { order: [...(L.order || this._home.rooms.map((r) => r.id))], hidden: [...(L.hidden || [])], rooms: JSON.parse(JSON.stringify(L.rooms || {})),
      people: Array.isArray(L.people) ? [...L.people] : null, cards: JSON.parse(JSON.stringify(L.cards || {})) };
    this._ucFor = this._ucFor || "home";
    for (const r of this._home.rooms) if (!this._draft.order.includes(r.id)) this._draft.order.push(r.id);
    this._designAtEdit = this._c.design;
    this._editing = true; this._sig = null; this._render();
  }
  async _saveEdit(reset) {
    const path = this._dashPath();
    const d = this._draft, cards = Object.fromEntries(Object.entries(d.cards || {}).filter(([, v]) => v.length));
    const layout = reset ? undefined : { order: d.order, hidden: d.hidden, rooms: d.rooms, ...(Array.isArray(d.people) ? { people: d.people } : {}), ...(Object.keys(cards).length ? { cards } : {}) };
    try {
      const cfg = await this._h.callWS({ type: "lovelace/config", url_path: path });
      if (!cfg?.strategy) throw new Error("not a Dash Pilot dashboard");
      const strategy = { ...cfg.strategy }; if (layout) strategy.layout = layout; else delete strategy.layout;
      if (d.design) strategy.design = d.design;
      await this._h.callWS({ type: "lovelace/config/save", url_path: path, config: { ...cfg, strategy } });
      this._c = { ...this._c, layout };  // the dashboard reloads with it; until then this card shows it
      this._home = applyLayout(buildHome(this._h), layout);
    } catch (e) { console.warn("Dash Pilot: could not save the layout", e); }
    this._editing = false; this._draft = null; this._styleFor = null; this._sig = null; this._render();
  }
  async _saveLayout(change) {
    const path = this._dashPath(); if (!path) return;
    const layout = change(JSON.parse(JSON.stringify(this._c.layout || {})));
    this._c = { ...this._c, layout };
    this._home = applyLayout(buildHome(this._h), layout);
    this._sig = null; this._render();
    try {
      const cfg = await this._h.callWS({ type: "lovelace/config", url_path: path });
      if (!cfg?.strategy) return;
      await this._h.callWS({ type: "lovelace/config/save", url_path: path, config: { ...cfg, strategy: { ...cfg.strategy, layout } } });
    } catch (e) { console.warn("Dash Pilot: could not save", e); }
  }
  _canArrange() { return !!(this._h?.user?.is_admin && this._dashPath()) && ["home", "room"].includes(this._c.mode) && !this._editing; }
  _arrEnd() { this._arr = null; this._sig = null; this._render(); }
  // the order on the page now, saved: rooms (home, by floor - the other floors keep their places) or a room's blocks
  _arrSave() {
    const root = this._box; if (!root) return;
    if (this._c.mode === "room") {
      const id = this._c.area, keys = [...root.querySelectorAll("[data-blk]")].map((e) => e.dataset.blk);
      this._saveLayout((L) => { const o = (L.rooms = L.rooms || {})[id] = { ...(L.rooms?.[id] || {}) }; o.blocks = keys; return L; });
    } else {
      const here = [...root.querySelectorAll("[data-hb]")].map((e) => e.dataset.hb);
      this._saveLayout((L) => {
        const all = (L.order && L.order.length ? [...L.order] : this._home.rooms.map((r) => r.id));
        for (const r of this._home.rooms) if (!all.includes(r.id)) all.push(r.id);
        const slots = all.map((x, i) => (here.includes(x) ? i : -1)).filter((i) => i >= 0);
        slots.forEach((pos, n) => { all[pos] = here[n]; });
        L.order = all; return L;
      });
    }
  }
  _arrHide(key) {
    if (this._c.mode === "room") {
      const id = this._c.area;
      this._saveLayout((L) => { const o = (L.rooms = L.rooms || {})[id] = { ...(L.rooms?.[id] || {}) }; const h = new Set(o.bhide || []);
        h.has(key) ? h.delete(key) : h.add(key); o.bhide = [...h]; return L; });
    } else this._saveLayout((L) => { const h = new Set(L.hidden || []); h.has(key) ? h.delete(key) : h.add(key); L.hidden = [...h]; return L; });
  }
  // the page's own scroller (Home Assistant scrolls the view, not always the window)
  _lpGo() {
    const lp = this._lp; if (!lp) return;
    if (!this._arr) {
      // (not drawn again: the element under the finger must stay the same, or the phone takes the touch for a scroll)
      this._arr = this._c.mode === "room" ? { room: this._c.area } : { home: true };
      this._box?.querySelector(".wrap")?.classList.add("arranging");
      navigator.vibrate?.(15);
    }
    const el = this._box?.querySelector(`[data-blk="${CSS.escape(lp.key)}"],[data-hb="${CSS.escape(lp.key)}"]`); if (!el) { this._lp = null; return; }
    const r = el.getBoundingClientRect();
    Object.assign(lp, { drag: true, el, gx: lp.x - r.left, gy: lp.y - r.top, cx: lp.cx ?? lp.x, cy: lp.cy ?? lp.y, sc: this._scroller() });
    el.classList.add("lift"); el.style.pointerEvents = "none";
    try { el.setPointerCapture?.(lp.id); } catch (e) { /* a synthetic pointer */ }
    const tick = () => {  // near the top or the bottom: the page scrolls, faster the closer to the edge
      if (!this._lp?.drag) return;
      const H = innerHeight, y = lp.cy, edge = 90;
      const v = y < edge ? -Math.ceil((edge - y) / 6) : y > H - edge ? Math.ceil((y - (H - edge)) / 6) : 0;
      if (v) { lp.sc.scrollBy ? lp.sc.scrollBy(0, v) : (lp.sc.scrollTop += v); this._lpMove(); }
      lp.raf = requestAnimationFrame(tick);
    };
    lp.raf = requestAnimationFrame(tick);
    this._lpMove();
  }
  _lpMove() {
    const lp = this._lp, el = lp?.el; if (!el) return;
    const over = this.shadowRoot.elementFromPoint(lp.cx, lp.cy)?.closest?.(el.dataset.blk != null ? "[data-blk]" : "[data-hb]");
    if (over && over !== el && over.parentElement === el.parentElement) {
      const sib = [...el.parentElement.children];
      if (sib.indexOf(over) > sib.indexOf(el)) over.after(el); else over.before(el);
    }
    el.style.transform = "";
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${lp.cx - lp.gx - r.left}px,${lp.cy - lp.gy - r.top}px) scale(1.03)`;
  }
  // Holidays, by themselves: snow and fairy lights in December, fireworks around midnight on New Year's Eve, spring
  // petals at Easter - in each design's own way, behind nothing important; never on E-paper. Off: layout.festive false.
  _festive(d = new Date()) {
    if (this._c.festive_force) return this._c.festive_force;
    if (this._c.design === "paper" || this._c.layout?.festive === false) return null;
    const m = d.getMonth() + 1, day = d.getDate(), hr = d.getHours();
    if ((m === 12 && day === 31 && hr >= 23) || (m === 1 && day === 1 && hr < 1)) return "newyear";
    if (m === 12 && day <= 26) return "xmas";
    const y = d.getFullYear(), a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7,
      mm = Math.floor((a + 11 * hh + 22 * l) / 451), em = Math.floor((hh + l - 7 * mm + 114) / 31), ed = ((hh + l - 7 * mm + 114) % 31) + 1;
    const easter = new Date(y, em - 1, ed), diff = Math.round((new Date(y, m - 1, day) - easter) / 86400000);
    if (diff >= -3 && diff <= 1) return "easter";
    if (diff === -49) return "party";  // fastelavn (Shrove Sunday)
    if (this._birthday()) return "party";
    if (m === 6 && day === 23 && hr >= 18) return "midsummer";  // Sankt Hans aften: sparks from the bonfire
    if (m === 10 && day === 31 && hr >= 17) return "halloween";
    return null;
  }
  // Bin collection: sensors that count the days to the next pickup (Affald.dk, Waste Collection Schedule and the like),
  // found by their unit (days) or a date, and a name or integration about waste - the common start of their names cut
  // Today's (or, in the evening, tomorrow's) plans from the home's calendars - a school timetable is tagged with the
  // child's name. Not the calendars that only describe the days (holidays, week numbers, workdays, bin days, a device's).
  _agendaCals() {
    const h = this._h, NOT = /workday|helligdag|holiday|feiertag|feestdag|ugenumre|week|kalenderwoche|affald|waste|dantherm|ventil|vacuum|robot|update/i;
    return Object.keys(h.states).filter((id) => id.startsWith("calendar.") && !NOT.test(`${id} ${h.states[id].attributes.friendly_name || ""}`)
      && !/workday|holiday|affalddk|waste_collection|dantherm/.test(h.entities?.[id]?.platform || ""));
  }
  _loadAgenda() {
    const now = Date.now();
    if (this._agT && now - this._agT < 10 * 60000) return;
    this._agT = now;
    const cals = this._agendaCals(); if (!cals.length || !this._h.callApi) return;
    const start = new Date(); start.setHours(0, 0, 0, 0); const end = new Date(start.getTime() + 2 * 86400000);
    const people = Object.values(this._h.states).filter((x) => x.entity_id.startsWith("person.")).map((x) => (x.attributes.friendly_name || "").split(" ")[0]).filter(Boolean);
    Promise.all(cals.map((c) => this._h.callApi("GET", `calendars/${c}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`)
      .then((evs) => { const cn = this._h.states[c]?.attributes?.friendly_name || ""; const who = people.find((p) => new RegExp(`\\b${p}\\b`, "i").test(cn)) || "";
        return (evs || []).map((e) => ({ title: e.summary || "", start: e.start?.dateTime || e.start?.date, allDay: !e.start?.dateTime, who })); }).catch(() => [])))
      .then((all) => { this._agenda = all.flat().filter((e) => e.start && e.title); this._sig = null; this._render(); });
  }
  _agendaHtml() {
    if (!this._agenda) { this._loadAgenda(); return ""; }
    this._loadAgenda();
    const h = this._h, dk = da(h), P = this._period(), today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrowView = P === "evening" || P === "night", day0 = new Date(today.getTime() + (tomorrowView ? 86400000 : 0)), day1 = new Date(day0.getTime() + 86400000);
    const at = (e) => e.allDay ? new Date(String(e.start).slice(0, 10) + "T00:00") : new Date(e.start);
    const list = this._agenda.filter((e) => { const t = at(e); return t >= day0 && t < day1 && (tomorrowView || e.allDay || t.getTime() > Date.now() - 3600000); })
      .sort((a, b) => (b.allDay - a.allDay) || at(a) - at(b));
    // a school timetable has many lessons: the day's first and last per child is enough
    const kids = {}, rows = [];
    for (const e of list) { if (e.who && !e.allDay) { (kids[e.who] = kids[e.who] || []).push(e); continue; } rows.push(e); }
    for (const [who, ev] of Object.entries(kids)) rows.push({ ...ev[0], title: ev.length > 1 ? `${ev[0].title} – ${dk ? "slut" : "until"} ${at(ev[ev.length - 1]).toLocaleTimeString(h.locale?.language || "da", { hour: "2-digit", minute: "2-digit" })}` : ev[0].title, who });
    if (!rows.length) return "";
    rows.sort((a, b) => (b.allDay - a.allDay) || at(a) - at(b));
    const tm = (e) => e.allDay ? (dk ? "Hele dagen" : "All day") : at(e).toLocaleTimeString(h.locale?.language || "da", { hour: "2-digit", minute: "2-digit" });
    return `<div class="card agenda"><h3>${tomorrowView ? (dk ? "I morgen" : "Tomorrow") : (dk ? "I dag" : "Today")}</h3>${rows.slice(0, 6).map((e) => `<div class="ag"><span class="agt">${esc(tm(e))}</span><span class="agn">${esc(e.title)}</span>${e.who ? `<span class="agw">${esc(e.who)}</span>` : ""}</div>`).join("")}</div>`;
  }
  // tap the bin chip: every kind and when it's picked up, the nearest first
  _wasteSheet() {
    if (!this._wasteOpen) return "";
    const h = this._h, dk = da(h), list = this._waste();
    const when = (d) => d <= 0 ? (dk ? "I dag" : "Today") : d === 1 ? (dk ? "I morgen" : "Tomorrow") : (dk ? `Om ${d} dage` : `In ${d} days`);
    const date = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toLocaleDateString(h.locale?.language || "da", { weekday: "long", day: "numeric", month: "long" }); };
    const icon = (n) => /mad|food|bio|organic|rest/i.test(n) ? "mdi:food-apple-outline" : /pap|papir|paper|card/i.test(n) ? "mdi:package-variant" : /plast/i.test(n) ? "mdi:bottle-soda-outline"
      : /glas|metal|glass/i.test(n) ? "mdi:bottle-wine-outline" : /farlig|hazard|kemi|chemic/i.test(n) ? "mdi:biohazard" : /tekstil|textile|tøj|cloth/i.test(n) ? "mdi:tshirt-crew-outline" : /have|garden|grøn/i.test(n) ? "mdi:leaf" : "mdi:trash-can-outline";
    // (the page is a container, so "fixed" would mean the whole long page: placed where the screen is now instead)
    const off = this._box ? Math.max(0, -this._box.getBoundingClientRect().top) : 0;
    return `<div class="sheet wsheet" data-act="wclose" style="top:${Math.round(off)}px"><div class="wbox"><div class="sh"><b>${dk ? "Skrald" : "Bins"}</b><button data-act="wclose">${dk ? "Luk" : "Close"}</button></div>
      ${list.map((x) => `<div class="wrow ${x.days <= 1 ? "soon" : ""}"><span class="wic"><ha-icon icon="${icon(x.name)}"></ha-icon></span><span class="wn"><b>${esc(x.name)}</b><small>${esc(date(x.days))}</small></span><span class="wd">${esc(when(x.days))}</span></div>`).join("")}</div></div>`;
  }
  _waste() {
    const h = this._h, out = [];
    // only sensors that are about waste themselves - not a filter's "remaining life" or a "rest" of something else
    const WASTE = /affald|waste|garbage|refuse|_bin_|bin_day|skrald|recycl|m[üu]ll|abfall|afval|sopor|avfall|t[øo]mning|renovation|wheelie/i;
    for (const st of Object.values(h.states)) {
      if (!st.entity_id.startsWith("sensor.")) continue;
      const plat = h.entities?.[st.entity_id]?.platform || "", a = st.attributes, nm = `${st.entity_id} ${a.friendly_name || ""}`;
      if (!(/affald|waste_collection|afvalwijzer|recycle|bin_collection/.test(plat) || WASTE.test(nm))) continue;
      if (/n[æa]ste|next|total|update/i.test(nm)) continue;  // the "next of any" summary: each kind is shown on its own
      let days = null;
      if (/^(dag|dage|day|days|d|tage|dagen|dagar)$/i.test(a.unit_of_measurement || "")) days = num(st.state);
      else if (a.daysTo != null) days = num(a.daysTo);
      else if (a.date || /^\d{4}-\d{2}-\d{2}/.test(st.state)) { const d = new Date(String(a.date || st.state).slice(0, 10) + "T00:00"); if (!isNaN(d)) { const t = new Date(); t.setHours(0, 0, 0, 0); days = Math.round((d - t) / 86400000); } }
      if (days == null || days < 0) continue;
      out.push({ id: st.entity_id, name: a.friendly_name || st.entity_id, days, dev: h.entities?.[st.entity_id]?.device_id || plat });
    }
    // "Affalddk Motelvej 13 Rest & Madaffald" -> "Rest & Madaffald": the words every name of the same pickup service
    // starts with go (its address too)
    const groups = {};
    for (const x of out) (groups[x.dev || "-"] = groups[x.dev || "-"] || []).push(x);
    for (const g of Object.values(groups)) {
      if (g.length > 1) {
        const words = g.map((x) => x.name.split(" ")); let k = 0;
        while (words.every((w) => w.length > k + 1 && w[k] === words[0][k])) k++;
        g.forEach((x, i) => { x.name = words[i].slice(k).join(" "); });
      } else g[0].name = g[0].name.replace(/^(affalddk|affald|waste)\s+/i, "");
    }
    return out.sort((a, b) => a.days - b.days);
  }
  // a birthday in one of the home's calendars today ("Lillys fødselsdag") - the calendar's own words
  _birthday() {
    const re = /f[øo]dselsdag|birthday|bday|verjaardag|geburtstag|f[öo]delsedag|anniversaire|compleanno|urodziny/i;
    const c = Object.values(this._h?.states || {}).find((x) => x.entity_id.startsWith("calendar.") && x.state === "on" && re.test(x.attributes.message || ""));
    return c ? c.attributes.message : null;
  }
  _festHtml() {
    const f = this._festive(); if (!f) return "";
    if (f === "newyear") return `<div class="fest fest-newyear" data-keep data-key="fest-newyear">${[0, 1, 2, 3, 4, 5].map((i) => `<i style="--x:${[18, 72, 45, 85, 30, 60][i]}%;--y:${[70, 40, 110, 60, 130, 90][i]}px;--d:${i * 0.7}s;--c:${["#ffd34d", "#ff5c8a", "#7dffcf", "#b59bff", "#ff9a5a", "#5ac8fa"][i]}"></i>`).join("")}</div>`;
    if (f === "halloween") return `<div class="fest fest-halloween" data-keep data-key="fest-halloween"><svg class="bat" viewBox="0 0 64 24"><path fill="#0b0710" d="M32 8c-2-4-5-5-7-3-3-4-9-5-13-2 3 0 5 2 5 4-4-2-10-1-14 3 5-1 9 1 11 4 2-2 5-2 7 0 2-1 4 0 5 2 1-2 3-3 6-3s5 1 6 3c1-2 3-3 5-2 2-2 5-2 7 0 2-3 6-5 11-4-4-4-10-5-14-3 0-2 2-4 5-4-4-3-10-2-13 2-2-2-5-1-7 3z"/></svg></div>`;
    if (f === "xmas" && this._c.design !== "dybhav") {
      // each star its own place, pace and moment, so they twinkle one by one like real stars (a fixed pattern: the same
      // sky every time, no jumping on a redraw)
      let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      const cols = ["#ff5a5a", "#4fdc8a", "#ffd166", "#ffd166", "#ffffff"];
      const stars = Array.from({ length: 46 }, () => `<i style="--x:${(rnd() * 100).toFixed(1)}%;--y:${(rnd() * 460).toFixed(0)}px;--d:-${(rnd() * 9).toFixed(1)}s;--t:${(4 + rnd() * 6).toFixed(1)}s;--c:${cols[Math.floor(rnd() * cols.length)]};--s:${(1 + rnd() * 1.2).toFixed(1)}px"></i>`).join("");
      return `<div class="fest fest-xmas stars" data-keep data-key="fest-xmas-stars">${stars}</div>`;
    }
    return `<div class="fest fest-${f}" data-keep data-key="fest-${f}"></div>`;  // kept between redraws: its animation runs on
  }
  // A tablet on the wall: after two quiet minutes on the home page a calm screen - the clock, the sentence, the sky -
  // dimmed at night; a touch wakes it. Only on a wide screen (a phone sleeps by itself).
  _saver() {
    if (!this._idle || this._c.mode !== "home") return "";
    const h = this._h, now = new Date(), w = this._weather();
    const parts = new Intl.DateTimeFormat(h.locale?.language || "da", { hour: "numeric", minute: "2-digit" }).formatToParts(now);
    const time = parts.filter((p) => p.type !== "dayPeriod").map((p) => esc(p.value)).join("").trim(), ap = parts.find((p) => p.type === "dayPeriod")?.value;
    const date = now.toLocaleDateString(h.locale?.language || "da", { weekday: "long", day: "numeric", month: "long" });
    const hr = now.getHours(), dim = hr >= 23 || hr < 6;
    return `<div class="saver ${dim ? "dim" : ""}" data-act="wake"><div class="sky"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>${AURORA}
      <div class="sv"><div class="stime">${time}${ap ? `<small>${esc(ap)}</small>` : ""}</div><div class="sdate">${esc(date)}${w?.t != null ? ` · ${Math.round(w.t)}°` : ""}</div>
      <div class="ssay">${this._sentence()}</div></div></div>`;
  }
  _idleArm() {
    clearTimeout(this._idleT);
    if (this._c.mode !== "home" || !this._box || this._box.clientWidth < 700 || this._editing) return;
    this._idleT = setTimeout(() => { if (!this._lp && !this._arr) { this._idle = true; this._sig = null; this._render(); } }, 120000);
  }
  _scroller() {
    let n = this;
    while (n) {
      const p = n.parentElement || n.parentNode?.host || null;
      if (p && p instanceof Element) { const st = getComputedStyle(p); if (/(auto|scroll)/.test(st.overflowY) && p.scrollHeight > p.clientHeight + 4) return p; }
      n = p;
    }
    return document.scrollingElement || document.documentElement;
  }
  _peopleRow() {
    return `<div class="ppl">${this._people().map((p) => `<div class="pp ${p.home ? "home" : ""}"><span class="av" ${p.pic ? `style="background-image:url('${esc(p.pic)}')"` : ""}>${p.pic ? "" : esc(p.name.charAt(0))}</span><b>${esc(p.name.split(" ")[0])}</b><small>${esc(p.where)}</small></div>`).join("")}</div>`;
  }
  _appCards() { return this._c.design !== "paper"; }  // our apps' cards are colourful: E-paper draws its own
  _gp(r) { return !!(r.mood && customElements.get("glow-pilot-card") && this._appCards()); }
  _gpSlot(r, hideName) { return `<div class="emb" data-keep data-card="glow-pilot-card" data-area="${esc(r.id)}" data-key="gp:${esc(r.id)}" style="${tokenStyle(this._c.design)}${hideName ? ";--dp-gp-name:none" : ""}"></div>`; }
  _lightBlock(r, title) {
    if (this._gp(r)) return this._gpSlot(r, !title);  // on the room's own page its name is already in the heading
    const t = this.t, n = this._roomNow(r);
    const on = r.lights.filter((l) => this._st(l)?.state === "on");
    const bri = on.length ? Math.round(on.map((l) => num(this._st(l).attributes.brightness) ?? 255).reduce((a, b) => a + b, 0) / on.length / 2.55) : 0;
    const kel = on.map((l) => num(this._st(l).attributes.color_temp_kelvin)).find((v) => v != null);
    const moodSel = this._st(r.mood);
    const moods = (moodSel?.attributes?.options || []).filter((o) => MOOD[o]);
    return `<div class="card light ${n.on ? "lit" : ""}" style="--c:${n.glow}"><div class="glow"></div>
      <h3>${title ? `<button class="lnk" data-act="room" data-id="${esc(r.id)}">${esc(r.name)} ›</button>` : t.light}<em>${title ? esc(t.lamps(n.on, n.n)) : r.mood ? "Glow Pilot" : ""}</em></h3>
      <div class="slider"><i style="width:${bri}%"></i><span>${n.on ? bri + " %" : t.off}</span><b>${kel ? `${kel} K · ${kel < 3300 ? t.warm : t.cold}` : ""}</b>
      <input type="range" min="0" max="100" value="${bri}" data-act="bri" data-area="${esc(r.id)}" aria-label="${esc(r.name)}"></div>
      ${moods.length ? `<div class="moods">${moods.map((k) => `<button class="m ${moodSel.state === k ? "on" : ""}" style="--mc:${MOOD[k].c}" data-act="mood" data-id="${esc(r.mood)}" data-opt="${k}"><span class="d"></span>${esc(this._moodName(k))}</button>`).join("")}</div>` : ""}
      <div class="lamps">${r.lights.map((l) => { const s = this._st(l); const o = s?.state === "on"; const c = o && Array.isArray(s.attributes.rgb_color) ? `rgb(${s.attributes.rgb_color.join(",")})` : ""; return `<button class="lamp ${o ? "" : "off"}" data-act="toggle" data-id="${esc(l)}"><i ${c ? `style="background:${c};box-shadow:0 0 8px ${c}"` : ""}></i>${esc(this._short(s?.attributes?.friendly_name || l, r.name))}</button>`; }).join("")}</div></div>`;
  }
  _heatBlock(r, title) {
    const t = this.t, h = this._h, out = [];
    for (const c of r.climate) {
      const s = this._st(c); if (!s) continue;
      const a = s.attributes, tgt = num(a.temperature), cur = num(a.current_temperature);
      const lo = num(a.min_temp) ?? 7, hi = num(a.max_temp) ?? 30, pct = tgt != null ? Math.max(0, Math.min(1, (tgt - lo) / (hi - lo))) : 0;
      const act = { heating: t.heating, idle: t.idle, cooling: t.cooling, off: t.hvacOff }[a.hvac_action] || "";
      const vp = (h.entities?.[c]?.platform || "").includes("heat_pilot") || c.includes("varmepilot");
      const hum = this._roomNow(r).hum;
      out.push(`<div class="card"><h3>${title ? `<button class="lnk" data-act="room" data-id="${esc(r.id)}">${esc(r.name)} ›</button>` : t.heat}${vp ? `<em>${da(h) ? "Varmepilot" : "Heat Pilot"}</em>` : ""}</h3><div class="climate">
        <div class="ring" style="--p:${Math.round(pct * 100)}"><div><b>${tgt != null ? fmt(h, tgt) + "°" : "–"}</b><small>${t.target}</small></div></div>
        <div class="cl-txt"><b>${esc(act)}</b><br>${cur != null ? fmt(h, cur) + "° " + (lang(h) === "da" ? "nu" : "now") : ""}${hum != null ? ` · ${Math.round(hum)} %` : ""}</div>
        <div class="pm"><button data-act="temp" data-id="${esc(c)}" data-d="0.5">+</button><button data-act="temp" data-id="${esc(c)}" data-d="-0.5">−</button></div></div></div>`);
    }
    return out.join("");
  }
  _lightsHtml() {
    const t = this.t, { rooms, bar } = this._floorTabs();
    const lit = this._home.rooms.flatMap((r) => r.lights).filter((l) => this._st(l)?.state === "on");
    return `<div class="wrap">${this._header(t.light)}
      <div class="say">${lit.length ? t.lightsOn(lit.length) : (lang(this._h) === "da" ? "Alt lys er slukket" : "All lights are off")}${lit.length ? ` <button class="pill" data-act="alloff">${lang(this._h) === "da" ? "Sluk alt" : "All off"}</button>` : ""}</div>
      <div class="floors">${bar}</div>
      <div class="stack">${rooms.filter((r) => r.lights.length).map((r) => this._lightBlock(r, true)).join("")}</div></div>`;
  }
  _ventBlock(fan) {
    const t = this.t, h = this._h, s = this._st(fan); if (!s) return "";
    const a = s.attributes, da = lang(h) === "da", on = s.state === "on";
    const step = num(a.percentage_step) || 0, pct = num(a.percentage);
    const levels = step >= 10 ? Math.round(100 / step) : 0, cur = pct != null && step ? Math.round(pct / step) : null;
    // the unit's other sensors: humidity, outside air, filter left
    const dev = h.entities?.[fan]?.device_id, sib = Object.keys(h.entities || {}).filter((id) => id.startsWith("sensor.") && h.entities[id].device_id === dev && !h.entities[id].hidden);
    const find = (test) => sib.map((id) => this._st(id)).find((x) => x && test(x));
    const hum = find((x) => x.attributes.device_class === "humidity" && num(x.state) != null);
    const out = find((x) => x.attributes.device_class === "temperature" && /ude|outdoor|outside|udeluft/i.test(x.attributes.friendly_name || x.entity_id));
    const filt = find((x) => /filter/i.test(x.attributes.friendly_name || x.entity_id) && ["d", "days", "dage"].includes(String(x.attributes.unit_of_measurement || "").toLowerCase()));
    const stats = [hum && `<div><b>${Math.round(num(hum.state))} %</b><small>${t.hum}</small></div>`, out && `<div><b>${fmt(h, num(out.state))}°</b><small>${t.outside}</small></div>`,
      filt && `<div><b>${Math.round(num(filt.state))}</b><small>${t.filter} · ${da ? "dage" : "days"}</small></div>`].filter(Boolean).join("");
    const presets = (a.preset_modes || []).filter((m) => PRESET[m]);
    return `<div class="card vent ${on ? "on" : ""}"><h3>${t.vent}<em>${esc(this._short(a.friendly_name || fan, ""))}</em></h3>
      <div class="vrow"><button class="fanbtn ${on ? "on" : ""}" data-act="fan" data-id="${esc(fan)}" aria-label="${t.vent}"><ha-icon icon="mdi:fan"></ha-icon></button>
        ${levels ? `<div class="lv">${Array.from({ length: levels }, (_, i) => `<button class="${on && cur === i + 1 ? "on" : ""}" data-act="fanlvl" data-id="${esc(fan)}" data-p="${(i + 1) * step}">${i + 1}</button>`).join("")}</div>` : ""}</div>
      ${presets.length ? `<div class="chips">${presets.map((m) => `<button class="${a.preset_mode === m ? "on" : ""}" data-act="fanmode" data-id="${esc(fan)}" data-m="${m}">${PRESET[m][da ? 0 : 1]}</button>`).join("")}</div>` : ""}
      ${stats ? `<div class="vstats">${stats}</div>` : ""}</div>`;
  }
  _meterBlock(m) {
    const t = this.t, h = this._h, v = (id) => num(this._st(id)?.state);
    const sup = v(m.supply), ret = v(m.ret); if (sup == null || ret == null) return "";
    const dT = sup - ret;
    let flow = v(m.flow); const fu = String(this._st(m.flow)?.attributes?.unit_of_measurement || "");
    if (flow != null && /m/.test(fu)) flow *= 1000;  // m³/h to l/h
    const kw = flow != null ? flow * dT * 1.163 / 1000 : null;  // water: 1.163 Wh per litre and degree
    const good = dT >= 30;
    const bar = Math.max(0, Math.min(1, dT / 50));
    return `<div class="card dh"><h3>${t.dh}<em>${good ? t.coolGood : t.coolLow}</em></h3>
      <div class="pipes"><div class="pipe hot"><small>${t.supply}</small><b>${fmt(h, sup)}°</b></div>
        <div class="cool"><div class="cbar"><i style="width:${Math.round(bar * 100)}%;background:${good ? "#7dffcf" : "#ffd36b"}"></i></div><small>${t.cool} <b>${fmt(h, dT)}°</b></small></div>
        <div class="pipe cold"><small>${t.ret}</small><b>${fmt(h, ret)}°</b></div></div>
      <div class="vstats">${kw != null ? `<div><b>${fmt(h, kw)} kW</b><small>${t.power}</small></div>` : ""}${flow != null ? `<div><b>${Math.round(flow)} l/h</b><small>${t.flow}</small></div>` : ""}</div></div>`;
  }
  _heatHtml() {
    const t = this.t, h = this._h, all = this._home.rooms;
    const withC = all.filter((r) => r.climate.length);
    const temps = all.filter((r) => !r.climate.length && this._roomNow(r).t != null);
    const vp = !!(customElements.get("varmepilot-card") && this._st("sensor.varmepilot") && this._appCards());
    const saved = this._st("sensor.varmepilot")?.attributes?.saved;
    const da = lang(h) === "da";
    if (vp) return `<div class="wrap">${this._header(t.heat)}
      <div class="slot">${saved && saved.pct != null ? `<div class="saved"><b>${saved.pct > 0 ? (da ? "Sparet " : "Saved ") : ""}${fmt(h, Math.abs(saved.pct), 0)} %</b><span>${da ? "fjernvarme" : "heating"}${saved.since ? (da ? " siden " : " since ") + new Date(saved.since).toLocaleDateString(h.locale?.language || "da", { day: "numeric", month: "short" }) : ""}${saved.pm != null ? ` · ± ${fmt(h, saved.pm, 0)} %` : ""}${saved.sure ? "" : (da ? " · endnu usikkert" : " · not sure yet")}</span><em>${da ? "Varmepilot" : "Heat Pilot"}</em></div>` : ""}</div>
      <div class="stack">${(this._home.meters || []).map((m) => this._meterBlock(m)).join("")}</div>
      ${this._st("sensor.varmepilot").attributes.vent ? `<div class="emb card0" data-keep data-card="varmepilot-vent-card" data-key="vpv" style="${tokenStyle(this._c.design)}"></div>` : ""}
      <div class="emb card0" data-keep data-card="varmepilot-card" data-key="vp" style="${tokenStyle(this._c.design)}"></div></div>`;
    return `<div class="wrap">${this._header(t.heat)}
      ${this._st("sensor.varmepilot")?.attributes?.sentence ? `<div class="say">${esc(this._st("sensor.varmepilot").attributes.sentence)}</div>` : ""}
      <div class="stack">${(this._home.meters || []).map((m) => this._meterBlock(m)).join("")}${(this._home.fans || []).map((f) => this._ventBlock(f)).join("")}${withC.map((r) => this._heatBlock(r, true)).join("")}</div>
      ${temps.length ? `<div class="sec"><span>${t.temp}</span></div><div class="list">${temps.map((r) => { const n = this._roomNow(r); return `<button class="row" data-act="room" data-id="${esc(r.id)}"><ha-icon icon="${esc(r.icon)}"></ha-icon><b>${esc(r.name)}</b><small>${fmt(h, n.t)}°${n.hum != null ? ` · ${Math.round(n.hum)} %` : ""}</small></button>`; }).join("")}</div>` : ""}</div>`;
  }
  _energyHtml() {
    const t = this.t, h = this._h;
    const mach = this._machines(), plan = this._pricePlan(), rows = [];
    for (const m of mach) rows.push(`<div class="row"><ha-icon icon="mdi:washing-machine"></ha-icon><b>${esc(m.name)}</b><div class="bar"><i style="width:${Math.round(m.progress ?? 0)}%"></i></div><small>${m.left != null ? `${m.left} ${t.min}` : ""}</small></div>`);
    if (plan) rows.push(`<div class="row"><ha-icon icon="mdi:lightning-bolt"></ha-icon><b>${lang(h) === "da" ? "Strøm i dag" : "Power today"}</b><div class="plan">${plan.map((p) => `<i style="height:${20 + p.x * 80}%;background:${p.c}"></i>`).join("")}</div></div>`);
    const dock = this._energyDock();
    const ep = this._epCard();  // Energy Pilot shows it all: none of our own energy cards then
    return `<div class="wrap">${this._header(t.energy)}
      <div class="slot">${ep ? "" : this._tiles()}</div>
      <div class="ep" data-keep style="${tokenStyle(this._c.design)}"></div>
      <div class="list">${ep ? "" : rows.join("")}</div>
      <div class="slot">${dock.length && !this._epCard() ? `<div class="dock">${dock.map(([v, l]) => `<div><b>${esc(v)}</b>${esc(l)}</div>`).join("")}</div>` : ""}</div></div>`;
  }
  // ---- robot vacuums, the way Motelvej ny draws them: the robot, its battery, the map of the house, rooms to pick ----
  _vacParts(v) {
    const h = this._h, dev = h.entities?.[v]?.device_id, p = v.split(".")[1];
    const sib = Object.keys(h.entities || {}).filter((id) => dev && h.entities[id].device_id === dev && id !== v);
    const st = (id) => h.states[id], nm = (id) => fold(`${id} ${st(id)?.attributes?.friendly_name || ""}`);
    const find = (test) => sib.find((id) => st(id) && test(id, st(id)));
    const S = (k) => st(`sensor.${p}_${k}`)?.state;  // the Roborock integration's own names, when they are there
    return {
      battery: num(st(v)?.attributes?.battery_level) ?? num(st(find((id, x) => id.startsWith("sensor.") && x.attributes.device_class === "battery"))?.state) ?? num(S("batteri") ?? S("battery")),
      charging: st(find((id, x) => id.startsWith("binary_sensor.") && x.attributes.device_class === "battery_charging"))?.state === "on" || S("status") === "charging",
      room: st(find((id) => id.startsWith("sensor.") && /current_room|nuvaerende_rum|aktuelt_rum/.test(nm(id))))?.state ?? S("current_room"),
      area: num(st(find((id, x) => id.startsWith("sensor.") && /m²|m2/.test(String(x.attributes.unit_of_measurement || "")) && /clean|rengoring/.test(nm(id)) && !/total/.test(nm(id))))?.state),
      secs: num(st(find((id, x) => id.startsWith("sensor.") && x.attributes.device_class === "duration" && /cleaning_time|rengoringstid/.test(nm(id)) && !/total/.test(nm(id))))?.state),
      map: find((id) => id.startsWith("image.")),
      mode: find((id, x) => id.startsWith("select.") && (x.attributes.options || []).some((o) => CMODE[o])),
      warns: sib.filter((id) => id.startsWith("binary_sensor.") && st(id)?.state === "on" && (st(id).attributes.device_class === "problem" || /water_shortage|dirty|vandmangel/.test(nm(id))))
        .map((id) => st(id).attributes.friendly_name?.replace(st(v)?.attributes?.friendly_name || "", "").trim() || id),
    };
  }
  _vacBlock(v) {
    const t = this.t, s = this._st(v); if (!s) return "";
    const da = lang(this._h) === "da", P = this._vacParts(v);
    const [stxt, col] = VSTATE[s.state] ? [VSTATE[s.state][da ? 0 : 1], VSTATE[s.state][2]] : [s.state, "#8e93a8"];
    const run = s.state === "cleaning" || s.state === "returning", bat = P.battery, C = 2 * Math.PI * 21;
    const img = P.map ? this._st(P.map) : null, pic = img?.attributes?.entity_picture;
    const ms = P.mode ? this._st(P.mode) : null, fan = s.attributes.fan_speed;
    const sel = [...(this._vsel?.[v] || [])];
    const main = s.state === "cleaning" ? `<button data-act="vac" data-s="pause" data-id="${esc(v)}"><ha-icon icon="mdi:pause"></ha-icon>${t.pause}</button>`
      : sel.length ? `<button class="go" data-act="vseg" data-id="${esc(v)}"><ha-icon icon="mdi:play"></ha-icon>${sel.length === 1 ? esc(this._h.areas?.[sel[0]]?.name || (this._vrooms?.[v] || {})[sel[0]] || "1") : sel.length + (da ? " rum" : " rooms")}</button>`
      : `<button class="${run ? "" : "go"}" data-act="vac" data-s="start" data-id="${esc(v)}"><ha-icon icon="mdi:play"></ha-icon>${da ? "Hele huset" : "Whole house"}</button>`;
    return `<div class="vc card" style="--vcol:${col}"><div class="vh"><div class="bot ${run ? "run" : P.charging ? "charge" : ""}"><div class="ring"></div><div class="body"><div class="eye"></div><div class="lid"></div></div></div>
      <div class="vt"><b>${esc(s.attributes.friendly_name || v)}</b><small><span class="stt">${esc(stxt)}</span>${P.charging && s.state === "docked" ? (da ? " · lader" : " · charging") : ""}${P.room ? ` · ${esc(P.room)}` : ""}</small></div>
      ${bat != null ? `<div class="vbat"><svg width="52" height="52"><circle cx="26" cy="26" r="21" stroke="rgba(255,255,255,.12)" stroke-width="5" fill="none"/><circle cx="26" cy="26" r="21" stroke="${bat > 50 ? "#30d158" : bat > 20 ? "#ff9f0a" : "#ff453a"}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${(C * bat / 100).toFixed(1)} ${C.toFixed(1)}"/></svg><span>${Math.round(bat)}%</span></div>` : ""}</div>
      ${pic ? `<div class="vmap"><img src="${esc(this._mapSrc(P.map, pic, img?.state))}" alt=""><span class="vroom"><ha-icon icon="mdi:map-marker"></ha-icon>${esc(P.room || (da ? "Kort" : "Map"))}</span><span class="mapst">${P.area != null ? `<span>${Math.round(P.area)} m²</span>` : ""}${P.secs != null ? `<span>${Math.round(P.secs / 60)} min</span>` : ""}</span></div>` : ""}
      ${this._vRooms(v)}
      <div class="vmodes">${ms ? (ms.attributes.options || []).filter((o) => CMODE[o]).map((o) => `<button class="vm ${ms.state === o ? "on" : ""}" data-act="vsel" data-id="${esc(P.mode)}" data-opt="${esc(o)}"><ha-icon icon="${CMODE[o][2]}"></ha-icon>${CMODE[o][da ? 0 : 1]}</button>`).join("") : ""}${Object.entries(FAN).filter(([k]) => (s.attributes.fan_speed_list || []).includes(k)).map(([k, n]) => `<button class="vm ${fan === k ? "on" : ""}" style="--vcol:#bf5af2" data-act="vfan" data-id="${esc(v)}" data-opt="${k}"><ha-icon icon="mdi:fan"></ha-icon>${n[da ? 0 : 1]}</button>`).join("")}</div>
      <div class="vbtn">${main}<button data-act="vac" data-s="return_to_base" data-id="${esc(v)}" aria-label="${t.dock}"><ha-icon icon="mdi:home-import-outline"></ha-icon></button><button data-act="vac" data-s="locate" data-id="${esc(v)}" aria-label="Find"><ha-icon icon="mdi:map-marker-question"></ha-icon></button></div>
      ${P.warns.length ? `<div class="warn"><ha-icon icon="mdi:alert"></ha-icon>${esc(P.warns.join(" · "))}</div>` : ""}</div>`;
  }
  // ---- robot lawn mowers: the lawn seen from above, mown in stripes, the mower on it (or home in its dock) ----
  _mowParts(m) {
    const h = this._h, dev = h.entities?.[m]?.device_id;
    const sib = Object.keys(h.entities || {}).filter((id) => dev && h.entities[id].device_id === dev && id !== m && id.startsWith("sensor."));
    const st = (id) => h.states[id], nm = (id) => fold(`${id} ${st(id)?.attributes?.friendly_name || ""}`);
    const find = (test) => sib.find((id) => st(id) && !["unavailable", "unknown"].includes(st(id).state) && test(id, st(id)));
    const batteryId = find((id, x) => x.attributes.device_class === "battery") || find((id) => /batter/.test(nm(id)));
    const m2 = (x) => /m²|m2/.test(String(x.attributes.unit_of_measurement || ""));
    return {
      batteryId,
      battery: num(st(m)?.attributes?.battery_level) ?? num(st(batteryId)?.state),
      blade: num(st(find((id, x) => /blade|knive|klinge|messer/.test(nm(id)) && /%/.test(String(x.attributes.unit_of_measurement || ""))))?.state),
      area: num(st(find((id, x) => m2(x) && !/total/.test(nm(id))))?.state),
      areaTotal: num(st(find((id, x) => m2(x) && /total/.test(nm(id))))?.state),
      mins: num(st(find((id, x) => /(mowing|cleaning|klipning).*(duration|tid)|duration/.test(nm(id)) && !/total/.test(nm(id))))?.state),
      count: num(st(find((id) => /total_(mowings|cleanings)|antal_klipninger/.test(id)))?.state),
      warns: Object.keys(h.entities || {}).filter((id) => dev && h.entities[id].device_id === dev && id.startsWith("binary_sensor.") && st(id)?.state === "on" && st(id).attributes.device_class === "problem")
        .map((id) => st(id).attributes.friendly_name?.replace(st(m)?.attributes?.friendly_name || "", "").trim() || id),
    };
  }
  _mowBlock(m) {
    const s = this._st(m); if (!s) return "";
    const da = lang(this._h) === "da", P = this._mowParts(m), st = s.state;
    const MS = { mowing: ["Klipper græsset", "Mowing", "#30d158"], docked: ["Hjemme i laderen", "In its dock", "#64d2ff"], returning: ["Kører hjem", "Heading home", "#ff9f0a"],
      paused: ["Pause", "Paused", "#ffd60a"], error: ["Fejl", "Error", "#ff453a"] };
    const [stxt, col] = MS[st] ? [MS[st][da ? 0 : 1], MS[st][2]] : [st === "unavailable" ? (da ? "Ikke tilgængelig" : "Unavailable") : st, "#8e93a8"];
    const bat = P.battery, C = 2 * Math.PI * 21, f = s.attributes.supported_features || 0;
    const charging = st === "docked" && bat != null && bat < 100;
    const fmt = (n) => Math.round(n).toLocaleString(da ? "da-DK" : "en-GB");
    // ---- the garden from above, as real as it gets in a card: textured grass, light and shade, the mower's own cut
    // direction (Ecovacs' "cut direction"), the lanes it has cut growing behind it while it mows ----
    const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
    const uid = `m${Math.abs([...m].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7))}`;
    const dirId = Object.keys(this._h.entities || {}).find((id) => id.startsWith("number.") && this._h.entities[id].device_id === this._h.entities?.[m]?.device_id && /cut_direction|klipperetning|schnittrichtung/.test(id));
    const ang = ((num(this._st(dirId)?.state) ?? 0) % 180 + 180) % 180;
    // a lane's length inside the lawn (290 × 92 beside the dock, under the hedge), less room for the mower to turn
    const rad = ang * Math.PI / 180, L = Math.max(30, Math.round(Math.abs(Math.cos(rad)) * 290 + Math.abs(Math.sin(rad)) * 92 - 46));
    const CX = 195, CY = 72;  // the lawn's middle
    const stripes = Array.from({ length: 48 }, (_, i) => `<rect x="-260" y="${-254 + i * 10.6}" width="520" height="10.6" fill="${i % 2 ? "#3d8f3c" : "#4fa64a"}"/>`).join("");
    const blades = Array.from({ length: 160 }, (_, i) => { const x = 52 + rnd(i) * 286, y = 22 + rnd(i + 199) * 94, k = rnd(i + 7);
      return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(k - .5).toFixed(2)} -1.6 ${(k * 1.6 - .8).toFixed(2)} -${(2.4 + k * 1.6).toFixed(1)}" stroke="${k > .55 ? "rgba(9,52,16,.5)" : "rgba(170,235,140,.28)"}" stroke-width=".7" fill="none" stroke-linecap="round"/>`; }).join("");
    const flowers = Array.from({ length: 14 }, (_, i) => `<circle cx="${(298 + rnd(i + 40) * 40).toFixed(1)}" cy="${(94 + rnd(i + 60) * 22).toFixed(1)}" r="${(1.4 + rnd(i + 80) * 1.5).toFixed(1)}" fill="${["#ff6b8b", "#ffd166", "#f7f4ff", "#c77dff", "#ff9e5e"][i % 5]}"/>`).join("");
    const leaves = Array.from({ length: 10 }, (_, i) => `<ellipse cx="${(300 + rnd(i + 140) * 38).toFixed(1)}" cy="${(98 + rnd(i + 160) * 18).toFixed(1)}" rx="2.6" ry="1.2" transform="rotate(${Math.round(rnd(i + 180) * 180)} ${(300 + rnd(i + 140) * 38).toFixed(1)} ${(98 + rnd(i + 160) * 18).toFixed(1)})" fill="#2f6b2c"/>`).join("");
    const stones = [[118, 110], [143, 113], [168, 110], [193, 113], [218, 110]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y + 1.2}" rx="10" ry="5.4" fill="rgba(0,0,0,.25)"/><ellipse cx="${x}" cy="${y}" rx="10" ry="5.4" fill="url(#${uid}st)"/><ellipse cx="${x - 2 + rnd(i) * 3}" cy="${y - 1.4}" rx="4" ry="1.4" fill="rgba(255,255,255,.18)"/>`).join("");
    const hedge = Array.from({ length: 30 }, (_, i) => { const x = i * 12 + rnd(i) * 5, r = 9 + rnd(i + 3) * 5; return `<circle cx="${x.toFixed(1)}" cy="${(9 + rnd(i + 9) * 4).toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${uid}hd)"/>`; }).join("");
    // Ecovacs GOAT from above: dark chassis, light shell, the black top with its red stop button, the camera bar in front,
    // the RTK antenna at the back, big treaded drive wheels - drawn facing right (+x)
    const tread = (x, y) => `<rect x="${x}" y="${y}" width="10" height="5.5" rx="2" fill="#141519"/>${[1.5, 3.5, 5.5, 7.5].map((d) => `<line x1="${x + d}" y1="${y + .6}" x2="${x + d}" y2="${y + 4.9}" stroke="#2c2e35" stroke-width=".8"/>`).join("")}`;
    const goat = `<g class="goat"><ellipse cx="1" cy="3.5" rx="21" ry="15" fill="rgba(0,0,0,.32)" filter="url(#${uid}sh)"/>
        ${tread(-17, -16.5)}${tread(-17, 11)}<rect x="12" y="-14" width="5" height="4" rx="1.5" fill="#1a1b20"/><rect x="12" y="10" width="5" height="4" rx="1.5" fill="#1a1b20"/>
        <path d="M-18 -11 q0 -4 4 -4 h22 q12 0 14 11 v8 q-2 11 -14 11 h-22 q-4 0 -4 -4z" fill="#2a2c32"/>
        <path d="M-16 -10 q0 -3 3 -3 h20 q10 0 12 9 v8 q-2 9 -12 9 h-20 q-3 0 -3 -3z" fill="url(#${uid}sl)" stroke="rgba(255,255,255,.7)" stroke-width=".5"/>
        <path d="M-11 -7.5 h15 q6 0 7 5 v5 q-1 5 -7 5 h-15 q-2 0 -2 -2 v-11 q0 -2 2 -2z" fill="url(#${uid}tp)"/>
        <circle cx="-5" cy="0" r="3.1" fill="#c8102e" stroke="#7a0a1c" stroke-width=".6"/><circle cx="-5.6" cy="-.7" r="1" fill="rgba(255,255,255,.45)"/>
        <path d="M17 -6 q3 6 0 12" stroke="#0d0e12" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="18.2" cy="-2.6" r=".9" fill="#4aa8ff"/><circle cx="18.2" cy="2.6" r=".9" fill="#4aa8ff"/>
        <circle cx="-13" cy="0" r="2.4" fill="#1a1b20" stroke="rgba(255,255,255,.4)" stroke-width=".5"/><circle cx="-13" cy="0" r=".9" fill="#d9dbe0"/>
        <circle cx="6" cy="-4.6" r=".9" fill="${col}" class="mwled"/></g>`;
    const lanes = [-16.5, -5.5, 5.5, 16.5];
    const run = st === "mowing", away = ["mowing", "returning", "paused", "error"].includes(st);
    const cut = run ? lanes.map((y, i) => `<rect class="lane l${i}" x="${-L / 2}" y="${y - 5.5}" width="${L}" height="11" fill="${i % 2 ? "#3d8f3c" : "#4fa64a"}"/>`).join("") : "";
    const mowerIn = away ? `<g class="mwpos ${run ? "mrun" : st === "returning" ? "mhome" : "mstop"}" style="--L:${L / 2}px">${goat}${run ? `<g class="clip"><circle cx="-23" cy="-5" r="1" fill="#b6f0a8"/><circle cx="-26" cy="2" r=".8" fill="#b6f0a8"/><circle cx="-24" cy="7" r=".9" fill="#8fdc84"/></g>` : ""}</g>` : "";
    const scene = `<svg class="lawn" viewBox="0 0 340 118" preserveAspectRatio="xMidYMid slice"><defs>
        <filter id="${uid}gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6 .45" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .05  0 0 0 0 .22  0 0 0 0 .06  0 0 0 -1.6 1.15"/></filter>
        <filter id="${uid}sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
        <linearGradient id="${uid}sl" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fbfbfd"/><stop offset=".6" stop-color="#dfe2e8"/><stop offset="1" stop-color="#aeb3bd"/></linearGradient>
        <linearGradient id="${uid}tp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4d57"/><stop offset=".5" stop-color="#23252b"/><stop offset="1" stop-color="#121317"/></linearGradient>
        <radialGradient id="${uid}st" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#b9b4a6"/><stop offset="1" stop-color="#7d786b"/></radialGradient>
        <radialGradient id="${uid}hd" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#3f8a3a"/><stop offset=".7" stop-color="#1f5a24"/><stop offset="1" stop-color="#143d18"/></radialGradient>
        <linearGradient id="${uid}hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(0,20,0,.45)"/><stop offset="1" stop-color="rgba(0,20,0,0)"/></linearGradient>
        <radialGradient id="${uid}sun" cx=".88" cy="-.1" r="1"><stop offset="0" stop-color="rgba(255,244,200,.32)"/><stop offset=".6" stop-color="rgba(255,244,200,.05)"/><stop offset="1" stop-color="rgba(0,0,0,.18)"/></radialGradient>
        <clipPath id="${uid}lw"><rect x="50" y="24" width="290" height="94"/></clipPath></defs>
      <rect width="340" height="118" fill="#3b8a3a"/>
      <g clip-path="url(#${uid}lw)"><g transform="translate(${CX} ${CY}) rotate(${ang})">${run ? `<rect x="-260" y="-260" width="520" height="520" fill="#35803a"/>` : stripes}${cut}${mowerIn}</g></g>
      <rect width="340" height="118" filter="url(#${uid}gr)" opacity="${run ? .75 : .5}"/>${blades}
      <path d="M290 118 Q292 90 340 86 V118Z" fill="#4a3020"/><path d="M290 118 Q292 90 340 86" stroke="#6b4a32" stroke-width="2" fill="none"/>${leaves}${flowers}${stones}
      <rect x="0" y="14" width="340" height="12" fill="url(#${uid}hs)"/>${hedge}
      <rect x="0" y="34" width="52" height="58" rx="4" fill="#a39a86"/><rect x="0" y="34" width="52" height="58" rx="4" fill="url(#${uid}gr)" opacity=".25"/>
      <path d="M2 40 h40 a6 6 0 0 1 6 6 v34 a6 6 0 0 1 -6 6 h-40z" fill="#2b2d33" stroke="rgba(255,255,255,.2)" stroke-width=".7"/>
      <path d="M2 40 h14 v46 h-14z" fill="#3c3f48"/><rect x="20" y="56" width="24" height="2" rx="1" fill="rgba(255,210,110,.55)"/><rect x="20" y="68" width="24" height="2" rx="1" fill="rgba(255,210,110,.55)"/>
      <circle cx="9" cy="63" r="2.2" fill="${charging ? "#30d158" : "rgba(255,255,255,.45)"}" class="${charging ? "mwchg" : ""}"/>
      ${away ? "" : `<g transform="translate(30 63) scale(-1 1)">${goat}</g>`}
      <rect width="340" height="118" fill="url(#${uid}sun)"/></svg>`;
    const can = (bit) => f & bit;
    const main = run && can(4) ? `<button data-act="mow" data-s="pause" data-id="${esc(m)}"><ha-icon icon="mdi:pause"></ha-icon>${da ? "Pause" : "Pause"}</button>`
      : `<button class="go" data-act="mow" data-s="start_mowing" data-id="${esc(m)}"><ha-icon icon="mdi:play"></ha-icon>${st === "paused" ? (da ? "Fortsæt" : "Resume") : (da ? "Klip græsset" : "Mow the lawn")}</button>`;
    const chips = [P.blade != null ? `<span><ha-icon icon="mdi:fan"></ha-icon>${da ? "Knive" : "Blades"} ${Math.round(P.blade)}%</span>` : "",
      P.area != null && P.area > 0 ? `<span><ha-icon icon="mdi:texture-box"></ha-icon>${fmt(P.area)} m²${P.mins ? ` · ${fmt(P.mins)} min` : ""}</span>` : "",
      P.count != null ? `<span><ha-icon icon="mdi:counter"></ha-icon>${fmt(P.count)} ${da ? "klipninger" : "mowings"}${P.areaTotal ? ` · ${fmt(P.areaTotal)} m²` : ""}</span>` : ""].join("");
    return `<div class="vc mw card" style="--vcol:${col}"><div class="vh"><div class="mwic"><ha-icon icon="mdi:robot-mower"></ha-icon></div>
      <div class="vt"><b>${esc(s.attributes.friendly_name || m)}</b><small><span class="stt">${esc(stxt)}</span>${charging ? (da ? " · lader" : " · charging") : ""}</small></div>
      ${bat != null ? `<div class="vbat"><svg width="52" height="52"><circle cx="26" cy="26" r="21" stroke="rgba(255,255,255,.12)" stroke-width="5" fill="none"/><circle cx="26" cy="26" r="21" stroke="${bat > 50 ? "#30d158" : bat > 20 ? "#ff9f0a" : "#ff453a"}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${(C * bat / 100).toFixed(1)} ${C.toFixed(1)}"/></svg><span>${Math.round(bat)}%</span></div>` : ""}</div>
      <div class="lawnw">${scene}</div>
      ${chips ? `<div class="mwchips">${chips}</div>` : ""}
      <div class="vbtn n${1 + (can(2) ? 1 : 0) + (!run && can(4) && st !== "docked" ? 1 : 0)}">${main}${can(2) ? `<button data-act="mow" data-s="dock" data-id="${esc(m)}" aria-label="${da ? "Kør hjem" : "Go home"}"><ha-icon icon="mdi:home-import-outline"></ha-icon></button>` : ""}${run && can(4) ? "" : can(4) && st !== "docked" ? `<button data-act="mow" data-s="pause" data-id="${esc(m)}" aria-label="Pause"><ha-icon icon="mdi:pause"></ha-icon></button>` : ""}</div>
      ${P.warns.length ? `<div class="warn"><ha-icon icon="mdi:alert"></ha-icon>${esc(P.warns.join(" · "))}</div>` : ""}</div>`;
  }
  // Roborock's map: its blue background made see-through and the empty space cut away, so only the house shows
  _mapSrc(id, pic0, ver) {
    const pic = pic0 + (pic0.includes("?") ? "&" : "?") + "v=" + encodeURIComponent(ver || "");
    this._maps = this._maps || {};
    const m = this._maps[id];
    if (m && m.pic === pic) return m.url || "";
    this._maps[id] = { pic, url: m?.url || "" };
    const img = new Image();
    img.onload = () => {
      try {
        const W = img.naturalWidth, H = img.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const x = cv.getContext("2d"); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, W, H), px = d.data;
        const br = px[0], bg = px[1], bb = px[2]; let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let i = 0, n = 0; i < px.length; i += 4, n++) {
          if (Math.abs(px[i] - br) + Math.abs(px[i + 1] - bg) + Math.abs(px[i + 2] - bb) < 24) { px[i + 3] = 0; continue; }
          const cx = n % W, cy = (n / W) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
        }
        x.putImageData(d, 0, 0);
        const pad = 12; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
        const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
        out.getContext("2d").drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
        this._maps[id] = { pic, url: out.toDataURL("image/png") };
      } catch (e) { this._maps[id] = { pic, url: pic }; }
      this._sig = null; this._render();
    };
    img.onerror = () => { this._maps[id] = { pic, url: "" }; };
    img.src = pic;
    return m?.url || "";
  }
  // Roborock: the rooms of its map, to clean one or a few
  _vacAreasOf(v) {
    this._loadCovOpts(this._home.rooms.flatMap((x) => x.covers));
    const s = this._st(v);
    if (!((s?.attributes?.supported_features || 0) & 16384)) return [];  // CLEAN_AREA
    return (DashPilotCard._vacAreas?.[v] || []).filter((a) => this._h.areas?.[a]);
  }
  _vRooms(v) {
    this._vrooms = this._vrooms || {}; this._vsel = this._vsel || {};
    // HA's own rooms for the robot (any brand that supports cleaning an area)
    const ha = this._vacAreasOf(v);
    if (ha.length) {
      const sel = this._vsel?.[v] || new Set(), da = lang(this._h) === "da";
      return `<div class="rlbl"><span>${da ? "Vælg rum" : "Pick rooms"}</span>${sel.size ? `<button class="lnk2" data-act="vsegclear" data-id="${esc(v)}">${da ? "Ryd" : "Clear"}</button>` : ""}</div>
        <div class="vrooms">${ha.map((a) => `<button class="rm ${sel.has(a) ? "on" : ""}" data-act="vsegpick" data-id="${esc(v)}" data-seg="${esc(a)}">${esc(this._h.areas[a].name)}</button>`).join("")}</div>`;
    }
    this._vrooms = this._vrooms || {}; this._vsel = this._vsel || {};
    if ((this._h.entities?.[v]?.platform || "") !== "roborock") return "";
    if (!(v in this._vrooms)) {
      this._vrooms[v] = null;
      this._h.callWS({ type: "call_service", domain: "roborock", service: "get_maps", target: { entity_id: v }, return_response: true })
        .then((res) => { const maps = res?.response?.[v]?.maps || []; const rooms = {}; for (const m of maps) Object.assign(rooms, m.rooms || {}); this._vrooms[v] = rooms; this._sig = null; this._render(); })
        .catch(() => { this._vrooms[v] = {}; });
    }
    const rooms = Object.entries(this._vrooms[v] || {}).filter(([, n]) => !/forbudt|no.go|forbidden/i.test(n));
    if (!rooms.length) return "";
    const sel = this._vsel[v] || new Set(), da = lang(this._h) === "da";
    return `<div class="rlbl"><span>${da ? "Vælg rum" : "Pick rooms"}</span>${sel.size ? `<button class="lnk2" data-act="vsegclear" data-id="${esc(v)}">${da ? "Ryd" : "Clear"}</button>` : ""}</div>
      <div class="vrooms">${rooms.map(([id, n]) => `<button class="rm ${sel.has(id) ? "on" : ""}" data-act="vsegpick" data-id="${esc(v)}" data-seg="${esc(id)}">${esc(n)}</button>`).join("")}</div>`;
  }
  _machinesHtml() {
    const t = this.t, aw = customElements.get("appliance-watch-card") && (this._home.machines || []).length;
    return `<div class="wrap">${this._header(t.machinesT)}
      ${aw ? `<div class="emb" data-keep data-card="appliance-watch-card" data-key="aw" style="${tokenStyle(this._c.design)}"></div>` : ""}
      <div class="stack">${(this._home.vacuums || []).map((v) => this._vacBlock(v)).join("")}${(this._home.mowers || []).filter((m) => !this._home.rooms.some((r) => (r.mowers || []).includes(m))).map((m) => this._mowBlock(m)).join("")}</div></div>`;
  }
  // ---- Madplan: tonight's dinner, from the plan the user picked (kept on the HA user, so on every device) ----
  _loadPrefs() {
    if (DashPilotCard._prefs || DashPilotCard._prefsLoading || !this._h.callWS) return;
    DashPilotCard._prefsLoading = true;
    this._h.callWS({ type: "frontend/get_user_data", key: "dash_pilot" }).then((r) => { DashPilotCard._prefs = r?.value || {}; DashPilotCard._all.forEach((x) => { x._sig = null; x._render(); }); })
      .catch(() => { DashPilotCard._prefs = {}; });
  }
  _savePrefs(patch) {
    DashPilotCard._prefs = { ...(DashPilotCard._prefs || {}), ...patch };
    this._h.callWS({ type: "frontend/set_user_data", key: "dash_pilot", value: DashPilotCard._prefs }).catch(() => {});
    DashPilotCard._all.forEach((x) => { x._sig = null; x._render(); });
  }
  _mealPlans() {  // the plans this home uses: the hidden ones (someone else's) left out
    this._loadPrefs();
    const hidden = DashPilotCard._prefs?.meal_hidden || [];
    return (this._home.meals || []).filter((p) => !hidden.includes(p));
  }
  _mealPlan() {
    const plans = this._mealPlans(); if (!plans.length) return null;
    const chosen = DashPilotCard._prefs?.meal_plan;
    if (chosen && plans.includes(chosen)) return chosen;
    return [...plans].sort((a, b) => String(this._st(b)?.last_changed).localeCompare(String(this._st(a)?.last_changed)))[0];
  }
  // a plan's own name, as it was set up in HA ("365discount · Zofia"); the store's name when it can't be read
  _loadMealNames() {
    if (DashPilotCard._mealNames || DashPilotCard._mealNamesLoading || !this._h.callWS) return;
    DashPilotCard._mealNamesLoading = true;
    const ids = this._home.meals || [];
    Promise.all([this._h.callWS({ type: "config_entries/get", domain: "madplan" }), this._h.callWS({ type: "config/entity_registry/get_entries", entity_ids: ids })])
      .then(([entries, ents]) => {
        const title = Object.fromEntries((entries || []).map((e) => [e.entry_id, String(e.title || "").replace(/^Madplan\s*/i, "")]));
        DashPilotCard._mealNames = Object.fromEntries(ids.map((id) => [id, title[ents?.[id]?.config_entry_id]]).filter(([, n]) => n));
        DashPilotCard._all.forEach((x) => { x._sig = null; x._render(); });
      }).catch(() => { DashPilotCard._mealNames = {}; });
  }
  _mealLabel(p) {
    this._loadMealNames();
    if (DashPilotCard._mealNames?.[p]) return DashPilotCard._mealNames[p];
    const a = this._st(p)?.attributes || {}, same = (this._home.meals || []).filter((x) => this._st(x)?.attributes?.butik === a.butik).length > 1;
    const pers = this._st((a.dag_entiteter || [])[0])?.attributes?.personer;
    return `${a.butik || a.friendly_name || p}${same && pers ? ` · ${pers} ${this.t.pers}` : ""}`;
  }
  _tonight() {
    const p = this._mealPlan(); if (!p) return null;
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const days = this._st(p)?.attributes?.dag_entiteter || [];
    const id = days.find((x) => this._st(x)?.attributes?.dato === today) || days[d.getDay()];
    const s = this._st(id); if (!s || !s.state || s.state === "unknown") return null;
    return { name: s.state, ...s.attributes, plan: p };
  }
  _mealLine() {
    const m = this._tonight(); if (!m) return "";
    return `<button class="meal" data-act="go" data-path="mad"><span class="mi">🍽</span><span><small>${this.t.tonight}</small><b>${esc(m.name)}</b></span><em>${m.tid ? `${m.tid} ${this.t.min}` : ""}</em></button>`;
  }
  _mealCard() {
    const t = this.t, h = this._h, m = this._tonight(); if (!m) return "";
    return `<div class="card mealc"><h3>${t.tonight}<em>Madplan · ${esc(this._mealLabel(m.plan))}</em></h3>
      <div class="mname">${esc(m.name)}</div>${m.kort ? `<div class="mdesc">${esc(m.kort)}</div>` : ""}
      <div class="vstats">${m.tid ? `<div><b>${m.tid} ${t.min}</b><small>${da(h) ? "Tid" : "Time"}</small></div>` : ""}${m.pr_person != null ? `<div><b>${fmt(h, m.pr_person, 0)} kr</b><small>${t.perPerson}</small></div>` : ""}${m.personer ? `<div><b>${m.personer}</b><small>${t.pers}</small></div>` : ""}</div>
      ${m.sundhed ? `<div class="mdesc" style="margin-top:10px">🥦 ${esc(m.sundhed)}</div>` : ""}
      <div class="vbtn one"><button class="go" data-act="go" data-path="mad"><ha-icon icon="mdi:chef-hat"></ha-icon>${t.recipe}</button></div></div>`;
  }
  _foodHtml() {
    const t = this.t, all = this._home.meals || [], plans = this._mealPlans(), cur = this._mealPlan(), dk = da(this._h);
    const hidden = DashPilotCard._prefs?.meal_hidden || [], edit = this._mealEdit;
    const chips = edit
      ? all.map((p) => `<button class="${hidden.includes(p) ? "off" : "on"}" data-act="mealhide" data-id="${esc(p)}"><ha-icon icon="${hidden.includes(p) ? "mdi:eye-off-outline" : "mdi:eye-outline"}"></ha-icon>${esc(this._mealLabel(p))}</button>`).join("")
      : plans.map((p) => `<button class="${p === cur ? "on" : ""}" data-act="meal" data-id="${esc(p)}">${esc(this._mealLabel(p))}</button>`).join("");
    return `<div class="wrap">${this._header(t.food)}
      ${all.length > 1 ? `<div class="chips plans">${chips}<button class="edit" data-act="mealedit">${edit ? (dk ? "Færdig" : "Done") : (dk ? "Rediger" : "Edit")}</button></div>
        ${edit ? `<div class="mdesc plans">${dk ? "Tryk på en plan for at skjule eller vise den. Skjulte planer bruges aldrig." : "Tap a plan to hide or show it. Hidden plans are never used."}</div>` : ""}` : ""}
      ${cur && customElements.get("madplan-card") ? `<div class="emb" data-keep data-card="madplan-card" data-entity="${esc(cur)}" data-key="mp:${esc(cur)}" style="${tokenStyle(this._c.design)}"></div>` : this._mealCard()}</div>`;
  }
  _tiles() {
    const t = this.t, h = this._h;
    const ep = this._ep(), soc = ep?.roles?.battery_soc ? num(this._st(ep.roles.battery_soc)?.state) : null;
    const price = this._st("sensor.energipilot_pris_nu");
    const pv = price && num(price.state) != null ? num(price.state) : null;
    const tiles = [];
    if (soc != null) tiles.push(`<div class="tile"><span class="soc" style="--p:${soc}"><span>${Math.round(soc)}</span></span><div><b>${Math.round(soc)} %</b><small>${t.battery}</small></div></div>`);
    if (pv != null) tiles.push(`<div class="tile"><div><b>${fmt(h, pv, 2)}<em> kr</em></b><small>${t.priceNow}${this._cheap() ? ` · ${lang(h) === "da" ? "billig" : "cheap"} ${this._cheap().join("–")}` : ""}</small></div></div>`);
    return tiles.length ? `<div class="tiles">${tiles.join("")}</div>` : "";
  }
  _epCard() { return !!(customElements.get("energipilot-card") && this._st("sensor.energipilot")); }
  // our apps' own cards, kept alive between renders (Energy Pilot, Varmepilot)
  // own cards for a page: the owner's, or on Energy without Energy Pilot the energy card already used elsewhere
  _ucPage() { return this._c.mode === "room" ? this._c.area : this._c.mode; }
  _ucCards(page) {
    const own = this._c.layout?.cards?.[page] || [];
    if (own.length || page !== "energy" || this._epCard()) return own;
    if (!this._scan) { scanCards(this._h).then((x) => { this._scan = x; this._sig = null; this._render(); }); return []; }
    const e = this._scan.find((x) => ENERGY_CARDS.includes(x.cfg.type));
    return e ? [e.cfg] : [];
  }
  _ucHtml(page) {
    return this._ucCards(page).map((c) => this._ucSlot(c)).join("");
  }
  async _ucMount(slot) {
    const key = slot.dataset.key; let el = this._emb[key];
    if (el === "pending") return;
    if (!el) {
      this._emb[key] = "pending";
      try { const hp = await window.loadCardHelpers?.(); el = hp?.createCardElement(JSON.parse(slot.dataset.uc)); } catch (e) { el = null; }
      if (!el) { delete this._emb[key]; return; }
      this._emb[key] = el;
      // an element made before its code arrived (custom cards load late): rebuild when it does
      el.addEventListener?.("ll-rebuild", (ev) => { ev.stopPropagation(); delete this._emb[key]; el.remove(); this._mountEp(); }, { once: true });
      slot = this.shadowRoot.querySelector(`.uc[data-key="${key}"]`) || slot;
    }
    if (el.parentElement !== slot) slot.appendChild(el);
    el.hass = this._h;
  }
  _mountEp() {
    this._emb = this._emb || {};
    const slot = this.shadowRoot.querySelector(".ep[data-keep]");
    if (slot) this._embed(slot, "energipilot-card", { type: "custom:energipilot-card", view: "overview", design: this._c.ep_design || "future" }, "ep");
    for (const s of this.shadowRoot.querySelectorAll(".uc[data-keep]")) this._ucMount(s);
    for (const s of this.shadowRoot.querySelectorAll(".emb[data-keep]:not(.uc)"))
      this._embed(s, s.dataset.card, { type: "custom:" + s.dataset.card, ...(s.dataset.area ? { area: s.dataset.area } : {}), ...(s.dataset.entities ? { entities: s.dataset.entities.split(",") } : {}), ...(s.dataset.entity ? { entity: s.dataset.entity } : {}) }, s.dataset.key);
  }
  _embed(slot, tag, cfg, key) {
    if (!customElements.get(tag)) return;
    key = key || tag;
    let el = this._emb[key];
    if (!el) { el = this._emb[key] = document.createElement(tag); try { el.setConfig(cfg); } catch (e) { /* older card */ } }
    if (el.parentElement !== slot) slot.appendChild(el);
    el.hass = this._h;
    // Glow Pilot's "shadow mode / Glow Pilot controls" note doesn't belong on a dashboard; an adopted sheet
    // survives the card's own re-renders and works with older Glow Pilot versions too
    const root = el.shadowRoot;
    if (tag.startsWith("glow-pilot") && root && !root.adoptedStyleSheets.includes(GP_SHEET)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, GP_SHEET];
  }

  // --- room ---
  _roomHtml() {
    const t = this.t, h = this._h;
    const r = this._home.rooms.find((x) => x.id === this._c.area);
    if (!r) return `<div class="wrap"><div class="empty">${esc(t.nothing)}</div></div>`;
    const n = this._roomNow(r);
    const on = r.lights.filter((l) => this._st(l)?.state === "on");
    const bri = on.length ? Math.round(on.map((l) => num(this._st(l).attributes.brightness) ?? 255).reduce((a, b) => a + b, 0) / on.length / 2.55) : 0;
    const kel = on.map((l) => num(this._st(l).attributes.color_temp_kelvin)).find((v) => v != null);
    const moodSel = this._st(r.mood);
    const moods = (moodSel?.attributes?.options || []).filter((o) => MOOD[o]);
    let html = `<div class="wrap room ${this._arr?.room === r.id ? "arranging" : ""}" style="--c:${n.glow}">
      <div class="sky"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>${AURORA}
      <div class="nav"><button class="circ" data-act="back"><ha-icon icon="mdi:chevron-left"></ha-icon></button><span></span>${this._pipeFor(r) ? `<button class="circ mic-s" data-act="assist" data-id="${esc(this._pipeFor(r))}" data-room="${esc(r.id)}" aria-label="Assist"><ha-icon icon="mdi:microphone"></ha-icon></button>` : `<span class="circ ghost"></span>`}</div>
      <div class="hero"><h1>${esc(r.name)}</h1><div class="sub">${this._roomFlags(r)}${r.occ.length ? `<span>${n.occ ? "● " + t.someone : t.nobody}</span>` : ""}${r.lights.length ? `<span>${esc(t.lamps(n.on, n.n))}</span>` : ""}</div>
      <div class="stats">${n.t != null ? `<div><b>${fmt(h, n.t)}°</b><small>${t.temp}</small></div>` : ""}${n.hum != null ? `<div><b>${Math.round(n.hum)} %</b><small>${t.hum}</small></div>` : ""}${n.co2 != null ? `<div><b>${Math.round(n.co2)}</b><small>ppm CO₂</small></div>` : ""}</div></div>`;
    // Everything below the heading is a block the owner can move or hide (hold a finger on it)
    const head = html.length, B = [];
    let last = head;
    const cut = (key) => { const part = html.slice(last); if (part.trim()) B.push([key, part]); last = html.length; };
    if (r.k === "kitchen") { html += this._mealCard(); cut("meal"); }
    if (r.lights.length) { html += this._lightBlock(r, false); cut("light"); }
    // Varmepilot runs the room: its own room card (temperature, plan, boost, + / −)
    const vpRoom = this._appCards() && customElements.get("varmepilot-room-card") && (this._st("sensor.varmepilot")?.attributes?.rooms || []).some((x) => x.area_id === r.id);
    html += vpRoom ? `<div class="emb" data-keep data-card="varmepilot-room-card" data-area="${esc(r.id)}" data-key="vpr:${esc(r.id)}" style="${tokenStyle(this._c.design)}"></div>` : this._heatBlock(r, false);
    cut("heat");
    for (const m of r.media) {
      const s = this._st(m); if (!s || s.state === "unavailable") continue;
      const a = s.attributes, playing = s.state === "playing";
      if (!["playing", "paused", "on", "idle"].includes(s.state)) continue;
      html += `<div class="card"><h3>${t.media}</h3><div class="media">
        <div class="cover" ${a.entity_picture ? `style="background-image:url('${esc(a.entity_picture)}')"` : ""}></div>
        <div class="mt"><div class="tt">${esc(a.media_title || a.friendly_name)}</div><small>${esc(a.media_artist || a.app_name || a.source || a.friendly_name)}</small></div>
        <div class="ctl"><button data-act="media" data-id="${esc(m)}" data-s="media_previous_track"><ha-icon icon="mdi:skip-previous"></ha-icon></button><button class="p" data-act="media" data-id="${esc(m)}" data-s="media_play_pause"><ha-icon icon="${playing ? "mdi:pause" : "mdi:play"}"></ha-icon></button><button data-act="media" data-id="${esc(m)}" data-s="media_next_track"><ha-icon icon="mdi:skip-next"></ha-icon></button></div></div></div>`;
      // volume and source, when the speaker can (supported features 4 = volume, 2048 = source)
      const fv = (a.supported_features || 0) & 4, vol = num(a.volume_level);
      if (fv && vol != null) html = html.replace(/<\/div><\/div>\s*$/, `</div><div class="vol"><ha-icon icon="mdi:volume-low"></ha-icon><input type="range" min="0" max="100" value="${Math.round(vol * 100)}" data-act="vol" data-id="${esc(m)}"><ha-icon icon="mdi:volume-high"></ha-icon></div>${
        (a.source_list || []).length ? `<div class="chips srcs">${a.source_list.slice(0, 8).map((x) => `<button class="${x === a.source ? "on" : ""}" data-act="src" data-id="${esc(m)}" data-s="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}</div>`);
      cut(`media:${m}`);
    }
    for (const c of r.covers) { html += this._coverBlock(c, r); cut(`cover:${c}`); }
    if (r.machines.length && customElements.get("appliance-watch-card")) {
      html += `<div class="emb" data-keep data-card="appliance-watch-card" data-key="aw:${esc(r.id)}" data-entities="${esc(r.machines.join(","))}" style="${tokenStyle(this._c.design)}"></div>`;
      cut("machines");
    }
    for (const v of r.vacuums) { html += this._vacBlock(v); cut(`vac:${v}`); }
    for (const m of r.mowers || []) { html += this._mowBlock(m); cut(`mow:${m}`); }
    const others = (this._home.vacuums || []).filter((v) => !r.vacuums.includes(v) && this._vacAreasOf(v).includes(r.id));
    if (others.length) { const da = lang(h) === "da"; html += `<div class="card vclean"><h3>${da ? "Støvsug" : "Vacuum"}</h3><div class="vbtn one">${others.map((v) => `<button class="go" data-act="vclean" data-id="${esc(v)}" data-area="${esc(r.id)}"><ha-icon icon="mdi:robot-vacuum"></ha-icon>${da ? "Støvsug" : "Vacuum"} ${esc(r.name)} · ${esc(this._st(v)?.attributes?.friendly_name || v)}</button>`).join("")}</div></div>`; }
    cut("vclean");
    // shortcuts: the room's scripts to run, its plain switches to turn on and off
    const sw = r.switches.filter((x) => this._st(x) && this._st(x).state !== "unavailable"), sc = r.scripts.filter((x) => this._st(x));
    if (sw.length || sc.length) {
      const dk = lang(h) === "da", nm = (x) => this._short(this._st(x).attributes.friendly_name || x.split(".")[1], r.name);
      html += `<div class="card shortcuts"><h3>${dk ? "Genveje" : "Shortcuts"}</h3><div class="scs">${sc.map((x) => `<button class="sc run" data-act="script" data-id="${esc(x)}"><ha-icon icon="${esc(this._st(x).attributes.icon || "mdi:play-circle-outline")}"></ha-icon><span>${esc(nm(x))}</span></button>`).join("")
        }${sw.map((x) => `<button class="sc ${this._st(x).state === "on" ? "on" : ""}" data-act="toggle" data-id="${esc(x)}"><ha-icon icon="${esc(this._st(x).attributes.icon || (this._st(x).state === "on" ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline"))}"></ha-icon><span>${esc(nm(x))}</span></button>`).join("")}</div></div>`;
      cut("shortcuts");
    }
    for (const c of this._ucCards(r.id)) B.push([`uc:${hashCfg(c)}`, this._ucSlot(c)]);
    return html.slice(0, head) + this._arrange(B, this._c.layout?.rooms?.[r.id], r.id) + (this._arr?.room === r.id ? this._arrDone() : "") + `</div>`;
  }
  // ---- arranging: hold a finger on a block, it lifts, the others wiggle; drag it, let go - saved for everyone ----
  _arrange(B, cfg, roomId) {
    const order = cfg?.blocks || [], hidden = cfg?.bhide || [], keys = B.map((b) => b[0]);
    const out = order.filter((k, i, a) => keys.includes(k) && a.indexOf(k) === i);
    keys.forEach((k, i) => {  // a block the saved order doesn't know (a new lamp, a new app): after the one it follows
      if (out.includes(k)) return;
      const before = keys.slice(0, i).reverse().find((x) => out.includes(x));
      out.splice(before ? out.indexOf(before) + 1 : 0, 0, k);
    });
    const arr = this._arr?.room === roomId, by = Object.fromEntries(B);
    const can = this._canArrange();
    return out.filter((k) => arr || !hidden.includes(k)).map((k) => `<div class="blk ${hidden.includes(k) ? "gone" : ""}" data-blk="${esc(k)}">${
      can ? `<button class="beye" data-act="bhide" data-id="${esc(k)}" aria-label="${da(this._h) ? "Skjul" : "Hide"}"><ha-icon icon="${hidden.includes(k) ? "mdi:eye-off-outline" : "mdi:eye-outline"}"></ha-icon></button>` : ""}${by[k]}</div>`).join("");
  }
  // small flags for a room: water on the floor, a sensor's battery running out, "occupied" (a bathroom in use)
  _roomFlags(r, small) {
    const h = this._h, dk = lang(h) === "da", out = [];
    for (const x of r.moist) if (this._st(x)?.state === "on") out.push(`<span class="flag bad"><ha-icon icon="mdi:water-alert"></ha-icon>${small ? "" : dk ? "Vand!" : "Water!"}</span>`);
    for (const x of r.status) { const v = this._st(x)?.state; if (v && !/^(ledig|free|off|unknown|unavailable|none|frei|vrij|ledigt?)$/i.test(v)) out.push(`<span class="flag busy"><ha-icon icon="mdi:shower-head"></ha-icon>${small ? "" : esc(v)}</span>`); }
    const low = r.batt.map((x) => [x, num(this._st(x)?.state)]).filter(([, v]) => v != null && v <= 15);
    if (low.length) out.push(`<span class="flag low"><ha-icon icon="mdi:battery-10"></ha-icon>${small ? "" : `${dk ? "Lavt batteri" : "Low battery"} · ${esc(this._short(this._st(low[0][0]).attributes.friendly_name || "", r.name))} ${Math.round(low[0][1])} %`}</span>`);
    return out.join("");
  }
  _ucSlot(c) { return `<div class="emb uc" data-keep data-uc="${esc(JSON.stringify(c))}" data-key="uc:${hashCfg(c)}" style="${tokenStyle(this._c.design)}"></div>`; }
  // ---- blinds and curtains: drawn as what they are; the kind is HA's own "show as" (device class), set from here ----
  _coverKind(c) {
    const own = DashPilotCard._covOpts?.[c]?.kind;  // our own choice (HA has no kind for vertical blinds)
    if (own) return own;
    const s = this._st(c), d = s?.attributes?.device_class, n = fold(`${c} ${s?.attributes?.friendly_name || ""}`);
    if (/lamelgardin|vertical|vertikal|lamellenvorhang/.test(n)) return "vertical";
    if (d === "curtain") return "curtain";
    if (d === "shutter") return "shutter";
    if (d === "shade") return "roller";
    if (d === "blind") return "venetian";
    if (/rullegardin|roller|rolgordijn|rollo/.test(n)) return "roller";
    if (/gardin|curtain|gordijn|vorhang/.test(n)) return "curtain";
    if (/persienne|lamel|venetian|jalousie|blind/.test(n)) return "venetian";
    if (/skodde|shutter|rolluik/.test(n)) return "shutter";
    return "roller";
  }
  _coverArt(kind, pos, tilt, turnOnly) {
    const cover = Math.max(0, Math.min(100, 100 - (pos ?? 0))) / 100;  // how much of the window is covered
    const W = 120, H = 86, x0 = 8, y0 = 8, w = W - 16, h = H - 16, sun = this._st("sun.sun")?.state === "above_horizon";
    let art = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="4" fill="url(#sky)"/>`;
    if (kind === "vertical") {
      // vertical slats: they gather at the side when open, and turn (tilt 100 = open, edge on)
      // blinds that only turn (no sideways run): always across the window, the position is how far they are turned
      const n = 12, gap = w / n, shown = turnOnly ? n : Math.max(1, Math.round(n * Math.max(.15, cover))),
        turn = turnOnly ? Math.max(.08, cover) : tilt == null ? .55 : 1 - tilt / 100;
      for (let i = 0; i < shown; i++) { const sw = Math.max(1.2, gap * .9 * turn + .8); art += `<rect x="${x0 + i * (!turnOnly && cover < .15 ? 2.2 : gap) + (gap - sw) / 2}" y="${y0}" width="${sw}" height="${h}" rx="1" fill="var(--c)" opacity=".9"/>`; }
      art += `<rect x="${x0}" y="${y0 - 2}" width="${w}" height="3" rx="1.5" fill="rgba(255,255,255,.75)"/>`;
    } else if (kind === "curtain") {
      const half = (w / 2) * Math.max(.12, cover);
      for (const [x, dir] of [[x0, 1], [x0 + w - half, -1]]) {
        art += `<rect x="${x}" y="${y0}" width="${half}" height="${h}" fill="var(--c)" opacity=".85"/>`;
        for (let i = 1; i < 4; i++) art += `<line x1="${x + (half * i) / 4}" y1="${y0}" x2="${x + (half * i) / 4}" y2="${y0 + h}" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>`;
      }
    } else {
      const lh = h * cover;
      if (kind === "venetian") {
        const n = Math.max(1, Math.round(lh / 6)), open = tilt == null ? .45 : 1 - tilt / 100;  // tilt 100 = open
        for (let i = 0; i < n; i++) art += `<rect x="${x0}" y="${y0 + i * 6}" width="${w}" height="${Math.max(1, 5 * open + .6)}" rx="1" fill="var(--c)" opacity=".9"/>`;
      } else {
        art += `<rect x="${x0}" y="${y0}" width="${w}" height="${lh}" fill="var(--c)" opacity="${kind === "shutter" ? .95 : .82}"/>`;
        if (kind === "shutter") for (let y = y0 + 5; y < y0 + lh; y += 5) art += `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="rgba(0,0,0,.3)" stroke-width="1"/>`;
      }
      art += `<rect x="${x0 - 2}" y="${y0 + lh - 2}" width="${w + 4}" height="4" rx="2" fill="rgba(255,255,255,.75)"/>`;
    }
    return `<svg class="win" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sun ? "#7fc8ff" : "#1b2350"}"/><stop offset="1" stop-color="${sun ? "#dff1ff" : "#3a2f6b"}"/></linearGradient></defs>
      ${art}<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2"/><line x1="${x0 + w / 2}" y1="${y0}" x2="${x0 + w / 2}" y2="${y0 + h}" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/></svg>`;
  }
  _loadCovOpts(ids) {
    if (DashPilotCard._covLoading || !this._h.callWS) return;
    DashPilotCard._covLoading = true;
    ids = [...new Set([...ids, ...(this._home.vacuums || [])])];
    if (!ids.length) return;
    this._h.callWS({ type: "config/entity_registry/get_entries", entity_ids: ids }).then((res) => {
      DashPilotCard._covOpts = Object.fromEntries(Object.entries(res || {}).map(([id, e]) => [id, e?.options?.dash_pilot || {}]));
      // the robots' rooms: HA's own "map vacuum segments to areas" (vacuum.clean_area, HA 2026.3+)
      DashPilotCard._vacAreas = Object.fromEntries(Object.entries(res || {}).map(([id, e]) => [id, Object.keys(e?.options?.vacuum?.area_mapping || {})]));
      DashPilotCard._all.forEach((x) => { x._sig = null; x._render(); });
    }).catch(() => { DashPilotCard._covOpts = {}; });
  }
  _coverBlock(c, r) {
    this._loadCovOpts(this._home.rooms.flatMap((x) => x.covers));
    const t = this.t, s = this._st(c); if (!s) return "";
    const a = s.attributes, f = a.supported_features || 0, kind = this._coverKind(c);
    const pos = num(a.current_position) ?? (s.state === "open" ? 100 : s.state === "closed" ? 0 : null);
    const tilt = num(a.current_tilt_position), canPos = (f & 4) !== 0, canTilt = (f & 128) !== 0;
    const pick = this._kindOpen === c;
    const turnOnly = kind === "vertical" && !canTilt;  // the lamellas only turn: open / close, not up / down
    const da = lang(this._h) === "da", up = turnOnly ? (da ? "Åbn" : "Open") : t.up, down = turnOnly ? (da ? "Luk" : "Close") : t.down;
    return `<div class="card cov" style="--c:${({ curtain: "#c9a27e", vertical: "#ece6da", roller: "#d8d2c8", venetian: "#e6e1d8", shutter: "#8d97a8" })[kind]}">
      <h3>${esc(this._short(a.friendly_name || c, r.name))}<button class="kind" data-act="kind" data-id="${esc(c)}">${esc(t.kinds[kind])} ▾</button></h3>
      ${pick ? `<div class="chips"><span class="ask">${esc(t.kindAsk)}</span>${Object.keys(t.kinds).map((k) => `<button class="${k === kind ? "on" : ""}" data-act="setkind" data-id="${esc(c)}" data-k="${k}">${esc(t.kinds[k])}</button>`).join("")}</div>` : ""}
      <div class="covrow">${this._coverArt(kind, pos, tilt, turnOnly)}
        <div class="covctl"><div class="blinds"><button data-act="cover" data-id="${esc(c)}" data-s="open_cover">${up}</button><button data-act="cover" data-id="${esc(c)}" data-s="stop_cover">${t.stop}</button><button data-act="cover" data-id="${esc(c)}" data-s="close_cover">${down}</button></div>
          ${canPos ? `<label class="rng"><span>${pos ?? "–"} %</span><input type="range" min="0" max="100" value="${pos ?? 0}" data-act="covpos" data-id="${esc(c)}" aria-label="${esc(a.friendly_name || c)}"></label>` : ""}
          ${canTilt ? `<label class="rng"><span>${t.tilt} ${tilt ?? "–"} %</span><input type="range" min="0" max="100" value="${tilt ?? 0}" data-act="covtilt" data-id="${esc(c)}" aria-label="${t.tilt}"></label>` : ""}</div></div></div>`;
  }
  _short(name, room) {
    const n = String(name), i = n.toLowerCase().indexOf(String(room).toLowerCase());
    const s = i === 0 ? n.slice(room.length).trim() : n;
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : n;
  }

  _render() {
    if (!this._h || !this._home) return;
    if (this._lp?.drag) return;  // a finger is moving something: drawn again when it lets go
    window.__dashPilotDesign = this._c.design;
    this._loadPipelines();
    const body = { room: () => this._roomHtml(), lights: () => this._lightsHtml(), heat: () => this._heatHtml(), machines: () => this._machinesHtml(), food: () => this._foodHtml(), energy: () => this._energyHtml(), discover: () => this._discoverHtml() }[this._c.mode]?.() ?? this._homeHtml();
    // the owner's own cards go at the end of the page (not in edit mode, which has its own list)
    const withCards = this._editing || this._c.mode === "room" ? body : body.replace(/<\/div>\s*$/, `${this._ucHtml(this._ucPage())}</div>`);
    const tpl = document.createElement("template");
    const sun = this._st("sun.sun"), el = num(sun?.attributes?.elevation);
    const sky = el == null ? "" : el > 18 ? "sun-day" : el > -6 ? "sun-low" : "sun-night";
    const wx = wxKind(this._weather()?.cond);
    tpl.innerHTML = `<style>${STYLE}</style><div class="dp d-${esc(this._c.design)} ${sky} ${wx ? "wx-" + wx : ""}">${wx && this._c.design !== "paper" ? `<div class="wxfx"></div>` : ""}${this._idle && this._c.mode === "home" ? this._saver() : withCards}${this._festHtml()}</div>`;
    // Our own box is morphed, never "the last element": card-mod and themes add elements to the shadow root (#dobbelt)
    const holder = document.createElement("div"); holder.appendChild(tpl.content);
    const box = holder.querySelector(".dp"), style = holder.querySelector("style");
    if (!this._box || !this._box.isConnected) { this.shadowRoot.prepend(style, box); this._box = box; }
    else morph(this._box, box);
    this._mountEp();
    if (!this._idleT && !this._idle) this._idleArm();
  }

  _wire() {
    // any touch: awake again, and the two quiet minutes start over
    const wake = (ev) => { if (this._idle) { this._idle = false; this._sig = null; this._render(); ev?.preventDefault?.(); ev?.stopPropagation?.(); } this._idleArm(); };
    this.shadowRoot.addEventListener("pointerdown", wake, true);
    this.shadowRoot.addEventListener("click", (ev) => {
      if (this._noClick && Date.now() - this._noClick < 600) { ev.stopPropagation(); ev.preventDefault(); return; }  // the drop, not a tap
      if (this._arr) {  // wiggling: the eye hides, Done or a tap beside the blocks ends - nothing else is pressed
        const b = ev.target.closest("[data-act='bhide'],[data-act='hhide'],[data-act='arrdone']");
        ev.stopPropagation(); ev.preventDefault();
        if (b?.dataset.act === "arrdone" || (!b && !ev.target.closest("[data-blk],[data-hb]"))) this._arrEnd();
        else if (b) this._arrHide(b.dataset.id);
        return;
      }
      const el = ev.target.closest("[data-act]"); if (!el) return;
      const a = el.dataset.act, id = el.dataset.id;
      if (a === "room") this._go(`${this._base()}/${id}`);
      else if (a === "back") this._go(`${this._base()}/home`);
      else if (a === "assist") DashPilotVoice.open(this._h, el.dataset.room || null, id, this._c.design);
      else if (a === "floor") { this._floor = id; this._sig = null; this._render(); }
      else if (a === "toggle") this._call(id.split(".")[0] === "switch" ? "switch" : "light", "toggle", { entity_id: id });
      else if (a === "fan") this._call("fan", "toggle", { entity_id: id });
      else if (a === "go") this._go(`${this._base()}/${el.dataset.path}`);
      else if (a === "edit") this._startEdit();
      else if (a === "ecancel") { if (this._draft?.design) this._c = { ...this._c, design: this._designAtEdit }; this._editing = false; this._draft = null; this._styleFor = null; this._sig = null; this._render(); }
      else if (a === "esave") this._saveEdit(false);
      else if (a === "ereset") this._saveEdit(true);
      else if (a === "ucadd") { this._ucPick = true; this._sig = null; this._render(); scanCards(this._h).then((x) => { this._scan = x; this._sig = null; this._render(); }); }
      else if (a === "ucclose") { this._ucPick = false; this._sig = null; this._render(); }
      else if (a === "ucpick") { const x = this._scan?.[+el.dataset.i]; if (x) (this._draft.cards[this._ucFor] = this._draft.cards[this._ucFor] || []).push(JSON.parse(JSON.stringify(x.cfg))); this._ucPick = false; this._sig = null; this._render(); }
      else if (a === "ucdel") { this._draft.cards[this._ucFor]?.splice(+el.dataset.i, 1); this._sig = null; this._render(); }
      else if (a === "ucup") { const l = this._draft.cards[this._ucFor], i = +el.dataset.i; if (l && i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]]; this._sig = null; this._render(); }
      else if (a === "edesign") { this._draft.design = id; this._c = { ...this._c, design: id }; this._sig = null; this._render(); }
      else if (a === "ehide") { const H = new Set(this._draft.hidden); H.has(id) ? H.delete(id) : H.add(id); this._draft.hidden = [...H]; this._sig = null; this._render(); }
      else if (a === "estyle") { this._styleFor = id || null; this._sig = null; this._render(); }
      else if (a === "ecolor") { (this._draft.rooms[id] = this._draft.rooms[id] || {}).color = el.dataset.c; this._sig = null; this._render(); }
      else if (a === "eicon") { (this._draft.rooms[id] = this._draft.rooms[id] || {}).icon = el.dataset.i; this._sig = null; this._render(); }
      else if (a === "eperson") {
        const cur = Array.isArray(this._draft.people) ? this._draft.people : this._people().map((p) => p.id);
        this._draft.people = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; this._sig = null; this._render();
      }
      else if (a === "meal") this._savePrefs({ meal_plan: id });
      else if (a === "mealedit") { this._mealEdit = !this._mealEdit; this._sig = null; this._render(); }
      else if (a === "mealhide") { const hid = new Set(DashPilotCard._prefs?.meal_hidden || []); hid.has(id) ? hid.delete(id) : hid.add(id); this._savePrefs({ meal_hidden: [...hid] }); }
      else if (a === "vac") this._call("vacuum", el.dataset.s, { entity_id: id });
      else if (a === "mow") this._call("lawn_mower", el.dataset.s, { entity_id: id });
      else if (a === "vfan") this._call("vacuum", "set_fan_speed", { entity_id: id, fan_speed: el.dataset.opt });
      else if (a === "vsel") this._call("select", "select_option", { entity_id: id, option: el.dataset.opt });
      else if (a === "vsegpick") { const set = (this._vsel[id] = this._vsel[id] || new Set()); set.has(el.dataset.seg) ? set.delete(el.dataset.seg) : set.add(el.dataset.seg); this._sig = null; this._render(); }
      else if (a === "vsegclear") { this._vsel[id] = new Set(); this._sig = null; this._render(); }
      else if (a === "vseg") {
        const ids = [...(this._vsel[id] || [])];
        if (ids.length) {
          if (this._vacAreasOf(id).length) this._call("vacuum", "clean_area", { entity_id: id, cleaning_area_id: ids });  // HA's own, any brand
          else this._call("vacuum", "send_command", { entity_id: id, command: "app_segment_clean", params: [{ segments: ids.map(Number), repeat: 1 }] });
          this._vsel[id] = new Set(); this._sig = null; this._render();
        }
      }
      else if (a === "vclean") this._call("vacuum", "clean_area", { entity_id: id, cleaning_area_id: [el.dataset.area] });
      else if (a === "fanlvl") this._call("fan", "set_percentage", { entity_id: id, percentage: parseFloat(el.dataset.p) });
      else if (a === "fanmode") this._call("fan", "set_preset_mode", { entity_id: id, preset_mode: el.dataset.m });
      else if (a === "lock") this._call("lock", "lock", { entity_id: id.split(",") });
      else if (a === "waste") { this._wasteOpen = true; this._sig = null; this._render(); }
      else if (a === "wclose") { if (ev.target.closest(".wbox") && !ev.target.closest("button[data-act='wclose']")) return; this._wasteOpen = false; this._sig = null; this._render(); }
      else if (a === "script") { this._call("script", "turn_on", { entity_id: id }); el.classList.add("ran"); setTimeout(() => el.classList.remove("ran"), 1200); }
      else if (a === "src") this._call("media_player", "select_source", { entity_id: id, source: el.dataset.s });
      else if (a === "alloff") this._call("light", "turn_off", { entity_id: this._home.rooms.flatMap((r) => r.lights).filter((l) => this._st(l)?.state === "on") });
      else if (a === "mood") this._call("select", "select_option", { entity_id: id, option: el.dataset.opt });
      else if (a === "temp") { const s = this._st(id); const v = (num(s?.attributes?.temperature) ?? 20) + parseFloat(el.dataset.d); this._call("climate", "set_temperature", { entity_id: id, temperature: v }); }
      else if (a === "media") this._call("media_player", el.dataset.s, { entity_id: id });
      else if (a === "cover") this._call("cover", el.dataset.s, { entity_id: id.split(",") });
      else if (a === "kind") { this._kindOpen = this._kindOpen === id ? null : id; this._sig = null; this._render(); }
      else if (a === "setkind") {
        const k = el.dataset.k, dcOf = { curtain: "curtain", vertical: "blind", roller: "shade", venetian: "blind", shutter: "shutter" }[k];
        this._kindOpen = null;
        // HA's own "show as" (device class), and our own kind for what HA has no word for (vertical blinds)
        this._h.callWS({ type: "config/entity_registry/update", entity_id: id, device_class: dcOf }).catch(() => {});
        this._h.callWS({ type: "config/entity_registry/update", entity_id: id, options_domain: "dash_pilot", options: k === "vertical" ? { kind: "vertical" } : {} }).catch(() => {});
        DashPilotCard._covOpts = { ...(DashPilotCard._covOpts || {}), [id]: k === "vertical" ? { kind: "vertical" } : {} };
        this._sig = null; this._render();
      }
    });
    this.shadowRoot.addEventListener("change", (ev) => {
      const el = ev.target;
      if (el.dataset?.act === "covpos") return this._call("cover", "set_cover_position", { entity_id: el.dataset.id, position: parseInt(el.value, 10) });
      if (el.dataset?.act === "covtilt") return this._call("cover", "set_cover_tilt_position", { entity_id: el.dataset.id, tilt_position: parseInt(el.value, 10) });
      if ("epage" in (el.dataset || {})) { this._ucFor = el.value; this._sig = null; this._render(); return; }
      if (el.dataset?.act === "vol") return this._call("media_player", "volume_set", { entity_id: el.dataset.id, volume_level: parseInt(el.value, 10) / 100 });
      if (el.dataset?.act !== "bri") return;
      const r = this._home.rooms.find((x) => x.id === el.dataset.area); if (!r) return;
      const v = parseInt(el.value, 10);
      if (v <= 0) this._call("light", "turn_off", { entity_id: r.lights });
      else this._call("light", "turn_on", { entity_id: r.lights, brightness_pct: v });
    });
    this.shadowRoot.addEventListener("input", (ev) => {
      const el = ev.target;
      if (el.dataset?.ename && this._draft) { (this._draft.rooms[el.dataset.ename] = this._draft.rooms[el.dataset.ename] || {}).name = el.value; return; }
      if (el.dataset?.act !== "bri") return;
      const box = el.parentElement; box.querySelector("i").style.width = el.value + "%"; box.querySelector("span").textContent = el.value + " %";
    });
    // edit mode: drag a room by its grip (finger or mouse); it swaps with the room under the pointer
    // Hold a finger on a room (home) or a block (room page) half a second: everything wiggles, the held one follows
    // the finger, the page scrolls by itself near the top and bottom, let go and it's saved. Admins only.
    const SEL = "[data-blk],[data-hb]";
    this.shadowRoot.addEventListener("pointerdown", (ev) => {
      if (!this._canArrange() || ev.button > 0) return;
      const el = ev.target.closest?.(SEL);
      if (!el || ev.target.closest("input,select,textarea,.slider,[data-act='bhide'],[data-act='hhide'],.arrdone")) return;
      clearTimeout(this._lp?.t);
      this._lp = { key: el.dataset.blk || el.dataset.hb, x: ev.clientX, y: ev.clientY, id: ev.pointerId, drag: false };
      this._lp.t = setTimeout(() => this._lpGo(), this._arr ? 160 : 500);
    });
    this.shadowRoot.addEventListener("pointermove", (ev) => {
      const lp = this._lp; if (!lp) return;
      lp.cx = ev.clientX; lp.cy = ev.clientY;
      if (!lp.drag) { if (Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) { clearTimeout(lp.t); this._lp = null; } return; }
      ev.preventDefault(); this._lpMove();
    });
    const lpEnd = () => {
      const lp = this._lp; if (!lp) return;
      clearTimeout(lp.t); this._lp = null;
      if (!lp.drag) return;
      cancelAnimationFrame(lp.raf);
      if (lp.el) { lp.el.classList.remove("lift"); lp.el.style.transform = ""; lp.el.style.pointerEvents = ""; }
      this._noClick = Date.now();
      this._arrSave();
      this._sig = null; this._render();  // now the hidden ones and Done show
    };
    this.shadowRoot.addEventListener("pointerup", lpEnd); this.shadowRoot.addEventListener("pointercancel", lpEnd);
    // while dragging the page must not scroll under the finger (touch), and no long-press menu
    this.addEventListener("touchmove", (ev) => { if (this._lp?.drag) ev.preventDefault(); }, { passive: false });
    this.shadowRoot.addEventListener("contextmenu", (ev) => { if (this._lp || this._arr) ev.preventDefault(); });
    this.shadowRoot.addEventListener("pointerdown", (ev) => {
      const g = ev.target.closest?.("[data-grip]"); if (!g || !this._editing) return;
      ev.preventDefault(); this._drag = g.dataset.grip; g.setPointerCapture?.(ev.pointerId); this._sig = null; this._render();
    });
    this.shadowRoot.addEventListener("pointermove", (ev) => {
      if (!this._drag) return;
      const over = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("[data-room]");
      const to = over?.dataset.room; if (!to || to === this._drag) return;
      const o = this._draft.order, i = o.indexOf(this._drag), j = o.indexOf(to);
      if (i < 0 || j < 0) return;
      o.splice(i, 1); o.splice(j, 0, this._drag); this._sig = null; this._render();
    });
    const drop = () => { if (this._drag) { this._drag = null; this._sig = null; this._render(); } };
    this.shadowRoot.addEventListener("pointerup", drop); this.shadowRoot.addEventListener("pointercancel", drop);
    // the clock moves even when nothing else changes
    this._tick = setInterval(() => { if (this.isConnected) { this._sig = null; this._render(); } }, 30000);
    setTimeout(() => this._idleArm(), 1000);
  }
}

// ---------- the design: Nordlys (more designs follow) ----------
const STYLE = `
:host{display:block}
*{box-sizing:border-box}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:inherit}
ha-icon{--mdc-icon-size:21px}
.dp{--bg:#05040b;--fg:#f4f1ff;--card:rgba(255,255,255,.06);--line:rgba(255,255,255,.09);--hl:linear-gradient(90deg,#7dffcf,#b59bff);
  font-family:Inter,"Segoe UI",Roboto,system-ui,sans-serif;color:var(--fg);background:var(--bg);min-height:100vh;border-radius:var(--ha-card-border-radius,0)}
.wrap{position:relative;overflow:hidden;padding:22px 18px 40px;max-width:760px;margin:0 auto;min-height:100vh}
.sky{position:absolute;inset:-90px -70px auto -70px;height:560px;filter:blur(48px);pointer-events:none}
.sky i{position:absolute;border-radius:50%;display:block;animation:drift 22s ease-in-out infinite alternate}
.sky .a1{width:340px;height:260px;left:-20px;top:60px;background:#2bd6a2}
.sky .a2{width:300px;height:240px;left:45%;top:10px;background:#6b4dff;animation-duration:28s}
.sky .a3{width:240px;height:190px;left:15%;top:230px;background:#ff4fb8;opacity:.6;animation-duration:34s}
.room .sky .a3{background:var(--c);opacity:.7}
@keyframes drift{from{transform:translate(0,0) scale(1)}to{transform:translate(40px,30px) scale(1.15)}}
@media (prefers-reduced-motion:reduce){.sky i{animation:none}}
/* ---- every screen: phone, tablet, computer and TV - by the card's own width, so it fits a narrow column too ---- */
.dp{container-type:inline-size}
@media (hover:hover){.r,.card,.fl,.meal,.app,.mine{transition:transform .2s,box-shadow .2s}.r:hover,.app:hover{transform:translateY(-2px)}}
button:focus-visible,a:focus-visible,select:focus-visible{outline:3px solid var(--dp-accent,#7dffcf);outline-offset:3px}
@container (min-width:900px){
  .wrap{max-width:1500px;padding:34px 40px 60px}
  .wrap.home{display:grid;grid-template-columns:minmax(340px,.85fr) 1.5fr;column-gap:48px;align-items:start}
  .wrap.home>.hl{position:sticky;top:20px}.wrap.home .say{font-size:25px}
  .rooms{grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
  .r .n{font-size:16px}.r .t{font-size:26px}
  .wrap:not(.home):not(.disc){columns:2;column-gap:18px}
  .wrap:not(.home):not(.disc)>*{break-inside:avoid}
  .wrap:not(.home):not(.disc)>:is(.sky,.top,.hero,.say,.floors,.chips,.sec,.tiles,.slot:empty,.sunarc,.ebar){column-span:all}
  .wrap:not(.home):not(.disc)>:is(.card,.emb,.ep,.list,.dock,.slot,.blk){display:block;width:100%;margin:0 0 14px}
  .wrap:not(.home):not(.disc)>.blk>:is(.card,.emb){margin-top:0}
  .disc .apps{grid-template-columns:repeat(2,1fr)}.disc .mines{grid-template-columns:repeat(4,1fr)}
  .dp.d-dybhav .r.sz-l{width:230px}.dp.d-dybhav .r.sz-m{width:175px}.dp.d-dybhav .r.sz-s{width:140px}
  .dp.d-sol .rooms{margin:0}.dp.d-sol .sunarc{max-width:390px}
}
/* a TV: the same layout, bigger, to read from the sofa */
@container (min-width:1700px){.wrap{zoom:1.3}.time{font-size:110px}}
.top,.say,.rooms,.sec,.list,.dock,.floors,.nav,.hero,.card,.empty{position:relative}
.top{display:flex;justify-content:space-between;gap:12px;margin-bottom:16px}
.time{font-size:84px;font-weight:200;letter-spacing:-.05em;line-height:.9;white-space:nowrap}.time .ap{font-size:22px;letter-spacing:.04em;margin-left:8px;opacity:.75;font-weight:400}
.date{font-size:12.5px;letter-spacing:.18em;text-transform:uppercase;opacity:.72;margin-top:8px}
.wx{text-align:right;font-size:13px;opacity:.88;margin-top:12px}.wx b{display:block;font-size:30px;font-weight:300}
.say{margin:22px 0 18px;font-size:21px;line-height:1.32;font-weight:300;max-width:560px}
.say b{font-weight:600;background:var(--hl);-webkit-background-clip:text;background-clip:text;color:transparent}
.floors{display:flex;gap:8px;margin-bottom:12px}
.fl{padding:8px 14px;border-radius:16px;background:var(--card);border:1px solid var(--line);font-size:12.5px;letter-spacing:.06em;opacity:.75}
.fl.on{opacity:1;border-color:rgba(255,255,255,.3)}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
.r{aspect-ratio:1;border-radius:26px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;background:var(--card);border:1px solid var(--line);position:relative;overflow:hidden;transition:border-color .4s}
.r.on{border-color:color-mix(in srgb,var(--c) 70%,transparent)}
.r.on::before{content:"";position:absolute;width:130px;height:130px;border-radius:50%;background:var(--c);filter:blur(28px);opacity:.8;top:-44px;right:-44px}
.r>*{position:relative}.r .n{font-size:13px;font-weight:600}.r .s{font-size:11px;opacity:.7;margin-top:2px}.r .t{font-size:19px;font-weight:300}
.r .hd{display:flex;justify-content:space-between;align-items:flex-start}
.sec{margin:20px 2px 9px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;opacity:.6;display:flex;justify-content:space-between}
.sec em{font-style:normal;letter-spacing:.06em;text-transform:none}
.list{display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:20px;background:var(--card);border:1px solid var(--line);font-size:13px}
.row b{font-weight:600;white-space:nowrap}.row small{opacity:.65;margin-left:auto;white-space:nowrap}
.bar{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden}.bar i{display:block;height:100%;background:var(--hl)}
.plan{display:flex;gap:3px;align-items:flex-end;height:36px;flex:1}.plan i{flex:1;border-radius:3px;display:block;opacity:.8}
.dock{margin-top:16px;min-height:72px;border-radius:28px;background:var(--card);border:1px solid var(--line);display:flex;align-items:center;justify-content:space-around;font-size:11px;padding:10px}
.dock div{text-align:center;opacity:.92}.dock b{display:block;font-size:17px;font-weight:500}
.empty{padding:40px 10px;text-align:center;opacity:.7}
.ppl{position:relative;display:flex;gap:14px;overflow-x:auto;scrollbar-width:none;margin:0 -18px 14px;padding:2px 18px}
.pp{flex:none;width:64px;text-align:center;opacity:.6}.pp.home{opacity:1}
.av{width:56px;height:56px;border-radius:50%;margin:0 auto 6px;display:grid;place-items:center;font-weight:700;font-size:20px;background:rgba(255,255,255,.1) center/cover;border:2px solid rgba(255,255,255,.15)}
.pp.home .av{border-color:#7dffcf;box-shadow:0 0 14px rgba(125,255,207,.35)}
.pp b{display:block;font-size:12.5px;font-weight:600}.pp small{display:block;font-size:10.5px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp.home small{color:#7dffcf;opacity:1}
.tiles{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px}
.tile{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:24px;background:var(--card);border:1px solid var(--line)}
.tile b{font-size:24px;font-weight:300;display:block}.tile b em{font-style:normal;font-size:13px;opacity:.75}.tile small{font-size:11.5px;opacity:.7}
.soc{width:48px;height:48px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(#7dffcf calc(var(--p)*1%),rgba(255,255,255,.1) 0)}
.soc span{width:38px;height:38px;border-radius:50%;background:#0d0b18;display:grid;place-items:center;font-size:12.5px;font-weight:700}
.fl .cnt{display:inline-grid;place-items:center;min-width:18px;height:18px;border-radius:9px;background:rgba(125,255,207,.25);color:#7dffcf;font-size:10.5px;margin-left:6px;padding:0 5px}
.ep{position:relative;border-radius:26px;overflow:hidden;margin-bottom:12px}
.ptitle{font-size:46px;font-weight:250;letter-spacing:-.03em;line-height:1}
.stack{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:0 12px}
.lnk{font-size:14px;letter-spacing:.02em;text-transform:none;font-weight:600;opacity:1}
.pill{display:inline-block;margin-left:8px;padding:6px 14px;border-radius:16px;background:var(--card);border:1px solid var(--line);font-size:13px;vertical-align:middle}
.slot{position:relative}
.pen{margin-left:auto;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--card);border:1px solid var(--line);opacity:.7;--mdc-icon-size:18px}
.r .hd ha-icon{color:var(--rc,currentColor)}
.r:not(.on){background:linear-gradient(160deg,color-mix(in srgb,var(--rc,transparent) 14%,transparent),var(--card) 70%)}
.r.edit{background:linear-gradient(160deg,color-mix(in srgb,var(--rc) 30%,transparent),var(--card) 75%)}
.editing .r.edit{outline:2px dashed rgba(255,255,255,.35);outline-offset:-5px;touch-action:none}
.r.edit.gone{opacity:.35}.r.edit.dragging{transform:scale(1.06) rotate(-2deg);box-shadow:0 18px 40px rgba(0,0,0,.5);z-index:3}
.grip{cursor:grab;opacity:.8;padding:2px}.etools{display:flex;gap:6px;margin-top:6px}.etools button{width:32px;height:32px;border-radius:10px;background:rgba(0,0,0,.35);display:grid;place-items:center;--mdc-icon-size:17px}
.say.small{font-size:14px;opacity:.85}
.ppick{position:relative}.ppick button{background:rgba(255,255,255,.07)}.ppick button.on{background:rgba(125,255,207,.22);color:#7dffcf}
.sheet{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:5;padding:16px;border-radius:24px;background:rgba(18,15,34,.97);border:1px solid var(--line);box-shadow:0 20px 50px rgba(0,0,0,.6)}
.sh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.sh b{font-size:17px}
.nm{display:flex;flex-direction:column;gap:6px;font-size:12px;opacity:.85}.nm input{font:inherit;font-size:15px;color:var(--fg);background:rgba(255,255,255,.08);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.pal{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.pal button{width:34px;height:34px;border-radius:50%;background:var(--c)}.pal button.on{outline:3px solid #fff;outline-offset:2px}
.ics{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.ics button{width:40px;height:40px;border-radius:12px;background:rgba(255,255,255,.07);display:grid;place-items:center}.ics button.on{background:rgba(125,255,207,.25);color:#7dffcf}
.ebar{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:5;display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;padding:8px;border-radius:22px;background:rgba(18,15,34,.95);border:1px solid var(--line)}
.ebar button{height:46px;border-radius:16px;background:rgba(255,255,255,.08);font-weight:600;text-align:center}.ebar button.go{background:linear-gradient(135deg,#2bd6a2,#6b4dff);color:#05040b}
.editing{padding-bottom:110px}
.meal{display:flex;align-items:center;gap:12px;width:100%;padding:10px 14px;margin:-4px 0 14px;border-radius:20px;background:var(--card);border:1px solid var(--line);text-align:left}
.meal .mi{font-size:22px}.meal small{display:block;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.65}.meal b{font-weight:600;font-size:14.5px}
.meal em{margin-left:auto;font-style:normal;font-size:12px;opacity:.7;white-space:nowrap}
.mname{font-size:22px;font-weight:300;margin-top:10px;line-height:1.25}.mdesc{font-size:13px;opacity:.78;margin-top:6px;line-height:1.45}
.plans{position:relative;margin:0 0 12px}.plans button{display:inline-flex;align-items:center;gap:6px;--mdc-icon-size:16px}
.plans button.off{opacity:.45;text-decoration:line-through}.plans button.edit{margin-left:auto;background:none;border:0;color:#7dffcf}.plans button{background:rgba(255,255,255,.1);border:1px solid var(--line);color:var(--fg)}
.vc{position:relative;overflow:hidden;isolation:isolate}
.vc::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(90% 80% at 100% 0%,rgba(48,209,88,.16),transparent 60%),radial-gradient(70% 70% at 0% 100%,rgba(100,210,255,.1),transparent 60%)}
.vh{display:flex;align-items:center;gap:13px}
.bot{position:relative;width:54px;height:54px;flex:none}
.bot .body{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#4a4f63,#1b1d28 70%);border:2px solid rgba(255,255,255,.14);box-shadow:0 6px 16px rgba(0,0,0,.5)}
.bot .lid{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(circle,#2a2e3d,#11131b);border:2px solid rgba(255,255,255,.18)}
.bot .eye{position:absolute;left:50%;top:7px;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:var(--vcol);box-shadow:0 0 10px var(--vcol)}
.bot .ring{position:absolute;inset:-6px;border-radius:50%;border:2px dashed color-mix(in srgb,var(--vcol) 60%,transparent);opacity:0}
.bot.run .body{animation:spin 6s linear infinite}.bot.run .ring{opacity:1;animation:spin 3s linear infinite reverse}
.bot.charge .eye{animation:blink 1.6s ease-in-out infinite}@keyframes blink{0%,100%{opacity:1}50%{opacity:.2}}
.vt{flex:1;min-width:0}.vt b{display:block;font-size:17px;font-weight:650}.vt small{display:block;opacity:.7;font-size:12.5px;margin-top:2px}.vt .stt{color:var(--vcol);font-weight:600}
.vbat{position:relative;width:52px;height:52px;flex:none}.vbat svg{transform:rotate(-90deg)}.vbat span{position:absolute;inset:0;display:grid;place-items:center;font-size:13px;font-weight:700}
.vmap{position:relative;margin-top:12px;border-radius:18px;overflow:hidden;min-height:120px;display:flex;justify-content:center;align-items:center;padding:8px 8px 30px;
  background:radial-gradient(80% 90% at 50% 40%,rgba(100,210,255,.10),transparent 70%),#0a0c16;border:1px solid rgba(255,255,255,.08)}
.vmap img{width:100%;height:auto;max-height:200px;object-fit:contain;filter:saturate(1.15) brightness(1.05) drop-shadow(0 0 10px rgba(100,210,255,.25))}
.vroom{position:absolute;left:12px;bottom:8px;font-size:12.5px;font-weight:600;display:flex;gap:6px;align-items:center;--mdc-icon-size:16px}
.mapst{position:absolute;right:10px;bottom:8px;display:flex;gap:6px}.mapst span{font-size:11.5px;padding:3px 8px;border-radius:9px;background:rgba(8,9,16,.7);border:1px solid rgba(255,255,255,.1)}
.rlbl{font-size:12px;opacity:.8;margin:12px 2px 0;display:flex;justify-content:space-between}.lnk2{color:#64d2ff}
.vrooms{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.rm{border:1px solid rgba(255,255,255,.10);background:rgba(255,255,255,.06);border-radius:12px;padding:6px 11px;font-size:12.5px}
.rm.on{border-color:#30d158;background:rgba(48,209,88,.22);box-shadow:0 0 12px -3px #30d158}
.vmodes{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;margin-top:10px}
.vm{flex:none;border:1px solid rgba(255,255,255,.10);background:rgba(255,255,255,.06);border-radius:13px;padding:7px 12px;font-size:12.5px;display:flex;gap:6px;align-items:center;--mdc-icon-size:16px}
.vm.on{border-color:var(--vcol);background:color-mix(in srgb,var(--vcol) 22%,transparent);box-shadow:0 0 14px -4px var(--vcol)}
.vbtn{display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px;margin-top:12px}
.vbtn button{height:44px;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.08);font-size:14px;font-weight:600;display:flex;gap:7px;align-items:center;justify-content:center;text-align:center}
.vbtn button.go{background:linear-gradient(135deg,#30d158,#0a84ff);border:0;box-shadow:0 0 20px -4px rgba(48,209,88,.8)}
.vbtn.one{grid-template-columns:1fr}
.mw::before{background:radial-gradient(90% 80% at 100% 0%,rgba(48,209,88,.20),transparent 60%),radial-gradient(70% 70% at 0% 100%,rgba(100,210,255,.10),transparent 60%)}
.mwic{width:54px;height:54px;flex:none;border-radius:18px;display:grid;place-items:center;background:color-mix(in srgb,var(--vcol) 18%,rgba(255,255,255,.06));border:1px solid color-mix(in srgb,var(--vcol) 45%,transparent);color:var(--vcol)}
.mwic ha-icon{--mdc-icon-size:30px}
.lawnw{margin-top:12px;border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 0 0 1px rgba(0,0,0,.2),0 10px 24px -14px rgba(0,0,0,.7)}
.lawn{display:block;width:100%;height:auto;aspect-ratio:340/118}
.mwpos{transition:transform 2.5s ease-in-out}
.mwpos.mstop{transform:translate(0,5.5px)}.mwpos.mhome{transform:translate(calc(var(--L) * -1),-5.5px) scaleX(-1)}
.mwpos.mrun{animation:mowrun 24s linear infinite}
@keyframes mowrun{0%{transform:translate(calc(var(--L) * -1),-16.5px)}22%{transform:translate(var(--L),-16.5px)}25%{transform:translate(var(--L),-5.5px) scaleX(-1)}47%{transform:translate(calc(var(--L) * -1),-5.5px) scaleX(-1)}50%{transform:translate(calc(var(--L) * -1),5.5px)}72%{transform:translate(var(--L),5.5px)}75%{transform:translate(var(--L),16.5px) scaleX(-1)}97%{transform:translate(calc(var(--L) * -1),16.5px) scaleX(-1)}100%{transform:translate(calc(var(--L) * -1),-16.5px)}}
.lane{transform-box:fill-box;animation:24s linear infinite}
.lane.l0{transform-origin:left;animation-name:ln0}.lane.l1{transform-origin:right;animation-name:ln1}.lane.l2{transform-origin:left;animation-name:ln2}.lane.l3{transform-origin:right;animation-name:ln3}
@keyframes ln0{0%{transform:scaleX(0)}22%,99%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes ln1{0%,25%{transform:scaleX(0)}47%,99%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes ln2{0%,50%{transform:scaleX(0)}72%,99%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes ln3{0%,75%{transform:scaleX(0)}97%,99%{transform:scaleX(1)}100%{transform:scaleX(0)}}
.mwled{animation:blink 2s ease-in-out infinite}.mwchg{animation:blink 1.4s ease-in-out infinite}
.clip circle{animation:clip .6s linear infinite}@keyframes clip{from{opacity:1;transform:translateX(0)}to{opacity:0;transform:translateX(-8px)}}
.mwchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.mwchips span{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);font-size:12.5px}
.mwchips ha-icon{--mdc-icon-size:15px;opacity:.75}
.vc.mw .vbtn.n2{grid-template-columns:2fr 1fr}.vc.mw .vbtn.n1{grid-template-columns:1fr}
@media (prefers-reduced-motion:reduce){.mwpos.mrun,.lane{animation:none}}
.warn{margin-top:10px;padding:8px 11px;border-radius:12px;background:rgba(255,159,10,.14);border:1px solid rgba(255,159,10,.35);color:#ffc46b;font-size:12.5px;display:flex;gap:7px;align-items:center;--mdc-icon-size:16px}
.kind{margin-left:auto;font-size:11.5px;letter-spacing:.04em;text-transform:none;padding:4px 10px;border-radius:12px;background:rgba(255,255,255,.08);opacity:1}
.cov h3{align-items:center;gap:8px}.ask{font-size:12px;opacity:.7;align-self:center;margin-right:4px}
.covrow{display:flex;gap:14px;align-items:center;margin-top:12px}
.win{width:132px;flex:none;filter:drop-shadow(0 6px 14px rgba(0,0,0,.35))}
.covctl{flex:1;display:flex;flex-direction:column;gap:10px;min-width:0}.covctl .blinds{margin:0}
.rng{display:flex;flex-direction:column;gap:4px;font-size:12px;opacity:.85}.rng input{width:100%;accent-color:#7dffcf}
.emb{position:relative;margin-top:12px}
.gpw{position:relative;margin-top:12px}.gpl{display:block;margin:0 4px 6px;font-size:13px;opacity:.8}
.gpw .emb{margin-top:0}
.emb,.ep{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-radius:var(--dp-radius,26px)}
.emb>*,.ep>*{display:block;height:max-content}
/* the day's plans */
.agenda{margin:0 0 14px}.agenda h3{margin-bottom:6px}
.ag{display:flex;align-items:baseline;gap:12px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}.ag:first-of-type{border-top:0}
.agt{flex:none;width:72px;font-variant-numeric:tabular-nums;opacity:.7;font-size:13px}.agn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.agw{flex:none;font-size:11.5px;padding:2px 9px;border-radius:999px;background:color-mix(in srgb,var(--dp-accent,#7dffcf) 18%,transparent);color:var(--dp-accent,#7dffcf)}
.d-paper .agw{background:#000;color:#fff}
/* the bins sheet */
.wsheet{position:absolute;left:0;right:0;bottom:auto;height:100vh;z-index:70;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;padding:0;border:0;border-radius:0;max-height:none}
.wbox{width:100%;max-width:560px;background:var(--dp-panel,#14121f);border:1px solid var(--line);border-radius:26px 26px 0 0;padding:18px 18px 28px;max-height:75vh;overflow:auto;
  background:linear-gradient(var(--card),var(--card)),var(--bg,#05040b)}
.wrow{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--line)}.wrow:first-of-type{border-top:0}
.wic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--card);--mdc-icon-size:20px;flex:none}
.wrow.soon .wic{background:color-mix(in srgb,var(--dp-accent,#7dffcf) 22%,transparent);color:var(--dp-accent,#7dffcf)}
.wn{flex:1;min-width:0}.wn b{display:block;font-size:14px;font-weight:600}.wn small{display:block;font-size:12px;opacity:.6;margin-top:2px}
.wd{font-size:13px;opacity:.85;flex:none}.wrow.soon .wd{color:var(--dp-accent,#7dffcf);opacity:1;font-weight:600}
.d-paper .wbox{background:#fff;border:3px solid #000}.d-paper .wrow.soon .wic{background:#000;color:#fff}.d-paper .wrow.soon .wd{color:#000}
/* bins due soon: a gentle pulse */
.nc[data-soon] ha-icon{animation:soon 1.6s ease-in-out infinite}.ncm{font-style:normal;opacity:.6;margin-left:2px}@keyframes soon{50%{opacity:.35}}
/* a room's shortcuts */
.scs{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-top:10px}
.sc{display:flex;align-items:center;gap:9px;padding:12px;border-radius:16px;background:var(--card);border:1px solid var(--line);font-size:13px;text-align:left;--mdc-icon-size:20px}
.sc span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc.on{background:color-mix(in srgb,var(--dp-accent,#7dffcf) 20%,transparent);border-color:color-mix(in srgb,var(--dp-accent,#7dffcf) 55%,transparent)}
.sc.run ha-icon{color:var(--dp-accent,#7dffcf)}.sc.ran{animation:ran 1.2s}@keyframes ran{30%{transform:scale(.96);background:color-mix(in srgb,var(--dp-accent,#7dffcf) 30%,transparent)}}
.d-paper .sc{background:#fff;border:2px solid #000}.d-paper .sc.on{background:#000;color:#fff}.d-paper .sc.run ha-icon{color:inherit}
/* a room's small flags */
.flag{display:inline-flex;align-items:center;gap:4px;margin-right:10px;font-size:12px;--mdc-icon-size:15px}
.flag.bad{color:#ff6b6b}.flag.busy{color:#ffb35c}.flag.low{color:#ffd166}
.tflags{display:inline-flex;gap:2px;margin-left:auto;margin-right:6px}.tflags .flag{margin:0}
.d-paper .flag{color:#000;font-weight:700}
/* a speaker's volume and source */
.vol{display:flex;align-items:center;gap:10px;margin-top:12px;--mdc-icon-size:18px;opacity:.9}
.vol input{flex:1;accent-color:var(--dp-accent,#7dffcf)}
.srcs{margin-top:8px}
/* right now: chips for this time of day */
.nows{display:flex;gap:8px;flex-wrap:wrap;margin:-4px 0 14px}
.nc{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border-radius:999px;background:var(--card);border:1px solid var(--line);font-size:13px;--mdc-icon-size:17px}
.nc[disabled]{cursor:default;opacity:.9}.nc ha-icon{color:var(--dp-accent,#7dffcf)}
.d-paper .nc{background:#fff;border:2px solid #000}.d-paper .nc ha-icon{color:#000}
/* the real weather on the sky */
.wxfx{position:absolute;inset:0;pointer-events:none;z-index:0;overflow:hidden}
.wx-rain .wxfx,.wx-storm .wxfx{background-image:repeating-linear-gradient(105deg,transparent 0 22px,rgba(190,220,255,.22) 22px 23px,transparent 23px 47px);background-size:100% 160px;animation:rain .55s linear infinite;
  -webkit-mask-image:linear-gradient(#000,transparent 70%);mask-image:linear-gradient(#000,transparent 70%)}
@keyframes rain{to{background-position:-40px 160px}}
.wx-snow .wxfx{background-image:radial-gradient(circle,rgba(255,255,255,.85) 0 1.6px,transparent 2.2px),radial-gradient(circle,rgba(255,255,255,.6) 0 1.1px,transparent 1.6px);
  background-size:120px 140px,80px 90px;animation:snow 14s linear infinite;-webkit-mask-image:linear-gradient(#000,transparent 75%);mask-image:linear-gradient(#000,transparent 75%)}
@keyframes snow{to{background-position:30px 560px,-20px 360px}}
.wx-storm .wxfx::after{content:"";position:absolute;inset:0;background:#fff;opacity:0;animation:flash 9s infinite}
@keyframes flash{0%,93%,97%,100%{opacity:0}94%{opacity:.18}96%{opacity:.08}}
.wx-cloud .sky,.wx-rain .sky,.wx-storm .sky{filter:blur(48px) saturate(.55) brightness(.7)}
.wx-fog .sky{filter:blur(60px) saturate(.35) brightness(.9)}.wx-fog .wxfx{background:linear-gradient(180deg,rgba(220,225,235,.16),transparent 65%)}
@media (prefers-reduced-motion:reduce){.wxfx,.wxfx::after{animation:none!important}}
/* Nordlys: the aurora (AURORA) - soft wavy curtains behind the text, stronger at night, stars behind it */
.aur{display:none}
.d-nordlys .aur{display:block;position:absolute;left:-40px;width:calc(100% + 80px);top:-20px;height:400px;pointer-events:none;z-index:-1;
  filter:blur(3px) saturate(1.15);opacity:.75;-webkit-mask-image:linear-gradient(#000 50%,transparent);mask-image:linear-gradient(#000 50%,transparent)}
.d-nordlys .sky{z-index:-2}.d-nordlys .wrap{isolation:isolate}
.d-nordlys .wrap::before{content:"";position:absolute;inset:0 0 auto 0;height:380px;z-index:-3;pointer-events:none;opacity:0;transition:opacity 2s;
  background-image:radial-gradient(circle,#fff 0 1px,transparent 1.4px),radial-gradient(circle,rgba(255,255,255,.7) 0 .8px,transparent 1.2px);
  background-size:97px 83px,53px 61px;background-position:11px 7px,31px 23px}
.d-nordlys.sun-night .wrap::before,.d-nordlys.sun-low .wrap::before{opacity:.5}
.d-nordlys .aur .cur2{opacity:.7}
@container (min-width:900px){.d-nordlys .aur{filter:blur(7px) saturate(1.15)}}  /* stretched wide: softer, so the rays never look like a grid */
.d-nordlys.sun-day .aur{opacity:.3}.d-nordlys.sun-night .aur{opacity:.95}
.d-nordlys.sun-night .sky,.d-nordlys.sun-low .sky{opacity:.55}
.d-nordlys .say,.d-nordlys .time,.d-nordlys .date{text-shadow:0 1px 14px rgba(5,4,11,.55)}
/* Nordlys through the day: faint by day, the aurora flares and dances at night */
.d-nordlys.sun-day{background:#0a0c18}.d-nordlys.sun-day .sky{opacity:.42}
.d-nordlys.sun-night .sky{filter:blur(42px) saturate(1.35) brightness(1.12)}
.d-nordlys.sun-night .sky i{animation-duration:13s}.d-nordlys.sun-night .sky .a2{animation-duration:17s}.d-nordlys.sun-night .sky .a3{opacity:.8;animation-duration:21s}
/* Dybhav through the day: light turquoise water with sunbeams by day, the deep dark sea at night */
.d-dybhav.sun-day{background:radial-gradient(130% 60% at 50% 0%,#2aa7d6 0%,#0c5f92 42%,#03253f 85%)}
.d-dybhav.sun-day .wrap::before{content:"";position:absolute;inset:0 0 auto 0;height:620px;pointer-events:none;
  background:repeating-linear-gradient(100deg,rgba(200,245,255,.10) 0 22px,transparent 22px 70px);-webkit-mask-image:linear-gradient(#000,transparent);mask-image:linear-gradient(#000,transparent);animation:beams 9s ease-in-out infinite alternate}
@keyframes beams{from{transform:translateX(-20px)}to{transform:translateX(20px)}}
.d-dybhav.sun-night{background:radial-gradient(130% 60% at 50% 0%,#06243f 0%,#020f1f 50%,#010610 90%)}
.d-dybhav.sun-night .wrap::after{opacity:.95;background-size:120px 160px,80px 110px}
/* E-papir at night: white on black, so a wall screen doesn't light up a dark room */
.d-paper.sun-night{filter:grayscale(1) contrast(1.08) invert(1)}
/* Horisont: the sky's colour from where the real sun is */
.d-sol.sun-day{background:linear-gradient(180deg,#8fc6ff 0px,#ffc59a 260px,#d97aa0 460px,#4a2456 680px,#1b0c18 950px)}
.d-sol.sun-night{background:linear-gradient(180deg,#1c1d4a 0px,#2b1d4f 240px,#24122f 480px,#150a17 800px)}
/* holidays: on top of everything but never in the way - nothing can be pressed on them */
.fest{position:absolute;inset:0;pointer-events:none;z-index:0;overflow:hidden}.dp>.wrap{z-index:1}  /* behind the text and the cards */
/* Christmas: golden glints that light up and fade on the sky like stars - they don't fall, so they never fight the real
   weather (real snow comes from the weather) */
.fest-xmas.stars i{position:absolute;left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;background:#fff;
  box-shadow:0 0 3px 1px var(--c);opacity:0;animation:tw var(--t) ease-in-out infinite;animation-delay:var(--d)}
@keyframes tw{0%,100%{opacity:0}45%{opacity:.55}55%{opacity:.4}}
@keyframes glint{0%{opacity:.1}55%{opacity:1}100%{opacity:.25}}
.d-dybhav .fest-xmas::before{content:"";position:absolute;inset:0;animation-name:fbub;animation-duration:70s;animation-timing-function:linear;animation-iteration-count:infinite;opacity:.6;
  background-image:radial-gradient(circle,rgba(255,80,80,.85) 0 2.6px,rgba(255,80,80,.25) 3.4px,transparent 4.4px),radial-gradient(circle,rgba(255,211,77,.85) 0 2.2px,rgba(255,211,77,.25) 3px,transparent 4px),radial-gradient(circle,rgba(255,255,255,.6) 0 1.2px,transparent 1.8px);
  background-size:160px 190px,110px 140px,70px 80px}
@keyframes fbub{to{background-position:30px -760px,70px -560px,40px -320px}}
.d-dybhav .fest-xmas::before{top:0;height:auto;bottom:0;-webkit-mask-image:none;mask-image:none}.d-dybhav .fest-xmas::after{display:none}
/* through the day: faint by day, more at dusk, all at night - Christmas turns to a few golden glints by day */
.sun-day .fest-xmas.stars i{--c:#ffd166}.sun-day .fest-xmas.stars i:nth-child(3n),.sun-day .fest-xmas.stars i:nth-child(3n+1){display:none}
.sun-day .fest-xmas.stars{opacity:.6}.sun-low .fest{opacity:.75}
.d-dybhav.sun-day .fest,.d-dybhav.sun-low .fest{opacity:1}.d-dybhav.sun-day .fest-xmas::before{opacity:.6!important;animation:fbub 70s linear infinite;
  background-image:radial-gradient(circle,rgba(255,80,80,.85) 0 2.6px,rgba(255,80,80,.25) 3.4px,transparent 4.4px),radial-gradient(circle,rgba(255,211,77,.85) 0 2.2px,rgba(255,211,77,.25) 3px,transparent 4px),radial-gradient(circle,rgba(255,255,255,.6) 0 1.2px,transparent 1.8px)}
.sun-night .fest-easter{opacity:.5}
/* Sankt Hans: sparks from the bonfire rising and flickering */
.fest-midsummer::before{content:"";position:absolute;inset:0;animation:fbub 18s linear infinite,flick 1.1s ease-in-out infinite alternate;
  background-image:radial-gradient(circle,#fff 0 1.6px,rgba(255,170,60,.95) 2.6px,rgba(220,60,20,.5) 4px,transparent 5.5px),radial-gradient(circle,#fff6d0 0 1.2px,rgba(255,110,30,.9) 2.2px,transparent 4px);
  background-size:97px 131px,61px 89px;-webkit-mask-image:linear-gradient(transparent,#000 30%);mask-image:linear-gradient(transparent,#000 30%)}
@keyframes flick{from{opacity:.55}to{opacity:1}}
@keyframes fsnow{to{background-position:60px 600px,10px 388px,50px 244px,20px 330px}}
/* Halloween: orange glints and a bat that crosses now and then */
.fest-halloween::before{content:"";position:absolute;left:0;right:0;top:0;height:480px;animation:glint 3s ease-in-out infinite alternate;
  background-image:radial-gradient(circle,#ffe0b0 0 1px,rgba(255,130,20,.9) 1.8px,transparent 3.2px);background-size:101px 87px;
  -webkit-mask-image:linear-gradient(#000 40%,transparent);mask-image:linear-gradient(#000 40%,transparent)}
.fest-halloween,.fest-midsummer{z-index:2}  /* the bat flies in front - nothing can be pressed on it */
.fest-halloween .bat{position:absolute;top:90px;left:-80px;width:58px;animation:bat 26s linear infinite;filter:drop-shadow(0 0 6px rgba(255,140,40,.35))}
@keyframes bat{0%{transform:translate(0,0) scaleY(1)}4%{transform:translate(12vw,-18px) scaleY(.6)}8%{transform:translate(24vw,6px) scaleY(1)}12%{transform:translate(36vw,-14px) scaleY(.6)}
  16%{transform:translate(48vw,4px) scaleY(1)}20%{transform:translate(60vw,-12px) scaleY(.6)}24%{transform:translate(72vw,2px) scaleY(1)}28%{transform:translate(84vw,-10px) scaleY(.6)}32%,100%{transform:translate(115vw,0) scaleY(1)}}
/* fastelavn and birthdays: a little confetti drifting down */
.fest-party::before{content:"";position:absolute;inset:0;opacity:.75;animation:fsnow 26s linear infinite;
  background-image:radial-gradient(ellipse 5px 2.4px,#ff5c8a 60%,transparent 72%),radial-gradient(ellipse 4.4px 2.2px,#ffd34d 60%,transparent 72%),
    radial-gradient(ellipse 4.4px 2.2px,#5ac8fa 60%,transparent 72%),radial-gradient(ellipse 4px 2px,#4cd28a 60%,transparent 72%);
  background-size:131px 149px,97px 113px,113px 127px,83px 97px;background-position:10px 0,50px 30px,80px 60px,30px 90px}
.fest-easter::before{content:"";position:absolute;inset:0;opacity:.7;animation:fsnow 30s linear infinite;
  background-image:radial-gradient(ellipse 4px 2.4px,rgba(255,170,200,.9) 60%,transparent 70%),radial-gradient(ellipse 3px 2px,rgba(255,230,120,.9) 60%,transparent 70%),radial-gradient(ellipse 3px 2px,rgba(170,240,170,.8) 60%,transparent 70%);
  background-size:150px 170px,110px 120px,90px 100px}
.fest-newyear i{position:absolute;left:var(--x);top:var(--y);width:130px;height:130px;margin:-65px 0 0 -65px;border-radius:50%;opacity:0;
  background:radial-gradient(circle,transparent 30%,var(--c) 31% 33%,transparent 34%),repeating-conic-gradient(var(--c) 0 3deg,transparent 3deg 18deg);
  -webkit-mask-image:radial-gradient(circle,transparent 25%,#000 40%,transparent 70%);mask-image:radial-gradient(circle,transparent 25%,#000 40%,transparent 70%);
  animation:burst 4.2s ease-out infinite;animation-delay:var(--d)}
@keyframes burst{0%{transform:scale(.1);opacity:0}10%{opacity:1}70%{opacity:.6}100%{transform:scale(1.15);opacity:0}}
@media (prefers-reduced-motion:reduce){.fest::before,.fest::after,.fest i{animation:none!important}}
/* the wall screen */
.dp{position:relative}
.saver{position:relative;min-height:100vh;z-index:5;background:var(--bg,#05040b);display:grid;place-items:center;text-align:center;cursor:pointer;overflow:hidden}
.saver .sky{opacity:.85}.saver.dim{filter:brightness(.35)}
.sv{position:relative;padding:20px}.stime{font-size:min(22vw,190px);font-weight:200;letter-spacing:-.05em;line-height:.9}.stime small{font-size:.22em;margin-left:10px;opacity:.7}
.sdate{font-size:clamp(14px,2vw,22px);letter-spacing:.24em;text-transform:uppercase;opacity:.7;margin-top:14px}
.ssay{font-size:clamp(18px,2.6vw,30px);font-weight:300;max-width:900px;margin:34px auto 0;line-height:1.35}
.ssay b{background:var(--hl);-webkit-background-clip:text;background-clip:text;color:transparent}
.d-paper .saver{background:#fff;color:#000}
/* arranging: wiggle like a phone's home screen; the held one lifts and follows the finger */
.blk{position:relative}
.arranging .blk>*:not(.beye){animation:wig .26s ease-in-out infinite alternate;pointer-events:none}
.arranging .r{animation:wigs .26s ease-in-out infinite alternate}.arranging .r>*:not(.beye){pointer-events:none}
.arranging .blk:nth-child(2n)>*:not(.beye),.arranging .r:nth-child(2n){animation-delay:-.13s}
@keyframes wig{from{transform:rotate(-.35deg)}to{transform:rotate(.35deg)}}
@keyframes wigs{from{transform:rotate(-1.4deg)}to{transform:rotate(1.4deg)}}
.lift{position:relative;z-index:60;transition:none!important}.lift>*,.lift.r{animation:none!important}
.lift>*:not(.beye),.r.lift{box-shadow:0 22px 50px rgba(0,0,0,.5)}
.blk.gone>*:not(.beye),.r.gone{opacity:.35}
.beye{display:none!important}.arranging .beye{display:grid!important}
[data-hb],[data-blk]{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.arranging [data-hb],.arranging [data-blk]{touch-action:none}
.beye{position:absolute;top:2px;right:2px;z-index:6;width:30px;height:30px;border-radius:50%;place-items:center;background:#fff;color:#111;box-shadow:0 4px 12px rgba(0,0,0,.35);--mdc-icon-size:17px;pointer-events:auto}
.blk>.beye{top:4px;right:4px}
.arrdone{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:80;padding:12px 30px;border-radius:999px;background:var(--dp-accent,#7dffcf);color:#05040b;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.4)}

/* own cards: the design's colours via HA's theme variables, full width, as tall as they need - nothing cut off */
.uc{margin-top:12px;overflow:visible;color:var(--primary-text-color);--ha-card-header-color:var(--primary-text-color);--paper-item-icon-color:var(--state-icon-color)}
.uc>*{width:100%;min-height:0;max-height:none}
.ucbox{display:flex;flex-direction:column;gap:8px}
.ucbox select{appearance:none;width:100%;padding:12px 14px;border-radius:14px;background:var(--card);color:inherit;border:1px solid var(--line);font:inherit}
.ucbox select option{color:#000}
.ucrow,.ucpick{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--card);border:1px solid var(--line);color:inherit;text-align:left;width:100%}
.ucrow span,.ucpick span{flex:1;min-width:0}.ucrow b,.ucpick b{display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ucrow small,.ucpick small{display:block;font-size:11px;opacity:.6}
.ucrow button{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:transparent;border:1px solid var(--line);color:inherit;--mdc-icon-size:17px}
.ucadd{display:flex;gap:8px;justify-content:center;align-items:center;padding:12px;border-radius:14px;border:1px dashed var(--line);background:transparent;color:inherit;font-weight:600}
.uclist{display:flex;flex-direction:column;gap:6px;max-height:55vh;overflow:auto;margin-top:8px}
.ucgrp{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.55;margin:10px 2px 2px}  /* an app card sized to its content, never stretched to the screen */
.saved{position:relative;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;padding:14px 16px;border-radius:24px;margin-bottom:4px;
  background:linear-gradient(120deg,rgba(125,255,207,.18),rgba(107,77,255,.12));border:1px solid rgba(125,255,207,.3)}
.saved b{font-size:28px;font-weight:300;color:#7dffcf}.saved span{font-size:13px;opacity:.85}.saved em{margin-left:auto;font-style:normal;font-size:10.5px;opacity:.6;letter-spacing:.08em}
.vrow{display:flex;align-items:center;gap:12px;margin-top:12px}
.pipes{display:flex;align-items:center;gap:12px;margin-top:14px}
.pipe{flex:none;width:86px;padding:10px;border-radius:18px;text-align:center}.pipe b{display:block;font-size:24px;font-weight:300}.pipe small{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;opacity:.75}
.pipe.hot{background:linear-gradient(160deg,rgba(255,122,89,.45),rgba(255,122,89,.12));box-shadow:0 0 22px rgba(255,122,89,.25)}
.pipe.cold{background:linear-gradient(160deg,rgba(91,143,255,.45),rgba(91,143,255,.12))}
.cool{flex:1;text-align:center}.cbar{height:8px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden;margin-bottom:8px}.cbar i{display:block;height:100%;border-radius:4px}
.cool small{font-size:12px;opacity:.85}.cool b{font-size:16px}
.fanbtn{width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.08);display:grid;place-items:center;flex:none}
.fanbtn ha-icon{--mdc-icon-size:28px}.fanbtn.on{background:linear-gradient(135deg,#2bd6a2,#6b4dff);color:#05040b}
.fanbtn.on ha-icon{animation:spin 2.4s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.lv{flex:1;display:grid;grid-auto-flow:column;gap:6px}.lv button{height:44px;border-radius:14px;background:rgba(255,255,255,.07);text-align:center;font-weight:600}
.lv button.on{background:#7dffcf;color:#05040b}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.chips button{padding:7px 12px;border-radius:14px;background:rgba(255,255,255,.07);font-size:12px}
.chips button.on{background:rgba(125,255,207,.22);color:#7dffcf}
.vstats{display:flex;gap:22px;margin-top:14px}.vstats b{font-size:22px;font-weight:300;display:block}.vstats small{font-size:10.5px;opacity:.65;letter-spacing:.08em;text-transform:uppercase}
.mic{display:inline-grid;place-items:center;width:52px;height:52px;border-radius:50%;margin-top:10px;color:#05040b;
  background:radial-gradient(circle at 35% 30%,#b7fff0,#7dffcf 45%,#6b4dff);box-shadow:0 0 22px rgba(125,255,207,.55),0 0 50px rgba(107,77,255,.35)}
.mic ha-icon{--mdc-icon-size:24px}
.mic-s{color:#7dffcf;border-color:rgba(125,255,207,.45);box-shadow:0 0 14px rgba(125,255,207,.3)}
button.row{width:100%;text-align:left}
/* room */
.nav{display:flex;justify-content:space-between;align-items:center}
.circ{width:40px;height:40px;border-radius:50%;background:var(--card);border:1px solid var(--line);display:grid;place-items:center}.circ.ghost{visibility:hidden}
.hero{margin:14px 0 6px}.hero h1{font-size:46px;font-weight:250;letter-spacing:-.03em;line-height:1;margin:0}
.hero .sub{font-size:13px;opacity:.75;margin-top:8px;display:flex;gap:14px}
.stats{display:flex;gap:22px;margin-top:14px}.stats b{font-size:32px;font-weight:250;letter-spacing:-.03em;display:block}.stats small{font-size:10.5px;opacity:.65;letter-spacing:.1em;text-transform:uppercase}
.card{border-radius:26px;background:var(--card);border:1px solid var(--line);padding:16px;margin-top:12px;overflow:hidden}
.card h3{font-size:12px;letter-spacing:.16em;text-transform:uppercase;opacity:.7;font-weight:600;display:flex;justify-content:space-between;margin:0;position:relative}
.card h3 em{font-style:normal;letter-spacing:.08em;opacity:.8;text-transform:none;font-size:10.5px}
.light .glow{position:absolute;width:220px;height:220px;border-radius:50%;background:var(--c);filter:blur(50px);opacity:0;right:-70px;top:-70px;transition:opacity .6s}
.light.lit .glow{opacity:.5}
.slider{position:relative;height:58px;border-radius:20px;background:rgba(255,255,255,.08);margin-top:14px;overflow:hidden}
.slider i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 40%,transparent),var(--c));display:block}
.slider span{position:absolute;left:16px;top:50%;transform:translateY(-50%);font-size:19px;font-weight:600;pointer-events:none}
.slider b{position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:12px;opacity:.7;font-weight:500;pointer-events:none}
.slider input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;margin:0}
.moods{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:8px;margin-top:12px;position:relative}
.m{border-radius:18px;padding:10px 6px;text-align:center;font-size:11.5px;background:rgba(255,255,255,.06);border:1px solid var(--line)}
.m .d{width:28px;height:28px;border-radius:50%;margin:0 auto 6px;background:var(--mc);display:block}
.m.on{border-color:var(--mc);box-shadow:0 0 18px color-mix(in srgb,var(--mc) 45%,transparent)}
.lamps{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;position:relative}
.lamp{display:flex;align-items:center;gap:6px;font-size:12px;padding:7px 10px;border-radius:14px;background:rgba(255,255,255,.07)}
.lamp i{width:9px;height:9px;border-radius:50%;display:block;background:var(--c);box-shadow:0 0 8px var(--c)}.lamp.off i{background:rgba(255,255,255,.25);box-shadow:none}
.climate{display:flex;align-items:center;gap:14px;margin-top:12px}
.ring{width:108px;height:108px;border-radius:50%;background:conic-gradient(#ff7a59 calc(var(--p)*1%),rgba(255,255,255,.08) 0);display:grid;place-items:center;flex:none}
.ring>div{width:88px;height:88px;border-radius:50%;background:#0d0b18;display:grid;place-items:center;text-align:center}
.ring b{font-size:26px;font-weight:300;display:block}.ring small{font-size:10px;opacity:.6}
.cl-txt{font-size:12.5px;line-height:1.5;opacity:.85;flex:1}
.pm{display:flex;flex-direction:column;gap:8px}.pm button{width:42px;height:42px;border-radius:14px;background:rgba(255,255,255,.08);display:grid;place-items:center;font-size:20px;text-align:center}
.media{display:flex;gap:12px;align-items:center;margin-top:12px}
.cover{width:54px;height:54px;border-radius:14px;background:linear-gradient(135deg,#ff7a59,#7a2bd6) center/cover;flex:none}
.mt{min-width:0;flex:1}.mt .tt{font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mt small{display:block;font-size:11.5px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctl{display:flex;gap:6px}.ctl button{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.08);display:grid;place-items:center}
.ctl button.p{background:var(--fg);color:var(--bg)}
.blinds{display:flex;gap:8px;margin-top:12px}.blinds button{flex:1;text-align:center;padding:11px 0;border-radius:14px;background:rgba(255,255,255,.07);font-size:12.5px}
.blinds button.on{background:var(--fg);color:var(--bg)}
button:focus-visible{outline:2px solid #7dffcf;outline-offset:2px}
/* Opdag */
.disc .apps{display:grid;gap:12px}
.app{border-radius:var(--dp-r,26px);background:linear-gradient(160deg,color-mix(in srgb,var(--ac) 20%,transparent),var(--card) 60%);border:1px solid var(--line);padding:16px;position:relative;overflow:hidden}
.app::after{content:"";position:absolute;width:160px;height:160px;border-radius:50%;right:-60px;top:-70px;background:var(--ac);opacity:.18;filter:blur(40px);pointer-events:none}
.app a{color:inherit;text-decoration:none}.ahd{display:flex;gap:14px;align-items:center}
.aic{width:48px;height:48px;border-radius:16px;flex:none;display:grid;place-items:center;background:color-mix(in srgb,var(--ac) 22%,transparent);color:var(--ac);--mdc-icon-size:26px}
.ahd b{display:block;font-size:17px}.ahd small{display:block;font-size:12.5px;opacity:.75;line-height:1.4;margin-top:3px}
.abt{display:flex;gap:8px;margin-top:14px}.abt a{flex:1;display:flex;gap:6px;justify-content:center;align-items:center;padding:11px 0;border-radius:14px;background:var(--card);border:1px solid var(--line);font-size:13px;font-weight:600;--mdc-icon-size:18px}
.abt a.get{background:var(--ac);color:#111;border-color:transparent}
.mines{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mine{display:flex;align-items:center;gap:10px;padding:10px;border-radius:18px;background:var(--card);border:1px solid var(--line);color:inherit;text-decoration:none;font-size:13px}
.mine .aic{width:34px;height:34px;border-radius:11px;--mdc-icon-size:19px}.mine b{flex:1;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mine .ok{--mdc-icon-size:16px;color:#4cd28a}
.kofi{display:flex;align-items:center;gap:14px;margin-top:26px;padding:18px;border-radius:var(--dp-r,26px);text-decoration:none;color:#2a1608;
  background:linear-gradient(135deg,#ffe2b8,#ffb37a);box-shadow:0 10px 30px rgba(255,150,80,.25)}
.kofi .cup{font-size:34px;line-height:1}.kofi b{display:block;font-size:16px}.kofi small{display:block;font-size:12.5px;line-height:1.4;opacity:.8;margin-top:3px}.kofi ha-icon{margin-left:auto;flex:none;color:#e0455f}
.ver{text-align:center;font-size:11px;opacity:.4;margin:18px 0 6px;letter-spacing:.1em}
.dlink{display:flex;align-items:center;gap:10px;width:100%;margin-top:22px;padding:12px 16px;border-radius:999px;background:transparent;border:1px dashed var(--line);color:inherit;font-size:13px;opacity:.7;--mdc-icon-size:18px}
.dlink .cup{margin-left:auto}
.d-dybhav .app,.d-dybhav .kofi{border-radius:34px}.d-sol .app,.d-sol .kofi,.d-sol .mine{border-radius:6px}
.d-paper .app,.d-paper .mine,.d-paper .kofi{background:#fff;border:3px solid #000;box-shadow:none;color:#000}.d-paper .app::after{display:none}.d-paper .abt a.get{background:#000;color:#fff}.d-paper .dlink{border:2px dashed #000}
/* ================= Dybhav: bubbles in the deep ================= */
.d-dybhav{--bg:#010812;--fg:#e8f7ff;--card:rgba(40,120,180,.09);--line:rgba(90,200,255,.16);--hl:linear-gradient(90deg,#4ff2ff,#7d8bff);
  background:radial-gradient(130% 60% at 50% 0%,#0a3a63 0%,#03192e 45%,#010a14 85%)}
.d-dybhav .sky .a1{background:#0a6aa8}.d-dybhav .sky .a2{background:#00a3c4;opacity:.7}.d-dybhav .sky .a3{background:#3b2bd6;opacity:.5}
.d-dybhav .wrap::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(circle,rgba(127,247,255,.9) 0 1.5px,transparent 2px),radial-gradient(circle,rgba(127,247,255,.6) 0 1px,transparent 1.5px);
  background-size:170px 210px,110px 150px;background-position:20px 300px,70px 380px;opacity:.6;animation:rise 30s linear infinite}
@keyframes rise{to{background-position:20px -120px,70px -40px}}
.d-dybhav .rooms{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px}
.d-dybhav .r{border-radius:50%;aspect-ratio:1;align-items:center;justify-content:center;text-align:center;padding:10px;
  background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.26),rgba(255,255,255,.04) 38%,rgba(255,255,255,.02) 60%,rgba(120,220,255,.16) 100%);border:1px solid rgba(160,230,255,.32)}
.d-dybhav .r::after{content:"";position:absolute;width:18%;height:10%;border-radius:50%;background:rgba(255,255,255,.5);top:14%;left:22%;filter:blur(2px);transform:rotate(-30deg)}
.d-dybhav .r.on{box-shadow:inset 0 0 40px color-mix(in srgb,var(--c) 70%,transparent),0 0 36px color-mix(in srgb,var(--c) 45%,transparent);border-color:color-mix(in srgb,var(--c) 80%,#fff)}
.d-dybhav .r.on::before{display:none}
.d-dybhav .r .hd{flex-direction:column;align-items:center;gap:2px}.d-dybhav .r .t{font-size:20px}
.d-dybhav .r.sz-l{width:46%}.d-dybhav .r.sz-m{width:34%}.d-dybhav .r.sz-s{width:27%}
.d-dybhav .r.sz-s .s{display:none}
.d-dybhav .r .n{font-size:12px;line-height:1.15;word-break:normal;overflow-wrap:normal;max-width:100%}.d-dybhav .r.sz-s .n{font-size:11px}.d-dybhav .r.sz-l .n{font-size:15px}
.d-dybhav .r .s{font-size:10.5px;line-height:1.2}
.d-dybhav .card{border-radius:34px}.d-dybhav .slider{border-radius:29px}.d-dybhav .m{border-radius:50%;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center}
.d-dybhav .fl,.d-dybhav .pill,.d-dybhav .meal,.d-dybhav .tile,.d-dybhav .row{border-radius:999px}
/* ================= Horisont: a sky, the sun's arc, rooms as layers ================= */
.d-sol{--bg:#1b0c18;--fg:#fff4ea;--card:rgba(255,200,160,.08);--line:rgba(255,190,150,.18);--hl:linear-gradient(90deg,#ffd36b,#ff6f91);
  background:linear-gradient(180deg,#ff9a5a 0px,#ff6a7a 230px,#a8418f 420px,#3b1a4a 620px,#1b0c18 900px);font-family:"DejaVu Serif",Georgia,"Times New Roman",serif}
.d-sol .sky{display:none}
.d-sol .sunarc{position:absolute;left:0;right:0;top:0;width:100%;max-width:760px;margin:0 auto;pointer-events:none}
.d-sol .home .top{margin-top:calc(min(100cqw,760px) * .4872 - 94px);justify-content:center;text-align:center}  /* the clock stands on the horizon at any width */.d-sol .home .top>div:first-child{width:100%}
.d-sol .home .wx{display:none}  /* the weather goes under the horizon, beside the date - the sky is the sun's */
.d-sol .dwx{display:block;white-space:nowrap;margin-top:6px;letter-spacing:.12em;opacity:.85}.d-sol .dwx ha-icon{--mdc-icon-size:15px;vertical-align:-2px;margin-right:4px}
/* the microphone in the top left corner - the sun's arc never goes there, and it can't reach into the clock */
.d-sol .hmic{position:absolute;left:18px;top:20px;margin:0;width:46px;height:46px;z-index:2}
@container (min-width:900px){.d-sol .home .hl .hmic{left:0;top:0}.d-sol .home .top{margin-top:114px}}
.d-sol .time{font-weight:400}.d-sol .say{font-style:italic;text-align:center;margin:30px auto 18px}
.d-sol .rooms{display:flex;flex-direction:column;gap:0;margin:0 -18px}
.d-sol .r{aspect-ratio:auto;border-radius:0;border:0;border-top:1px solid var(--line);background:transparent;flex-direction:row;align-items:center;gap:14px;padding:16px 22px 16px 26px}
.d-sol .r::before{display:block;content:"";position:absolute;left:0;top:0;bottom:0;width:5px;height:auto;border-radius:0;filter:none;background:var(--rc);opacity:.35;inset:0 auto 0 0}
.d-sol .r.on{background:linear-gradient(90deg,color-mix(in srgb,var(--c) 50%,transparent),transparent 85%)}.d-sol .r.on::before{opacity:1;width:5px;height:auto;top:0;right:auto;filter:none}
.d-sol .r .hd{display:contents}.d-sol .r .hd ha-icon{order:0}.d-sol .r .t{order:3;margin-left:auto;font-size:22px}
.d-sol .r>div:last-child{order:1}.d-sol .r .n{font-size:22px;font-weight:400}.d-sol .r .s{font-family:Inter,"Segoe UI",sans-serif;font-size:12px}
.d-sol .card{border-radius:6px}.d-sol .fl,.d-sol .meal,.d-sol .pill,.d-sol .row,.d-sol .tile{border-radius:6px}
.d-sol .ptitle,.d-sol .hero h1{font-weight:400}
/* ================= E-papir: black on white, bold, framed ================= */
.d-paper{--bg:#fff;--fg:#000;--card:#fff;--line:#000;--hl:linear-gradient(#000,#000);background:#fff;color:#000;font-family:"Helvetica Neue",Arial,sans-serif}
.d-paper .sky,.d-paper .wrap::after{display:none}
.d-paper .time,.d-paper .ptitle,.d-paper .hero h1{font-weight:900;letter-spacing:-.05em}
.d-paper .say b{color:#fff;-webkit-text-fill-color:#fff;background:#000;padding:0 6px;border-radius:7px}
.d-paper .r,.d-paper .card,.d-paper .fl,.d-paper .meal,.d-paper .row,.d-paper .tile,.d-paper .dock,.d-paper .circ,.d-paper .pill{border:3px solid #000;border-radius:16px;background:#fff;box-shadow:none}
.d-paper .r.on,.d-paper .fl.on{background:#000;color:#fff}.d-paper .r.on::before{display:none}.d-paper .r .t{font-weight:900}
.d-paper .r .hd ha-icon{color:inherit}.d-paper .r:not(.on){background:#fff}
.d-paper .mic{background:#000;color:#fff;box-shadow:none}.d-paper .fl .cnt{background:#000;color:#fff}.d-paper .fl.on .cnt{background:#fff;color:#000}
.d-paper .slider{background:#fff;border:3px solid #000}.d-paper .slider i{background:#000}.d-paper .slider span{color:#fff;mix-blend-mode:difference}
.d-paper .pp .av{border-color:#000}.d-paper .pp.home .av{background:#000;color:#fff;box-shadow:none}.d-paper .pp.home small{color:#000;font-weight:700}
.d-paper .m,.d-paper .lamp,.d-paper .chips button,.d-paper .blinds button,.d-paper .pm button,.d-paper .ctl button,.d-paper .lv button{background:#fff;border:2px solid #000;color:#000}
.d-paper .m.on,.d-paper .chips button.on,.d-paper .lv button.on{background:#000;color:#fff;box-shadow:none}
.d-paper .ring{background:conic-gradient(#000 calc(var(--p)*1%),#ddd 0)}.d-paper .ring>div{background:#fff}
.d-paper .top{border-bottom:4px solid #000;padding-bottom:10px}
.d-paper{filter:grayscale(1) contrast(1.08)}  /* an e-paper screen shows black, white and grey - so does this design, app cards included */
.d-paper .pipe{background:#fff!important;border:3px solid #000;box-shadow:none!important}.d-paper .pipe.hot{background:#000!important;color:#fff}
.d-paper .cbar{background:#ddd}.d-paper .cbar i{background:#000!important}.d-paper .fanbtn{background:#fff;border:3px solid #000}.d-paper .fanbtn.on{background:#000;color:#fff}
.d-paper .bar i,.d-paper .plan i{background:#000!important}.d-paper .saved{background:#fff;border:3px solid #000}.d-paper .saved b{color:#000}
.d-paper .m .d{border:2px solid #000}.d-paper .lamp i{background:#000;box-shadow:none}.d-paper .lamp.off i{background:#fff;border:2px solid #000}
`;
DashPilotCard._all = new Set();
customElements.get("dash-pilot-card") || customElements.define("dash-pilot-card", DashPilotCard);


// ---------- the voice window: the house assistant, told which room you are in ----------
// Used by the card's mic and by any dashboard button: tap_action { action: fire-dom-event, dash_pilot: { voice: <area_id> } }.
// A device in the room goes along, so "turn off the light" means that room (HA finds the area from the device) and
// HA's own commands work without the AI service.
// each design dresses the voice window its own way
const VO_THEME = {
  nordlys: "--bg1:rgba(107,77,255,.38);--bg2:rgba(5,4,11,.94);--fg:#f4f1ff;--a:#2bd6a2;--b:#6b4dff;--c:#ff4fb8;--core:radial-gradient(circle at 35% 30%,#fff,#b7fff0 30%,#6b4dff 75%)",
  dybhav: "--bg1:rgba(0,163,196,.35);--bg2:rgba(1,8,18,.95);--fg:#e8f7ff;--a:#4ff2ff;--b:#0a3d7a;--c:#7d8bff;--core:radial-gradient(circle at 35% 30%,#fff,#9ff6ff 30%,#0a6aa8 75%)",
  sol: "--bg1:rgba(255,111,145,.38);--bg2:rgba(26,11,18,.95);--fg:#fff3ea;--a:#ffd36b;--b:#ff6f91;--c:#a8418f;--core:radial-gradient(circle at 35% 30%,#fff,#ffe1a8 30%,#ff6f91 75%)",
  paper: "--bg1:#fff;--bg2:#fff;--fg:#000;--a:#000;--b:#000;--c:#000;--core:#000",
};
const VO_STYLE = `
:host{all:initial}
*{box-sizing:border-box}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.vo{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:30px;text-align:center;
  font-family:Inter,"Segoe UI",Roboto,system-ui,sans-serif;color:var(--fg);background:radial-gradient(80% 60% at 50% 40%,var(--bg1),var(--bg2));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.wrapo{position:relative;width:230px;height:230px;display:grid;place-items:center}
.bars{position:absolute;inset:0;pointer-events:none}
.bars i{position:absolute;left:50%;top:50%;width:4px;height:22px;margin:-11px 0 0 -2px;border-radius:2px;background:linear-gradient(var(--a),var(--c));
  transform:rotate(calc(var(--i) * 15deg)) translateY(-100px) scaleY(calc(.7 + var(--lvl,0) * var(--k)));opacity:.85;transition:transform .08s linear}
.think .bars i,.reply .bars i{animation:wave 1.4s ease-in-out infinite;animation-delay:calc(var(--i) * -.06s)}
@keyframes wave{50%{transform:rotate(calc(var(--i) * 15deg)) translateY(-100px) scaleY(1.1)}}
.btns{display:flex;gap:12px}.btns button{padding:12px 22px;border-radius:22px;background:rgba(255,255,255,.12);font-size:15px;font-weight:600}
.btns button.go{background:linear-gradient(90deg,var(--a),var(--b));color:#05040b}
.vo.paper{font-family:"Helvetica Neue",Arial,sans-serif}
.vo.paper .x,.vo.paper .btns button{background:#fff;border:3px solid #000;border-radius:14px;color:#000}.vo.paper .btns button.go{background:#000;color:#fff}
.vo.paper .orb span{filter:none;background:repeating-conic-gradient(#000 0 10deg,#fff 10deg 20deg)}.vo.paper .orb::after{box-shadow:none}.vo.paper .bars i{background:#000;opacity:1}
.x{position:absolute;top:calc(18px + env(safe-area-inset-top,0px));right:18px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;font-size:22px}
.room{font-size:12px;letter-spacing:.24em;text-transform:uppercase;opacity:.7}
.orb{width:150px;height:150px;border-radius:50%;position:relative;display:grid;place-items:center}
.orb span{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,var(--a),var(--b),var(--c),var(--a));filter:blur(16px);animation:spin 4s linear infinite}
.orb::after{content:"";position:absolute;inset:16px;border-radius:50%;background:var(--core);box-shadow:0 0 60px color-mix(in srgb,var(--a) 60%,transparent);transform:scale(calc(.92 + var(--lvl,0) * .25));transition:transform .08s linear}
.think .orb span{animation-duration:1.2s}
.error .orb span{background:conic-gradient(#ff6b6b,#ff4fb8,#ff6b6b)}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{50%{transform:scale(.9)}}
@media (prefers-reduced-motion:reduce){.orb span,.orb::after{animation:none!important}}
.head{font-size:15px;opacity:.8}.heard{font-size:22px;font-weight:300;max-width:520px}.reply{font-size:19px;font-weight:500;max-width:520px;line-height:1.35}`;
class DashPilotVoice extends HTMLElement {
  static async open(hass, areaId, pipeline, design) {
    hass = hass || document.querySelector("home-assistant")?.hass;
    if (!hass) return;
    let el = document.querySelector("dash-pilot-voice");
    if (!el) { el = document.createElement("dash-pilot-voice"); document.body.appendChild(el); }
    el._design = design || window.__dashPilotDesign || "nordlys";
    el._args = [hass, areaId, pipeline];
    el.start(hass, areaId, pipeline);
  }
  async _pipeline(hass, room) {
    const p = await hass.callWS({ type: "assist_pipeline/pipeline/list" }).catch(() => null);
    if (!p?.pipelines?.length) return null;
    const rooms = Object.values(hass.areas || {}).map((a) => fold(a.name));
    const house = p.pipelines.find((x) => x.id === p.preferred_pipeline && !rooms.some((n) => fold(x.name).includes(n)))
      || p.pipelines.find((x) => !rooms.some((n) => fold(x.name).includes(n)));
    if (house) return house.id;
    const n = room ? fold(room.name) : "";
    return (n && p.pipelines.filter((x) => fold(x.name).includes(n)).sort((a, b) => a.name.length - b.name.length)[0]?.id) || p.preferred_pipeline;
  }
  _draw() {
    const v = this._v;
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); this.shadowRoot.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (a === "x") this.close(); else if (a === "stop") this._finish?.(); else if (a === "again") this.start(...this._args); }); }
    if (!v) { this.shadowRoot.innerHTML = ""; return; }
    const da = lang(this._hass) === "da";
    const head = { listen: da ? "Jeg lytter …" : "Listening …", think: da ? "Et øjeblik …" : "One moment …", reply: "", error: da ? "Det forstod jeg ikke" : "I didn't get that" }[v.state];
    const bars = Array.from({ length: 24 }, (_, i) => `<i style="--i:${i};--k:${(1.2 + Math.sin(i * 1.7) * .6).toFixed(2)}"></i>`).join("");
    this.shadowRoot.innerHTML = `<style>${VO_STYLE}</style><div class="vo ${v.state} ${esc(this._design)}" style="${VO_THEME[this._design] || VO_THEME.nordlys}"><button class="x" data-a="x" aria-label="Luk">×</button>
      ${v.room ? `<div class="room">${esc(v.room)}</div>` : ""}<div class="wrapo"><div class="bars">${bars}</div><button class="orb" data-a="stop" aria-label="Stop"><span></span></button></div>
      <div class="head">${esc(head)}</div>${v.heard ? `<div class="heard">“${esc(v.heard)}”</div>` : ""}${v.reply ? `<div class="reply">${esc(v.reply)}</div>` : ""}
      ${v.state === "error" ? `<div class="btns"><button class="go" data-a="again">${da ? "Prøv igen" : "Try again"}</button><button data-a="x">${da ? "Luk" : "Close"}</button></div>` : ""}</div>`;
  }
  close() { this._finish?.(); this._unsub?.(); this._v = null; this._draw(); }
  async start(hass, areaId, pipeline) {
    this.close();
    this._hass = hass;
    const conn = hass.connection;
    const home = buildHome(hass);
    const area = areaId && hass.areas?.[areaId];
    const room = home.rooms.find((r) => r.id === areaId) || (area ? { name: area.name, lights: [], media: [], climate: [], covers: [], temp: [], occ: [] } : null);
    if (!navigator.mediaDevices?.getUserMedia || !conn?.socket) return this._fallback(pipeline);
    pipeline = pipeline || await this._pipeline(hass, room);
    // a device in the room: HA reads the area from it
    let device = null;
    if (room) for (const id of [...room.lights, ...room.media, ...room.climate, ...room.covers, ...room.temp, ...room.occ]) { const d = hass.entities?.[id]?.device_id; if (d) { device = d; break; } }
    if (!device && areaId) device = Object.values(hass.devices || {}).find((d) => d.area_id === areaId)?.id || null;
    this._v = { state: "listen", heard: "", reply: "", room: room?.name || "" }; this._draw();
    let stream, ctx, proc, handler = null, ended = false; const queue = [];
    this._finish = () => { if (ended) return; ended = true; try { proc?.disconnect(); ctx?.close(); stream?.getTracks().forEach((t) => t.stop()); } catch (e) { /* closed */ }
      if (handler != null) conn.socket.send(new Uint8Array([handler])); };
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { this._v = null; this._draw(); return this._fallback(pipeline); }
    ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream); proc = ctx.createScriptProcessor(4096, 1, 1);
    const ratio = ctx.sampleRate / 16000;
    proc.onaudioprocess = (ev) => {
      if (ended) return;
      const inp = ev.inputBuffer.getChannelData(0), n = Math.floor(inp.length / ratio), pcm = new Int16Array(n);
      let sum = 0; for (let i = 0; i < inp.length; i += 4) sum += inp[i] * inp[i];
      this.shadowRoot?.querySelector(".vo")?.style.setProperty("--lvl", Math.min(1, Math.sqrt(sum / (inp.length / 4)) * 6).toFixed(2));
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, inp[Math.floor(i * ratio)])); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      const bytes = new Uint8Array(pcm.buffer), msg = new Uint8Array(bytes.length + 1); msg.set(bytes, 1);
      if (handler == null) queue.push(msg); else { msg[0] = handler; conn.socket.send(msg); }
    };
    src.connect(proc); proc.connect(ctx.destination);
    this._conv = this._conv || {};
    this._unsub = await conn.subscribeMessage((ev) => {
      const d = ev.data || {}; if (!this._v) return;
      if (ev.type === "run-start") { handler = d.runner_data?.stt_binary_handler_id; queue.forEach((m) => { m[0] = handler; conn.socket.send(m); }); queue.length = 0; }
      else if (ev.type === "stt-vad-end" || ev.type === "stt-end") {
        this._finish(); if (d.stt_output) this._v.heard = d.stt_output.text; this._v.state = "think";
        if (ev.type === "stt-end" && !(d.stt_output?.text || "").trim()) this._v.state = "error";
      }
      else if (ev.type === "intent-end") {
        const out = d.intent_output || {}; this._conv[areaId || "house"] = out.conversation_id;
        this._v.reply = out.response?.speech?.plain?.speech || "";
        this._v.state = out.response?.response_type === "error" ? "error" : "reply";
      }
      else if (ev.type === "tts-end" && d.tts_output?.url) { try { new Audio(d.tts_output.url).play(); } catch (e) { /* no sound */ } }
      else if (ev.type === "error") { this._finish(); this._v.state = "error"; this._v.reply = d.message || d.code || ""; }
      else if (ev.type === "run-end") { this._unsub?.(); setTimeout(() => { if (this._v && this._v.state === "reply") this.close(); }, 6000); }
      this._draw();
    }, { type: "assist_pipeline/run", start_stage: "stt", end_stage: "tts", input: { sample_rate: 16000 }, pipeline,
      conversation_id: this._conv[areaId || "house"] || null, ...(device ? { device_id: device } : {}) });
  }
  // no microphone (an http address, refused): HA's own Assist window
  _fallback(pipeline) {
    const card = document.createElement("div");
    document.body.appendChild(card);
    card.dispatchEvent(new CustomEvent("hass-action", { bubbles: true, composed: true, detail: { action: "tap", config: { tap_action: { action: "assist", pipeline_id: pipeline || "preferred", start_listening: true } } } }));
    card.remove();
  }
}
customElements.get("dash-pilot-voice") || customElements.define("dash-pilot-voice", DashPilotVoice);
// any dashboard button: tap_action: { action: fire-dom-event, dash_pilot: { voice: "<area_id>" } }
if (!window.__dashPilotVoice) {
  window.__dashPilotVoice = true;
  window.addEventListener("ll-custom", (ev) => { const c = ev.detail?.dash_pilot; if (c && "voice" in c) DashPilotVoice.open(null, c.voice || null, c.pipeline || null); });
}

// ---------- the dashboard strategy: views made from the areas ----------
class DashPilotStrategy {
  static async generate(config, hass) {
    const design = designKey(config.design);
    const { rooms, fans, vacuums, machines, meals } = buildHome(hass);
    const da = lang(hass) === "da";
    const card = (extra) => ({ type: "custom:dash-pilot-card", design, ...(config.layout ? { layout: config.layout } : {}), ...extra });
    applyLayout({ rooms }, config.layout);
    return {
      views: [
        { title: da ? "Hjem" : "Home", path: "home", type: "panel", icon: "mdi:home", cards: [card({ mode: "home" })] },
        { title: da ? "Energi" : "Energy", path: "energi", type: "panel", icon: "mdi:lightning-bolt", cards: [card({ mode: "energy" })] },
        ...(rooms.some((r) => r.lights.length) ? [{ title: da ? "Lys" : "Light", path: "lys", type: "panel", icon: "mdi:lightbulb-group", cards: [card({ mode: "lights" })] }] : []),
        ...(fans.length || rooms.some((r) => r.climate.length || r.temp.length) ? [{ title: da ? "Varme" : "Heating", path: "varme", type: "panel", icon: "mdi:radiator", cards: [card({ mode: "heat" })] }] : []),
        ...(machines.length || vacuums.length ? [{ title: da ? "Maskiner" : "Machines", path: "maskiner", type: "panel", icon: "mdi:washing-machine", cards: [card({ mode: "machines" })] }] : []),
        ...(meals.length ? [{ title: da ? "Mad" : "Food", path: "mad", type: "panel", icon: "mdi:silverware-fork-knife", cards: [card({ mode: "food" })] }] : []),
        { title: da ? "Opdag" : "Discover", path: "opdag", type: "panel", icon: "mdi:compass-outline", cards: [card({ mode: "discover" })] },
        ...rooms.map((r) => ({ title: r.name, path: r.id, type: "panel", subview: true, back_path: "home", cards: [card({ mode: "room", area: r.id })] })),
      ],
    };
  }
}
customElements.get("ll-strategy-dashboard-dash-pilot") || customElements.define("ll-strategy-dashboard-dash-pilot", DashPilotStrategy);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "dash-pilot-card")) window.customCards.push({ type: "dash-pilot-card", name: "Dash Pilot", description: "A dashboard that builds itself from your home", preview: true });
console.info(`%c DASH PILOT %c ${VERSION} `, "background:#6b4dff;color:#fff;border-radius:3px 0 0 3px", "background:#2bd6a2;color:#05040b;border-radius:0 3px 3px 0");
