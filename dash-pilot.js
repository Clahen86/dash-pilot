/* Dash Pilot – a Home Assistant dashboard that builds itself from your home.
 *
 * Two parts in one file:
 *  - the dashboard strategy "custom:dash-pilot": a home view and one view per room, made from HA's areas and floors
 *  - the card "custom:dash-pilot-card" (mode: home | room) that draws them in the chosen design
 * Rooms, lights, sensors and devices are found from the registries; our own apps (Glow Pilot, Varmepilot,
 * Energy Pilot, Appliance Watch) add more when they are there, and nothing shows when something is missing.
 */
const VERSION = "0.5.0";

// ---------- small helpers ----------
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = (s) => String(s || "").toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const fold = (s) => String(s || "").toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa");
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
    min: "min", lamps: (on, n) => `${on} af ${n} lamper`, more: "Mere", homeTxt: "Hjemme", away: "Ude", left: "tilbage", energy: "Energi", priceNow: "Strøm nu",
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
    min: "min", lamps: (on, n) => `${on} of ${n} lamps`, more: "More", homeTxt: "Home", away: "Away", left: "left", energy: "Energy", priceNow: "Power now",
  },
};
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
  for (const [k, icon, c, words] of KINDS) if (words.some((w) => n.includes(w))) return { k, icon, c };
  return { k: "other", icon: "mdi:home-outline", c: "#b59bff" };
};

// Only what changed is touched, so icons, animations and a slider being dragged stay as they are.
function morph(from, to) {
  if (from.nodeType === 1 && from.hasAttribute("data-keep") && to.nodeType === 1 && to.hasAttribute("data-keep")) return;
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
    rooms[a.area_id] = { id: a.area_id, name: a.name.charAt(0).toUpperCase() + a.name.slice(1), floor: a.floor_id || null, icon: a.icon, ...kindOf(a.name),
      lights: [], temp: [], hum: [], co2: [], occ: [], climate: [], media: [], covers: [], mood: null };
  }
  const moods = [];
  for (const [id, e] of Object.entries(h.entities || {})) {
    if (e.hidden || e.entity_category) continue;
    const st = h.states[id];
    if (!st) continue;
    const domain = id.split(".")[0];
    if (domain === "select" && e.platform === "glow_pilot") { moods.push(id); continue; }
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
    else if (domain === "cover") r.covers.push(id);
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
  // ground floor first, the basement last (levels when set, else the name), then where most is going on
  const rank = (f) => { const n = fold(f.name); if (/(stue|ground|erdgeschoss|begane|bottenv|main)/.test(n)) return 0; if (/(kaelder|kjeller|basement|keller|kelder|source)/.test(n)) return 2; return 1; };
  // the floor where most is going on first (lights on, then rooms), so the home opens where people are
  const busy = (f) => list.filter((r) => r.floor === f.floor_id).reduce((n, r) => n + 100 * r.lights.filter((l) => h.states[l]?.state === "on").length + 1, 0);
  const floors = Object.values(h.floors || {}).filter((f) => list.some((r) => r.floor === f.floor_id))
    .map((f) => ({ ...f, name: f.name.charAt(0).toUpperCase() + f.name.slice(1) }))
    .sort((a, b) => (a.level != null && b.level != null ? a.level - b.level : 0) || rank(a) - rank(b) || busy(b) - busy(a));
  return { rooms: list, floors };
}

// ---------- the card ----------
class DashPilotCard extends HTMLElement {
  connectedCallback() { DashPilotCard._all.add(this); }
  disconnectedCallback() { DashPilotCard._all.delete(this); }
  setConfig(c) {
    this._c = { mode: "home", design: "nordlys", ...c };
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
      this._ents = h.entities; this._areas = h.areas; this._home = buildHome(h);
    }
    const s = this._signature();
    if (s !== this._sig) { this._sig = s; this._render(); }
    else if (this._epEl) this._epEl.hass = h;
  }
  get t() { return T[lang(this._h)] || T.en; }
  _st(id) { return id ? this._h.states[id] : undefined; }
  _signature() {
    const ids = new Set(["sun.sun"]);
    for (const r of this._home.rooms) [...r.lights, ...r.temp, ...r.hum, ...r.co2, ...r.occ, ...r.climate, ...r.media, ...r.covers, r.mood].forEach((x) => x && ids.add(x));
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
    return { on: on.length, n: r.lights.length, t, hum, co2, occ, moodKey, mood, glow: glow || r.c };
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
    // only people in use: a person nobody knows where is (a tablet, a car's tracker) is left out
    return Object.values(this._h.states).filter((s) => s.entity_id.startsWith("person.") && !["unknown", "unavailable"].includes(s.state))
      .map((s) => ({ name: s.attributes.friendly_name || s.entity_id, home: s.state === "home", pic: s.attributes.entity_picture,
        where: s.state === "home" ? this.t.homeTxt : s.state === "not_home" ? this.t.away : ["unknown", "unavailable"].includes(s.state) ? "" : (this._h.states[`zone.${s.state}`]?.attributes?.friendly_name || s.state) }));
  }
  _weather() {
    const w = Object.values(this._h.states).find((s) => s.entity_id.startsWith("weather.") && s.state !== "unavailable");
    return w ? { t: num(w.attributes.temperature), cond: w.state, unit: w.attributes.temperature_unit || "°" } : null;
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
    const time = now.toLocaleTimeString(h.locale?.language || "da", { hour: "2-digit", minute: "2-digit" });
    const date = now.toLocaleDateString(h.locale?.language || "da", { weekday: "long", day: "numeric", month: "long" });
    const ws = Object.values(h.states).find((s) => s.entity_id.startsWith("weather.") && s.state !== "unavailable");
    const w = this._weather();
    return `<div class="sky"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
      <div class="top"><div>${title ? `<div class="ptitle">${esc(title)}</div>` : `<div class="time">${esc(time)}</div>`}<div class="date">${esc(date)}</div></div>
        <div class="wx">${w ? `<b>${w.t != null ? Math.round(w.t) + "°" : ""}</b>${esc(h.formatEntityState && ws ? h.formatEntityState(ws) : w.cond)}` : ""}
        ${!title && this._pipeFor(null) ? `<button class="mic" data-act="assist" data-id="${esc(this._pipeFor(null))}" aria-label="Assist"><ha-icon icon="mdi:microphone"></ha-icon></button>` : ""}</div></div>`;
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
    const { rooms, bar } = this._floorTabs();
    const tile = (r) => {
      const n = this._roomNow(r);
      const sub = n.on ? (n.mood ? `${this._moodName(n.moodKey)} · ${t.lightsOn(n.on)}` : t.lightsOn(n.on)) : (n.hum != null && !r.lights.length ? `${Math.round(n.hum)} %` : n.occ ? t.someone : t.off);
      return `<button class="r ${n.on ? "on" : ""}" style="--c:${n.glow}" data-act="room" data-id="${esc(r.id)}">
        <div class="hd"><ha-icon icon="${esc(r.icon)}"></ha-icon><span class="t">${n.t != null ? fmt(h, n.t) : ""}</span></div>
        <div><div class="n">${esc(r.name)}</div><div class="s">${esc(sub)}</div></div></button>`;
    };
    return `<div class="wrap home">${this._header()}
      <div class="say">${this._sentence()}</div>
      <div class="slot">${this._people().length ? this._peopleRow() : ""}</div>
      <div class="floors">${bar}</div>
      <div class="rooms">${rooms.length ? rooms.map(tile).join("") : `<div class="empty">${esc(t.nothing)}</div>`}</div>
    </div>`;
  }
  _peopleRow() {
    return `<div class="ppl">${this._people().map((p) => `<div class="pp ${p.home ? "home" : ""}"><span class="av" ${p.pic ? `style="background-image:url('${esc(p.pic)}')"` : ""}>${p.pic ? "" : esc(p.name.charAt(0))}</span><b>${esc(p.name.split(" ")[0])}</b><small>${esc(p.where)}</small></div>`).join("")}</div>`;
  }
  _lightBlock(r, title) {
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
      out.push(`<div class="card"><h3>${title ? `<button class="lnk" data-act="room" data-id="${esc(r.id)}">${esc(r.name)} ›</button>` : t.heat}${vp ? "<em>Varmepilot</em>" : ""}</h3><div class="climate">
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
  _heatHtml() {
    const t = this.t, h = this._h, all = this._home.rooms;
    const withC = all.filter((r) => r.climate.length);
    const temps = all.filter((r) => !r.climate.length && this._roomNow(r).t != null);
    return `<div class="wrap">${this._header(t.heat)}
      <div class="stack">${withC.map((r) => this._heatBlock(r, true)).join("")}</div>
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
      <div class="ep" data-keep></div>
      <div class="list">${ep ? "" : rows.join("")}</div>
      <div class="slot">${dock.length && !this._epCard() ? `<div class="dock">${dock.map(([v, l]) => `<div><b>${esc(v)}</b>${esc(l)}</div>`).join("")}</div>` : ""}</div></div>`;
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
  _mountEp() {
    const slot = this.shadowRoot.querySelector(".ep[data-keep]");
    if (!slot) return;
    if (!this._epEl) { this._epEl = document.createElement("energipilot-card"); try { this._epEl.setConfig({ type: "custom:energipilot-card", view: "overview", design: this._c.ep_design || "future" }); } catch (e) { /* older card */ } }
    if (this._epEl.parentElement !== slot) slot.appendChild(this._epEl);
    this._epEl.hass = this._h;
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
    let html = `<div class="wrap room" style="--c:${n.glow}">
      <div class="sky"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
      <div class="nav"><button class="circ" data-act="back"><ha-icon icon="mdi:chevron-left"></ha-icon></button><span></span>${this._pipeFor(r) ? `<button class="circ mic-s" data-act="assist" data-id="${esc(this._pipeFor(r))}" data-room="${esc(r.id)}" aria-label="Assist"><ha-icon icon="mdi:microphone"></ha-icon></button>` : `<span class="circ ghost"></span>`}</div>
      <div class="hero"><h1>${esc(r.name)}</h1><div class="sub">${r.occ.length ? `<span>${n.occ ? "● " + t.someone : t.nobody}</span>` : ""}${r.lights.length ? `<span>${esc(t.lamps(n.on, n.n))}</span>` : ""}</div>
      <div class="stats">${n.t != null ? `<div><b>${fmt(h, n.t)}°</b><small>${t.temp}</small></div>` : ""}${n.hum != null ? `<div><b>${Math.round(n.hum)} %</b><small>${t.hum}</small></div>` : ""}${n.co2 != null ? `<div><b>${Math.round(n.co2)}</b><small>ppm CO₂</small></div>` : ""}</div></div>`;
    if (r.lights.length) html += this._lightBlock(r, false);
    html += this._heatBlock(r, false);
    for (const m of r.media) {
      const s = this._st(m); if (!s || s.state === "unavailable") continue;
      const a = s.attributes, playing = s.state === "playing";
      if (!["playing", "paused", "on", "idle"].includes(s.state)) continue;
      html += `<div class="card"><h3>${t.media}</h3><div class="media">
        <div class="cover" ${a.entity_picture ? `style="background-image:url('${esc(a.entity_picture)}')"` : ""}></div>
        <div class="mt"><div class="tt">${esc(a.media_title || a.friendly_name)}</div><small>${esc(a.media_artist || a.app_name || a.source || a.friendly_name)}</small></div>
        <div class="ctl"><button data-act="media" data-id="${esc(m)}" data-s="media_previous_track"><ha-icon icon="mdi:skip-previous"></ha-icon></button><button class="p" data-act="media" data-id="${esc(m)}" data-s="media_play_pause"><ha-icon icon="${playing ? "mdi:pause" : "mdi:play"}"></ha-icon></button><button data-act="media" data-id="${esc(m)}" data-s="media_next_track"><ha-icon icon="mdi:skip-next"></ha-icon></button></div></div></div>`;
    }
    if (r.covers.length) {
      const c = r.covers[0], s = this._st(c), pos = num(s?.attributes?.current_position);
      html += `<div class="card"><h3>${t.covers}${pos != null ? `<em>${pos} %</em>` : ""}</h3><div class="blinds">
        <button class="${s?.state === "open" && pos === 100 ? "on" : ""}" data-act="cover" data-id="${esc(r.covers.join(","))}" data-s="open_cover">${t.up}</button>
        <button data-act="cover" data-id="${esc(r.covers.join(","))}" data-s="stop_cover">${t.stop}</button>
        <button class="${s?.state === "closed" ? "on" : ""}" data-act="cover" data-id="${esc(r.covers.join(","))}" data-s="close_cover">${t.down}</button></div></div>`;
    }
    return html + `</div>`;
  }
  _short(name, room) {
    const n = String(name), i = n.toLowerCase().indexOf(String(room).toLowerCase());
    const s = i === 0 ? n.slice(room.length).trim() : n;
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : n;
  }

  _render() {
    if (!this._h || !this._home) return;
    this._loadPipelines();
    const body = { room: () => this._roomHtml(), lights: () => this._lightsHtml(), heat: () => this._heatHtml(), energy: () => this._energyHtml() }[this._c.mode]?.() ?? this._homeHtml();
    const tpl = document.createElement("template");
    tpl.innerHTML = `<style>${STYLE}</style><div class="dp d-${esc(this._c.design)}">${body}</div>`;
    // Our own box is morphed, never "the last element": card-mod and themes add elements to the shadow root (#dobbelt)
    const holder = document.createElement("div"); holder.appendChild(tpl.content);
    const box = holder.querySelector(".dp"), style = holder.querySelector("style");
    if (!this._box || !this._box.isConnected) { this.shadowRoot.prepend(style, box); this._box = box; }
    else morph(this._box, box);
    this._mountEp();
  }

  _wire() {
    this.shadowRoot.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-act]"); if (!el) return;
      const a = el.dataset.act, id = el.dataset.id;
      if (a === "room") this._go(`${this._base()}/${id}`);
      else if (a === "back") this._go(`${this._base()}/home`);
      else if (a === "assist") DashPilotVoice.open(this._h, el.dataset.room || null, id);
      else if (a === "floor") { this._floor = id; this._sig = null; this._render(); }
      else if (a === "toggle") this._call("light", "toggle", { entity_id: id });
      else if (a === "alloff") this._call("light", "turn_off", { entity_id: this._home.rooms.flatMap((r) => r.lights).filter((l) => this._st(l)?.state === "on") });
      else if (a === "mood") this._call("select", "select_option", { entity_id: id, option: el.dataset.opt });
      else if (a === "temp") { const s = this._st(id); const v = (num(s?.attributes?.temperature) ?? 20) + parseFloat(el.dataset.d); this._call("climate", "set_temperature", { entity_id: id, temperature: v }); }
      else if (a === "media") this._call("media_player", el.dataset.s, { entity_id: id });
      else if (a === "cover") this._call("cover", el.dataset.s, { entity_id: id.split(",") });
    });
    this.shadowRoot.addEventListener("change", (ev) => {
      const el = ev.target; if (el.dataset?.act !== "bri") return;
      const r = this._home.rooms.find((x) => x.id === el.dataset.area); if (!r) return;
      const v = parseInt(el.value, 10);
      if (v <= 0) this._call("light", "turn_off", { entity_id: r.lights });
      else this._call("light", "turn_on", { entity_id: r.lights, brightness_pct: v });
    });
    this.shadowRoot.addEventListener("input", (ev) => {
      const el = ev.target; if (el.dataset?.act !== "bri") return;
      const box = el.parentElement; box.querySelector("i").style.width = el.value + "%"; box.querySelector("span").textContent = el.value + " %";
    });
    // the clock moves even when nothing else changes
    this._tick = setInterval(() => { if (this.isConnected) { this._sig = null; this._render(); } }, 30000);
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
.top,.say,.rooms,.sec,.list,.dock,.floors,.nav,.hero,.card,.empty{position:relative}
.top{display:flex;justify-content:space-between;gap:12px;margin-bottom:16px}
.time{font-size:84px;font-weight:200;letter-spacing:-.05em;line-height:.9}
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
`;
DashPilotCard._all = new Set();
customElements.get("dash-pilot-card") || customElements.define("dash-pilot-card", DashPilotCard);


// ---------- the voice window: the house assistant, told which room you are in ----------
// Used by the card's mic and by any dashboard button: tap_action { action: fire-dom-event, dash_pilot: { voice: <area_id> } }.
// A device in the room goes along, so "turn off the light" means that room (HA finds the area from the device) and
// HA's own commands work without the AI service.
const VO_STYLE = `
:host{all:initial}
*{box-sizing:border-box}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.vo{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:30px;text-align:center;
  font-family:Inter,"Segoe UI",Roboto,system-ui,sans-serif;color:#f4f1ff;background:radial-gradient(80% 60% at 50% 40%,rgba(107,77,255,.35),rgba(5,4,11,.94));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.x{position:absolute;top:calc(18px + env(safe-area-inset-top,0px));right:18px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;font-size:22px}
.room{font-size:12px;letter-spacing:.24em;text-transform:uppercase;opacity:.7}
.orb{width:150px;height:150px;border-radius:50%;position:relative;display:grid;place-items:center}
.orb span{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,#2bd6a2,#6b4dff,#ff4fb8,#2bd6a2);filter:blur(16px);animation:spin 4s linear infinite}
.orb::after{content:"";position:absolute;inset:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffffff,#b7fff0 30%,#6b4dff 75%);box-shadow:0 0 60px rgba(125,255,207,.6)}
.listen .orb::after{animation:pulse 1.1s ease-in-out infinite}.think .orb span{animation-duration:1.2s}
.error .orb span{background:conic-gradient(#ff6b6b,#ff4fb8,#ff6b6b)}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{50%{transform:scale(.9)}}
@media (prefers-reduced-motion:reduce){.orb span,.orb::after{animation:none!important}}
.head{font-size:15px;opacity:.8}.heard{font-size:22px;font-weight:300;max-width:520px}.reply{font-size:19px;font-weight:500;max-width:520px;line-height:1.35}`;
class DashPilotVoice extends HTMLElement {
  static async open(hass, areaId, pipeline) {
    hass = hass || document.querySelector("home-assistant")?.hass;
    if (!hass) return;
    let el = document.querySelector("dash-pilot-voice");
    if (!el) { el = document.createElement("dash-pilot-voice"); document.body.appendChild(el); }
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
      const a = e.target.closest("[data-a]")?.dataset.a; if (a === "x") this.close(); else if (a === "stop") this._finish?.(); }); }
    if (!v) { this.shadowRoot.innerHTML = ""; return; }
    const da = lang(this._hass) === "da";
    const head = { listen: da ? "Jeg lytter …" : "Listening …", think: da ? "Et øjeblik …" : "One moment …", reply: "", error: da ? "Det gik ikke" : "That didn't work" }[v.state];
    this.shadowRoot.innerHTML = `<style>${VO_STYLE}</style><div class="vo ${v.state}"><button class="x" data-a="x" aria-label="Luk">×</button>
      ${v.room ? `<div class="room">${esc(v.room)}</div>` : ""}<button class="orb" data-a="stop" aria-label="Stop"><span></span></button>
      <div class="head">${esc(head)}</div>${v.heard ? `<div class="heard">“${esc(v.heard)}”</div>` : ""}${v.reply ? `<div class="reply">${esc(v.reply)}</div>` : ""}</div>`;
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
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, inp[Math.floor(i * ratio)])); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      const bytes = new Uint8Array(pcm.buffer), msg = new Uint8Array(bytes.length + 1); msg.set(bytes, 1);
      if (handler == null) queue.push(msg); else { msg[0] = handler; conn.socket.send(msg); }
    };
    src.connect(proc); proc.connect(ctx.destination);
    this._conv = this._conv || {};
    this._unsub = await conn.subscribeMessage((ev) => {
      const d = ev.data || {}; if (!this._v) return;
      if (ev.type === "run-start") { handler = d.runner_data?.stt_binary_handler_id; queue.forEach((m) => { m[0] = handler; conn.socket.send(m); }); queue.length = 0; }
      else if (ev.type === "stt-vad-end" || ev.type === "stt-end") { this._finish(); if (d.stt_output) this._v.heard = d.stt_output.text; this._v.state = "think"; }
      else if (ev.type === "intent-end") { const out = d.intent_output || {}; this._conv[areaId || "house"] = out.conversation_id; this._v.reply = out.response?.speech?.plain?.speech || ""; this._v.state = "reply"; }
      else if (ev.type === "tts-end" && d.tts_output?.url) { try { new Audio(d.tts_output.url).play(); } catch (e) { /* no sound */ } }
      else if (ev.type === "error") { this._finish(); this._v.state = "error"; this._v.reply = d.message || d.code || ""; }
      else if (ev.type === "run-end") { this._unsub?.(); setTimeout(() => { if (this._v && this._v.state !== "listen") this.close(); }, 6000); }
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
    const design = config.design || "nordlys";
    const { rooms } = buildHome(hass);
    const da = lang(hass) === "da";
    const card = (extra) => ({ type: "custom:dash-pilot-card", design, ...extra });
    return {
      views: [
        { title: da ? "Hjem" : "Home", path: "home", type: "panel", icon: "mdi:home", cards: [card({ mode: "home" })] },
        { title: da ? "Energi" : "Energy", path: "energi", type: "panel", icon: "mdi:lightning-bolt", cards: [card({ mode: "energy" })] },
        ...(rooms.some((r) => r.lights.length) ? [{ title: da ? "Lys" : "Light", path: "lys", type: "panel", icon: "mdi:lightbulb-group", cards: [card({ mode: "lights" })] }] : []),
        ...(rooms.some((r) => r.climate.length || r.temp.length) ? [{ title: da ? "Varme" : "Heating", path: "varme", type: "panel", icon: "mdi:radiator", cards: [card({ mode: "heat" })] }] : []),
        ...rooms.map((r) => ({ title: r.name, path: r.id, type: "panel", subview: true, back_path: "home", cards: [card({ mode: "room", area: r.id })] })),
      ],
    };
  }
}
customElements.get("ll-strategy-dashboard-dash-pilot") || customElements.define("ll-strategy-dashboard-dash-pilot", DashPilotStrategy);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "dash-pilot-card")) window.customCards.push({ type: "dash-pilot-card", name: "Dash Pilot", description: "A dashboard that builds itself from your home", preview: true });
console.info(`%c DASH PILOT %c ${VERSION} `, "background:#6b4dff;color:#fff;border-radius:3px 0 0 3px", "background:#2bd6a2;color:#05040b;border-radius:0 3px 3px 0");
