/* ============================================================
   Consider It Picked — app logic
   Views: home | food | workout | feed | surprise | cook |
          workout-home | workout-nearby | workout-surprise | saved
   All personalization lives in localStorage. No accounts.
   Real food and workout photos load at runtime from
   Wikipedia/Wikimedia Commons, with lightweight placeholders.
   ============================================================ */

/* ---------------- Storage helpers ---------------- */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem("cip." + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, val) {
    const raw = JSON.stringify(val);
    try { localStorage.setItem("cip." + key, raw); return; } catch {}
    // Probably over quota. Photo cache is disposable; user data is not.
    if (key.startsWith("img5.")) pruneImageCache(false);
    else pruneImageCache(true);
    try { localStorage.setItem("cip." + key, raw); } catch {}
  },
};

/* Local calendar date. Using toISOString() here would make "Not Today"
   reset at UTC midnight instead of midnight where the user lives. */
function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
const todayKey = () => localDateKey();

/* Photo lookups are cached per item under "img5.". Expired entries used to
   linger forever, and a full quota made store.set fail silently, so drop
   what has expired at boot and again whenever a write fails. */
function pruneImageCache(all = false) {
  try {
    if (typeof localStorage.key !== "function") return;
    const stale = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("cip.img5.")) continue;
      let entry = null;
      try { entry = JSON.parse(localStorage.getItem(key)); } catch {}
      if (all || !entry || !(Date.now() - entry.ts < IMG_TTL)) stale.push(key);
    }
    stale.forEach(key => localStorage.removeItem(key));
  } catch {}
}

/* history: [{ id, cuisine, ts }] — records "I'm eating this!" choices */
function getHistory() { return store.get("history", []); }
function recordChoice(dish) {
  const h = getHistory();
  h.push({ id: dish.id, cuisine: dish.cuisine, ts: Date.now() });
  store.set("history", h.slice(-200)); // keep last 200
}

/* favorites: explicit preference signal, kept entirely on-device */
function getFavorites() { return store.get("favorites", []); }
function isFavorite(id) { return getFavorites().includes(id); }
function toggleFavorite(id) {
  const favorites = getFavorites();
  const next = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id];
  store.set("favorites", next);
  return next.includes(id);
}

function getExerciseFavorites() { return store.get("exerciseFavorites", []); }
function isExerciseFavorite(id) { return getExerciseFavorites().includes(id); }
function toggleExerciseFavorite(id) {
  const favorites = getExerciseFavorites();
  const next = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
  store.set("exerciseFavorites", next);
  return next.includes(id);
}

/* hidden cuisines: reset daily ("Not Today") */
function getHidden() {
  const h = store.get("hidden", { date: todayKey(), cuisines: [] });
  if (h.date !== todayKey()) return { date: todayKey(), cuisines: [] };
  return h;
}
function hideCuisine(cuisine) {
  const h = getHidden();
  if (!h.cuisines.includes(cuisine)) h.cuisines.push(cuisine);
  store.set("hidden", h);
}
function unhideCuisine(cuisine) {
  const h = getHidden();
  h.cuisines = h.cuisines.filter(c => c !== cuisine);
  store.set("hidden", h);
}

/* pantry: last used ingredient list */
function getPantry() { return store.get("pantry", []); }

/* exercise history and one-day dismissals */
function getExerciseHistory() { return store.get("exerciseHistory", []); }
function recordExercise(move) {
  const history = getExerciseHistory();
  history.push({
    id: move.id, kind: move.kind, focus: move.focus, duration: move.duration,
    aerobic: move.aerobic, strength: move.strength, ts: Date.now()
  });
  store.set("exerciseHistory", history.slice(-200));
}
function getHiddenExercises() {
  const hidden = store.get("hiddenExercises", { date: todayKey(), ids: [] });
  return hidden.date === todayKey() ? hidden : { date: todayKey(), ids: [] };
}
function hideExercise(id) {
  const hidden = getHiddenExercises();
  if (!hidden.ids.includes(id)) hidden.ids.push(id);
  store.set("hiddenExercises", hidden);
}

/* ---------------- Item photos ----------------
   Strategy (all client-side, all free):
   1. Preferred photo: Wikipedia's PageImages API usually returns the
      lead/infobox image selected by article editors. Redirects are
      followed, so title quirks (e.g. "Mapo tofu") still resolve.
   2. Extras for variety: the article's media-list, strictly
      filtered — a photo is only kept if its filename names the
      dish AND doesn't look like people/preparation/scenery/
      ingredients/illustrations. If still < 2, a Wikimedia Commons
      search under the same strict rules.
   3. Cards prefer the lead photo and occasionally use an extra;
      if everything fails, the food emoji or workout figure
      placeholder stays — never looks broken.
   Results are cached in localStorage for 7 days.              */

const IMG_TTL = 7 * 86400000;
const IMG_MAX = 4;
const imgMem = {}; // in-flight/session cache: id -> Promise<Photo[]>

/* Keep API traffic polite and predictable. Rendering a twelve-card grid
   used to start up to twenty-four requests at once. The Action API is now
   serialized and the REST media endpoint is capped at three requests. */
function requestQueue(limit) {
  let active = 0;
  const waiting = [];
  const runNext = () => {
    if (active >= limit || !waiting.length) return;
    const { task, resolve, reject } = waiting.shift();
    active++;
    task().then(resolve, reject).finally(() => { active--; runNext(); });
  };
  return task => new Promise((resolve, reject) => {
    waiting.push({ task, resolve, reject });
    runNext();
  });
}

const queueAction = requestQueue(1);
const queueRest = requestQueue(3);
const API_HEADERS = {
  Accept: "application/json",
  "Api-User-Agent": "ConsiderItPicked/1.0 (client-side decision helper)"
};
const apiFetch = (url, kind = "action") =>
  (kind === "rest" ? queueRest : queueAction)(() => fetch(url, { headers: API_HEADERS }));

/* Hard rejects: never usable as a dish photo. PNG/SVG/GIF are
   almost always illustrations, scans, or diagrams — real food
   photos on Commons are JPEGs.                                  */
/* NB: patterns for short words are anchored to word edges so they
   can't fire inside dish names ("map" would match "Mapo tofu"!). */
const IMG_REJECT = /\.(svg|gif|tiff?|png)$|logo|icon|(^|_)maps?(_|\.)|flag|(^|_)seal(_|\.)|coat_of|symbol|banner|diagram|chart|montage|collage/;
/* Wrong medium or wrong era, whatever the subject: prints, drawings,
   scans, and archival photography. Exercise photos deliberately skip the
   off-subject heuristics below (a person mid-squat is the point), so these
   are checked separately — otherwise the lead photo on "Boxing", a 1945
   press picture, would become a card image. */
const IMG_ARCHIVAL = /drawing|painting|illustration|sketch|engraving|woodblock|ukiyo|advert|newspaper|magazine|book_|manuscript|scan_|monochrome|black_and_white/;
/* A standalone 1700-1999 year ("..._July_1945_...") marks archival material.
   It must not be touched by neighbouring digits, and camera-style serials
   ("IMG_1834", "DSC01712") are stripped first: they are sequence numbers,
   not dates, and used to get perfectly good modern photos rejected. */
const IMG_CAMERA_SERIAL = /(^|_)(img|dsc[nf]?|dcim|cimg|pxl|mvimg|p)_?\d+/g;
const IMG_YEAR = /(^|[^0-9x])(17|18|19)\d{2}(?![0-9]|x[0-9]|px)/;
function isArchival(t) {
  return IMG_ARCHIVAL.test(t) || IMG_YEAR.test(t.replace(IMG_CAMERA_SERIAL, "$1"));
}
/* Off-subject for a dish: people, preparation, places/scenery, raw
   ingredients, packaging. Any match disqualifies the photo.        */
const IMG_BAD = /((^|_)man(_|\.)|woman|people|person|child|portrait|chef|vendor|seller|waiter|(^|_)cook(s|ing)?(_|\.)|cooking|kitchen|prepar|making|process|(^|_)step(s)?(_|\.)|recipe_|restaurant|cafe|(^|_)shop|store|market|stall|(^|_)stand(_|\.)|(^|_)cart(_|\.)|truck|street_|festival|parade|ceremony|statue|monument|museum|building|house_|interior|exterior|(^|_)city|(^|_)town|village|temple|church|bridge|river|(^|_)lake|mountain|beach|landscape|panorama|aerial|skyline|(^|_)field|farm|plantation|harvest|(^|_)crop|plant_|(^|_)tree(s)?(_|\.)|(^|_)seed|(^|_)leaf|leaves|(^|_)raw(_|\.)|ingredient|packag|bottle|(^|_)box(_|\.)|label|menu|sign_|poster)/;
/* Signals of a plated, appetizing shot (used for ranking only) */
const IMG_GOOD = /(dish|plate|plated|bowl|serving|served|meal|closeup|close-up|close_up|homemade|style)/;

/* Fold accents so "Bánh mì" tokens match "Bánh_mì_...jpg" AND
   "Banh_mi_...jpg" filenames (Vietnamese, French, etc.). */
function fold(s) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
}

const INGREDIENT_ALIASES = {
  eggs: "egg", tomatoes: "tomato", potatoes: "potato", onions: "onion",
  carrots: "carrot", mushrooms: "mushroom", noodles: "noodles",
  peppers: "bell pepper", "bell peppers": "bell pepper", chillies: "chili",
  chilies: "chili", prawns: "shrimp", scallions: "onion", "green onion": "onion",
  "green onions": "onion",
  // Recipes only need "a squeeze of citrus", so lemon and lime share one slot
  // rather than one silently standing in for the other.
  lemon: "citrus", lemons: "citrus", lime: "citrus", limes: "citrus",
  "chicken breast": "chicken", "ground beef": "beef",
  scallion: "onion", prawn: "shrimp", chilli: "chili", cilantro: "herbs", coriander: "herbs"
};
const ALIAS_KEYS = Object.keys(INGREDIENT_ALIASES).sort((a, b) => b.length - a.length);

/* Try each plausible singular and keep the first that is real vocabulary:
   "sauces" -> "sauce" (strip s), "tomatoes" -> "tomato" (strip es),
   "berries" -> "berry" (ies -> y). Stripping "es" unconditionally mangled
   words whose singular simply ends in "e". */
function singularCandidates(value) {
  const out = [];
  if (value.endsWith("ies")) out.push(value.slice(0, -3) + "y");
  if (value.endsWith("es")) out.push(value.slice(0, -2));
  if (value.endsWith("s")) out.push(value.slice(0, -1));
  return out;
}

function canonicalIngredient(raw) {
  const value = fold(raw.trim()).replace(/\s+/g, " ");
  if (!value) return "";
  if (INGREDIENT_ALIASES[value]) return INGREDIENT_ALIASES[value];
  if (INGREDIENTS.includes(value)) return value;
  const singular = singularCandidates(value).find(candidate => INGREDIENTS.includes(candidate));
  if (singular) return singular;
  // Multiword input ("lemon juice", "fresh lime wedge") resolves through an
  // alias or ingredient it contains as whole words.
  const padded = ` ${value} `;
  const aliasHit = ALIAS_KEYS.find(key => padded.includes(` ${key} `));
  if (aliasHit) return INGREDIENT_ALIASES[aliasHit];
  const contained = [...INGREDIENTS]
    .sort((a, b) => b.length - a.length)
    .find(i => new RegExp(`(^|\\s)${i.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(s|es)?($|\\s)`).test(value));
  return contained || value;
}

function dishTokens(dish) {
  return new Set(
    fold(dish.name + " " + dish.wiki).split(/[^a-z]+/).filter(w => w.length > 2)
  );
}

/* Verdict for one candidate photo.
   Returns -1 (rejected) or a rank score >= 0 (accepted).
   Strict: the filename must NAME the dish itself (e.g.
   "Pad_thai_close_up.jpg" for Pad Thai). Photos that are merely
   *related* — the ingredient, the person making it, the place
   it's from, a vintage illustration — are dropped.

   `lead` marks the editor-chosen PageImages photo. It skips the
   off-subject heuristics (an editor picking a plate photographed in
   a restaurant is fine) but still has to be a real photo that names
   the subject — see parsePageImages for why that matters.          */
function imageVerdict(title, item, { lead = false } = {}) {
  // Media-list and Commons titles arrive as "File:Name.jpg"; the prefix would
  // otherwise hide the start of the name from the anchored patterns below.
  const t = fold(title).replace(/^file:/, "").replace(/[\s_-]+/g, "_");
  if (IMG_REJECT.test(t) || isArchival(t)) return -1;
  // Food photos should show the dish itself. Exercise photos are allowed
  // (and expected) to include people performing the activity.
  if (!item.imageQuery && !lead && IMG_BAD.test(t)) return -1;
  let matches = 0;
  for (const tok of dishTokens(item)) if (t.includes(tok)) matches++;
  if (matches === 0) return -1;
  let s = matches * 2;
  if (item.imageQuery) {
    if (/(exercise|workout|training|fitness|walking|running|cycling|swim|dance|yoga|pilates|row|squat|stretch)/.test(t)) s += 1;
  } else if (IMG_GOOD.test(t)) s += 1;
  return s;
}

/* The filename part of a Wikimedia thumb URL, for de-duplication
   (the same file can appear at different thumbnail widths). */
function fileKey(url) {
  return url.split("/").pop().replace(/^\d+px-/, "");
}

/* Extract the page's representative thumbnail and file-page reference.
   PageImages reflects what an editor chose to head the article, which is
   not the same as a usable photo of our subject: "Squat (exercise)" leads
   with a line-drawing SVG and "Stretching" leads with a photo of a tiger.
   Holding the lead to the same bar lets those fall through to the
   media-list and Commons search instead of becoming the card image. */
function parsePageImages(json, item) {
  const pages = (json && json.query && json.query.pages) || {};
  for (const k of Object.keys(pages)) {
    const page = pages[k];
    const th = page && page.thumbnail;
    if (!th || !th.source) continue;
    if (imageVerdict(page.pageimage || fileKey(th.source), item, { lead: true }) < 0) continue;
    return {
      src: th.source,
      file: page.pageimage ? `File:${page.pageimage}` : null,
      repo: "wikipedia"
    };
  }
  return null;
}

/* Extract usable EXTRA photo URLs from a Wikipedia media-list
   response, best first. Requires the dish for relevance checks. */
function parseMediaList(json, dish) {
  const items = (json && json.items) || [];
  const cand = [];
  for (const it of items) {
    if (it.type !== "image" || !it.srcset || !it.srcset.length) continue;
    let src = it.srcset[0].src;
    if (src.startsWith("//")) src = "https:" + src;
    const score = imageVerdict(it.title || "", dish);
    if (score >= 0) cand.push({ src, file: it.title || null, repo: "wikipedia", score });
  }
  return cand
    .sort((a, b) => b.score - a.score)
    .slice(0, IMG_MAX)
    .map(({ src, file, repo }) => ({ src, file, repo }));
}

function parseCommonsSearch(json, dish) {
  const pages = (json && json.query && json.query.pages) || {};
  const cand = [];
  for (const key of Object.keys(pages)) {
    const p = pages[key];
    const info = p.imageinfo && p.imageinfo[0];
    if (!info || !info.thumburl) continue;
    // Drop tiny files and extreme panoramas/verticals — they crop badly
    if (info.width && info.height) {
      const ratio = info.width / info.height;
      if (info.width < 500 || ratio > 2.4 || ratio < 0.5) continue;
    }
    const score = imageVerdict(p.title || "", dish);
    if (score >= 0) cand.push({ src: info.thumburl, file: p.title || null, repo: "commons", score });
  }
  return cand
    .sort((a, b) => b.score - a.score)
    .slice(0, IMG_MAX)
    .map(({ src, file, repo }) => ({ src, file, repo }));
}

async function fetchLead(dish) {
  // The one photo Wikipedia editors chose to represent this dish
  // (the infobox image). redirects=1 resolves alternate titles.
  try {
    const r = await apiFetch(
      "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*" +
      "&redirects=1&prop=pageimages&piprop=thumbnail%7Cname&pithumbsize=960" +
      "&titles=" + encodeURIComponent(dish.wiki)
    );
    if (r.ok) return parsePageImages(await r.json(), dish);
  } catch {}
  return null;
}

async function fetchExtras(dish) {
  try {
    const r = await apiFetch(
      "https://en.wikipedia.org/api/rest_v1/page/media-list/" +
      encodeURIComponent(dish.wiki.replace(/ /g, "_")),
      "rest"
    );
    if (r.ok) return parseMediaList(await r.json(), dish);
  } catch {}
  return [];
}

async function fetchImages(dish) {
  const [lead, extras] = await Promise.all([fetchLead(dish), fetchExtras(dish)]);
  const urls = [];
  const seen = new Set();
  const add = photo => {
    const key = fileKey(photo.src);
    if (!seen.has(key) && urls.length < IMG_MAX) { seen.add(key); urls.push(photo); }
  };
  if (lead) add(lead); // editor-selected lead photo is preferred
  extras.forEach(add);
  if (urls.length < 2) {
    try {
      const q = encodeURIComponent(dish.imageQuery || dish.name + " dish food");
      const r = await apiFetch(
        "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*" +
        "&generator=search&gsrsearch=" + q + "&gsrnamespace=6&gsrlimit=8" +
        "&prop=imageinfo&iiprop=url%7Csize&iiurlwidth=500"
      );
      if (r.ok) parseCommonsSearch(await r.json(), dish).forEach(add);
    } catch {}
  }
  return urls;
}

function getImages(dish) {
  // Hand-curated photos in either database always win. If an
  // auto-selected photo is ever wrong, add e.g.
  //   img: ["https://upload.wikimedia.org/....jpg"]
  // to that dish and it will be used exclusively.
  if (dish.img && dish.img.length) {
    return Promise.resolve(dish.img.map(x => typeof x === "string" ? { src: x, file: null, repo: "commons" } : x));
  }
  // Workouts are curated by hand and never looked up at runtime. Guessing from
  // filenames kept surfacing journal papers, scanned books and animals, and a
  // grid of cards cost dozens of API calls that Wikimedia rate-limits. A
  // workout with no vetted photo keeps its placeholder figure.
  if (dish.imageQuery) return Promise.resolve([]);
  if (imgMem[dish.id]) return imgMem[dish.id];
  // "img5" stores source metadata with each URL for visible credits.
  const cached = store.get("img5." + dish.id, null);
  if (cached && Date.now() - cached.ts < IMG_TTL && cached.urls.length) {
    imgMem[dish.id] = Promise.resolve(cached.urls);
    return imgMem[dish.id];
  }
  imgMem[dish.id] = fetchImages(dish).then(urls => {
    if (urls.length) store.set("img5." + dish.id, { ts: Date.now(), urls });
    return urls;
  });
  return imgMem[dish.id];
}

/* Choose which of a dish's photos to display. The preferred
   lead photo (index 0) shows ~60% of the time; the rest of the
   time a random photo keeps repeat visits feeling fresh. */
function pickImage(photos) {
  if (photos.length === 1 || Math.random() < 0.6) return photos[0];
  return photos[1 + Math.floor(Math.random() * (photos.length - 1))];
}

/* Upscale a Wikimedia thumbnail URL for large (modal) display.
   Wikimedia only serves a fixed set of thumbnail widths (20, 40, 60, 120,
   250, 330, 500, 960, 1280, ...); anything else, such as the 640px this used
   to request, is rejected with HTTP 400. It also errors if the width exceeds
   the original file, so callers must fall back to the original URL. */
const THUMB_LARGE = 960;
function upscale(url) {
  const m = url.match(/\/(\d{2,4})px-/);
  if (m && parseInt(m[1], 10) < THUMB_LARGE) return url.replace(/\/\d{2,4}px-/, `/${THUMB_LARGE}px-`);
  return url; // already large enough
}

/* Drop a real photo into an .art container once it loads.
   For large (modal) art we try an upscaled thumbnail first and
   fall back to the original size if Wikipedia rejects it —
   this was why detail cards could end up showing only emoji. */
function hydrateArt(el, dish, { large = false, onPick = null } = {}) {
  getImages(dish).then(photos => {
    if (!photos.length || !el.isConnected) return;
    const photo = pickImage(photos);
    const original = photo.src;
    const first = large ? upscale(original) : original;
    const img = document.createElement("img");
    // The name is already beside the photo, so announcing it again adds
    // nothing; the image is decorative to a screen reader.
    img.alt = "";
    img.loading = "lazy";
    if (photo.file) img.title = `${photoFileName(photo)} (Wikimedia)`;
    img.onload = () => {
      img.classList.add("loaded");
      el.classList.add("has-photo");
      if (!large) markPhotoSource(el, photo);
      if (onPick) onPick(photo);
    };
    img.onerror = () => {
      if (first !== original && img.src !== original) {
        img.src = original;       // upscale failed → original size
      } else {
        img.remove();             // emoji placeholder remains
      }
    };
    img.src = first;
    el.appendChild(img);
  });
}

function artHTML(dish, extraClass = "") {
  const [a, b] = (CUISINES[dish.cuisine] || { grad: ["#eee", "#ddd"] }).grad;
  return `<div class="art ${extraClass}" data-art="${dish.id}" style="background: linear-gradient(135deg, ${a}, ${b});"><span class="ph">${dish.emoji}</span></div>`;
}

function movementFigureSVG() {
  return `<svg class="movement-figure" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <circle cx="63" cy="24" r="10"></circle>
    <path d="M61 36 L50 58 L67 72 M52 47 L33 62 M54 48 L78 48 L91 35 M67 72 L47 96 M67 72 L88 94"></path>
  </svg>`;
}

function exerciseArtHTML(move, extraClass = "") {
  return `<div class="art movement-art ${extraClass}" data-move-art="${move.id}" style="background:linear-gradient(135deg,${move.grad[0]},${move.grad[1]})">
    ${movementFigureSVG()}
  </div>`;
}

function hydrateAllArt(root, opts) {
  root.querySelectorAll("[data-art]").forEach(el => {
    const dish = DISHES.find(d => d.id === el.dataset.art);
    if (!dish) return;
    if (typeof IntersectionObserver !== "function") {
      hydrateArt(el, dish, opts || {});
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      hydrateArt(el, dish, opts || {});
    }, { rootMargin: "240px" });
    observer.observe(el);
  });
}

function hydrateAllMovementArt(root, opts) {
  root.querySelectorAll("[data-move-art]").forEach(el => {
    const move = MOVEMENTS.find(item => item.id === el.dataset.moveArt);
    if (!move) return;
    if (typeof IntersectionObserver !== "function") {
      hydrateArt(el, move, opts || {});
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      hydrateArt(el, move, opts || {});
    }, { rootMargin: "240px" });
    observer.observe(el);
  });
}

function photoSourceUrl(photo) {
  if (!photo || !photo.file) return null;
  const host = photo.repo === "commons" ? "commons.wikimedia.org" : "en.wikipedia.org";
  return `https://${host}/wiki/${encodeURIComponent(photo.file).replace(/%3A/i, ":")}`;
}

function photoFileName(photo) {
  return photo.file.replace(/^File:/i, "").replace(/_/g, " ");
}

/* Wikimedia photos carry per-file licences, several of which require
   attribution. The file page holds the author and licence, so every photo
   is named and linked to it here. */
function showPhotoCredit(el, photo) {
  const href = photoSourceUrl(photo);
  if (!el || !href) return;
  el.innerHTML = `Photo: <a href="${href}" target="_blank" rel="noopener noreferrer">${esc(photoFileName(photo))} — credit &amp; licence ↗</a>`;
}

/* Grid cards are <button> elements, so they cannot hold a link. They get a
   plain source label instead, and the card opens a detail view carrying the
   full credit-and-licence link. */
function markPhotoSource(el, photo) {
  if (!photo || !photo.file || el.querySelector(".art-credit")) return;
  const tag = document.createElement("span");
  tag.className = "art-credit";
  tag.textContent = "Wikimedia";
  el.appendChild(tag);
}

/* ---------------- Time & weighting ---------------- */
function currentMeal() {
  const hr = new Date().getHours();
  if (hr < 11) return "breakfast";
  if (hr < 16) return "lunch";
  return "dinner";
}

function isHidden(dish) { return getHidden().cuisines.includes(dish.cuisine); }

/* Weight a dish for Surprise Me and feed ordering:
   - boost cuisines the user picks often
   - de-boost dishes/cuisines picked very recently (variety!)
   - prefer dishes that fit the current meal time            */
function dishWeight(dish) {
  if (isHidden(dish)) return 0;
  const hist = getHistory();
  const now = Date.now();
  const DAY = 86400000;

  let w = 1;

  // Explicit favorites are a stronger signal than inferred cuisine affinity.
  if (isFavorite(dish.id)) w *= 1.7;

  // Cuisine affinity from history share
  if (hist.length >= 3) {
    const share = hist.filter(h => h.cuisine === dish.cuisine).length / hist.length;
    w *= 1 + 2.5 * share;
  }

  // Ate this exact dish in the last 2 days? Strongly de-weight.
  if (hist.some(h => h.id === dish.id && now - h.ts < 2 * DAY)) w *= 0.1;
  // Ate this cuisine in the last day? De-weight.
  else if (hist.some(h => h.cuisine === dish.cuisine && now - h.ts < DAY)) w *= 0.45;

  // Meal-time fit
  const meal = currentMeal();
  if (!dish.meals.includes(meal)) w *= meal === "breakfast" ? 0.05 : 0.3;

  return w;
}

function weightedPick(dishes, exclude = new Set()) {
  const pool = dishes.filter(d => !exclude.has(d.id));
  const weights = pool.map(dishWeight);
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pool[Math.floor(Math.random() * pool.length)] || null;
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1] || null;
}

function weightedSet(dishes, n, exclude = new Set()) {
  const picked = [];
  const ex = new Set(exclude);
  while (picked.length < n) {
    const d = weightedPick(dishes, ex);
    if (!d) break;
    picked.push(d);
    ex.add(d.id);
  }
  return picked;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------- Rendering helpers ---------------- */
const app = document.getElementById("app");
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Toast with optional action link, e.g.
   toast("Enjoy!", { label: "Find it nearby", href: mapsUrl }) */
function toast(msg, action) {
  const t = document.getElementById("toast");
  t.innerHTML = esc(msg) + (action
    ? ` <a href="${action.href}" target="_blank" rel="noopener">${esc(action.label)} ↗</a>`
    : "");
  t.classList.remove("hidden");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.add("hidden"), action ? 7000 : 2600);
}

function setTopbar(html) {
  document.getElementById("topbarRight").innerHTML = html;
}

function savedCount() {
  return getFavorites().length + getExerciseFavorites().length;
}

function savedButtonContent() {
  const count = savedCount();
  return `<span class="saved-heart ${count ? "has-saved" : ""}" aria-hidden="true">${count ? "♥" : "♡"}</span>${count ? `<span class="saved-count">${count}</span>` : ""}`;
}

function updateSavedButton() {
  const button = document.getElementById("savedBtn");
  if (!button) return;
  const count = savedCount();
  button.innerHTML = savedButtonContent();
  button.setAttribute("aria-label", `View saved choices${count ? `, ${count} item${count === 1 ? "" : "s"}` : ""}`);
}

function setCategoryTopbar(category, { landing = false, showSaved = true } = {}) {
  const label = category === "food" ? "Food" : "Workout";
  setTopbar(`
    <button class="btn-ghost" id="backBtn">${landing ? "Home" : label}</button>
    ${showSaved ? `<button class="saved-btn" id="savedBtn" aria-label="View saved choices">${savedButtonContent()}</button>` : ""}`);
  document.getElementById("backBtn").onclick = () => go(landing ? "home" : category);
  const saved = document.getElementById("savedBtn");
  if (saved) saved.onclick = () => {
    state.savedReturn = category;
    go("saved");
  };
}

function setHomeTopbar() {
  setTopbar(`<button class="saved-btn" id="savedBtn" aria-label="View saved choices">${savedButtonContent()}</button>`);
  document.getElementById("savedBtn").onclick = () => {
    state.savedReturn = "home";
    go("saved");
  };
}

function dishCardHTML(d) {
  const calories = d.n ? `~${d.n.kcal[0]}–${d.n.kcal[1]} kcal` : "";
  return `
    <button class="dish-card" data-dish="${d.id}">
      ${artHTML(d)}
      <div class="label">
        <div class="name">${d.emoji} ${esc(d.name)}</div>
        <div class="cuisine">${esc(d.cuisine)}</div>
        ${calories ? `<div class="card-calories">${calories}</div>` : ""}
      </div>
    </button>`;
}

function formatCalories(move) {
  const [low, high] = calorieRange(move);
  return low === high ? `${low} calories` : `${low}–${high} calories`;
}

const LEVEL_LABEL = { beginner: "Beginner", intermediate: "Intermediate" };
const EQUIPMENT_LABEL = {
  bicycle: "Bicycle", pool: "Pool", gym: "Gym equipment", dumbbells: "Dumbbells",
  bands: "Resistance band", mat: "Exercise mat", chair: "Sturdy chair",
  "sports-gear": "Ball or racket", treadmill: "Treadmill", rower: "Rowing machine",
  elliptical: "Elliptical", "stair-climber": "Stair climber",
  "stationary-bike": "Stationary bike"
};

function equipmentText(move) {
  return move.equipment.length ? move.equipment.map(item => EQUIPMENT_LABEL[item] || item).join(", ") : "No equipment";
}

function movementCardHTML(move, mode) {
  const resolvedMode = ["surprise", "favorites"].includes(mode)
    ? (move.settings.includes("home") ? "home" : "nearby")
    : mode;
  const setup = resolvedMode === "home" ? equipmentText(move) : move.venue;
  return `
    <button class="dish-card movement-card" data-move="${move.id}" data-move-mode="${resolvedMode}">
      ${exerciseArtHTML(move)}
      <div class="label">
        <div class="name">${move.emoji} ${esc(move.name)}</div>
        <div class="cuisine">${KIND_LABEL[move.kind]} · ${move.duration} min · ${LEVEL_LABEL[move.level]}</div>
        ${setup ? `<div class="movement-place">${esc(setup)}</div>` : ""}
        <div class="card-calories">${formatCalories(move)}</div>
      </div>
    </button>`;
}

/* ---------------- Views ----------------
   Note: pantry starts EMPTY on every page load — we never assume
   the user has the same ingredients as last time. Their previous
   list is only offered as a one-tap "use again" shortcut.        */
let state = {
  view: "home", cuisineFilter: null, mood: null, query: "",
  savedReturn: "home",
  movementFilter: "all", movementSeen: new Set(),
  homeWorkoutFilters: { type: "all", time: "all", level: "all", equipment: "all" },
  feedSeen: new Set(), surpriseSeen: new Set(), exerciseSeen: new Set(), pantry: []
};

/* Mood filters for Eat Out, built on the tags every dish already has */
const MOODS = [
  { id: "favorite", label: "❤️ Favorites",       tags: [] },
  { id: "spicy",  label: "🌶️ Spicy",           tags: ["spicy"] },
  { id: "warm",   label: "🥣 Warm & cozy",      tags: ["soup", "comfort"] },
  { id: "light",  label: "🥗 Light & healthy",  tags: ["light", "healthy"] },
  { id: "veg",    label: "🌱 Vegetarian",       tags: ["veg"] },
  { id: "quick",  label: "⚡ Quick",             tags: ["quick"] },
  { id: "street", label: "🌯 Street food",      tags: ["street"] },
];

function go(view) {
  state.view = view;
  if (view === "feed") state.feedSeen = new Set();
  if (view === "surprise") state.surpriseSeen = new Set();
  if (view === "workout-surprise") state.exerciseSeen = new Set();
  if (["workout-home", "workout-nearby"].includes(view)) {
    state.movementSeen = new Set();
    state.movementFilter = "all";
    // Entering either browser starts unfiltered, as the page hint promises.
    state.homeWorkoutFilters = { type: "all", time: "all", level: "all", equipment: "all" };
  }
  render();
  window.scrollTo({ top: 0 });
  const heading = app.querySelector("h1, h2");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

function render() {
  ({
    home: renderHome,
    food: renderFoodCategory,
    workout: renderWorkoutCategory,
    feed: renderFeed,
    surprise: renderSurprise,
    cook: renderCook,
    "workout-home": () => renderWorkoutBrowser("home"),
    "workout-nearby": () => renderWorkoutBrowser("nearby"),
    "workout-surprise": renderWorkoutSurprise,
    saved: renderSaved
  }[state.view])();
}

/* ----- Home ----- */
function renderHome() {
  setHomeTopbar();
  app.innerHTML = `
    <div class="home">
      <h1>What needs deciding?</h1>
      <div class="sub">Choose one category. The next step stays quick.</div>
      <div class="home-buttons category-buttons">
        <button class="big-btn choice-card category-card food-category" data-go="food">
          <span class="icon">🍽️</span>
          <span class="title">Food</span>
          <span class="caption">Decide what to eat</span>
        </button>
        <button class="big-btn choice-card category-card workout-category" data-go="workout">
          <span class="icon">🏃</span>
          <span class="title">Workout</span>
          <span class="caption">Decide how to move</span>
        </button>
      </div>
    </div>`;
  app.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
}

function recentPickHTML(category) {
  const history = category === "food" ? getHistory() : getExerciseHistory();
  if (!history.length) return "";
  const last = history[history.length - 1];
  const item = category === "food"
    ? DISHES.find(dish => dish.id === last.id)
    : MOVEMENTS.find(move => move.id === last.id);
  if (!item) return "";
  // Calendar days, not 24-hour windows: 23:00 last night is "yesterday" at 08:00.
  const midnight = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const daysAgo = Math.round((midnight(Date.now()) - midnight(last.ts)) / DAY_MS);
  // A bare weekday name is only unambiguous within the past week.
  const when = daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday"
    : new Date(last.ts).toLocaleDateString(undefined, daysAgo < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
  return `<div class="home-memory">Last pick: ${item.emoji} ${esc(item.name)}, ${when}</div>`;
}

function renderFoodCategory() {
  setCategoryTopbar("food", { landing: true });
  app.innerHTML = `
    <div class="home category-home">
      <h1>Food</h1>
      <div class="sub">Choose one quick way to decide.</div>
      <div class="home-buttons">
        <button class="big-btn choice-card cook" data-go="cook"><span class="icon">🍳</span><span class="title">Cook at Home</span><span class="caption">Match what's in your kitchen</span></button>
        <button class="big-btn choice-card out" data-go="feed"><span class="icon">🍽️</span><span class="title">Eat Out</span><span class="caption">Browse dishes, not restaurants</span></button>
        <button class="big-btn choice-card surprise" data-go="surprise"><span class="icon">🎲</span><span class="title">Surprise Me</span><span class="caption">Choose from eight ideas</span></button>
      </div>
      ${recentPickHTML("food")}
    </div>`;
  app.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => go(button.dataset.go)));
}

function renderWorkoutCategory() {
  setCategoryTopbar("workout", { landing: true });
  app.innerHTML = `
    <div class="home category-home">
      <h1>Workout</h1>
      <div class="sub">Choose where—or let us mix it up.</div>
      <div class="home-buttons">
        <button class="big-btn choice-card workout-home" data-go="workout-home"><span class="icon">🤸</span><span class="title">Work Out at Home</span><span class="caption">Filter by time and setup</span></button>
        <button class="big-btn choice-card workout-nearby" data-go="workout-nearby"><span class="icon">🏋️</span><span class="title">Work Out Nearby</span><span class="caption">Find the right place for it</span></button>
        <button class="big-btn choice-card workout-surprise" data-go="workout-surprise"><span class="icon">🎲</span><span class="title">Surprise Me</span><span class="caption">Choose from a varied set</span></button>
      </div>
      ${recentPickHTML("workout")}
    </div>`;
  app.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => go(button.dataset.go)));
}

/* ----- Eat Out feed ----- */
function feedPool() {
  let pool = DISHES.filter(d => !isHidden(d));
  if (state.cuisineFilter) pool = pool.filter(d => d.cuisine === state.cuisineFilter);
  if (state.mood) {
    const mood = MOODS.find(m => m.id === state.mood);
    if (mood && mood.id === "favorite") pool = pool.filter(d => isFavorite(d.id));
    else if (mood) pool = pool.filter(d => d.tags.some(t => mood.tags.includes(t)));
  }
  return pool;
}

/* Search matches dish name or cuisine, accent-insensitive */
function searchDishes(q) {
  const fq = fold(q.trim());
  return feedPool()
    .filter(d => fold(d.name).includes(fq) || fold(d.cuisine).includes(fq))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 24);
}

function pickFeed(n = 12) {
  const pool = feedPool();
  // Weighted sample without replacement so favorites & meal-fit float up,
  // but "Show me more" always brings fresh cards until the pool runs out.
  const picked = weightedSet(pool, n, state.feedSeen);
  // Pool exhausted? Reset "seen" so Show Me More keeps working.
  if (picked.length < n && state.feedSeen.size) {
    state.feedSeen = new Set();
    const more = shuffle(pool).filter(d => !picked.some(p => p.id === d.id)).slice(0, n - picked.length);
    picked.push(...more);
  }
  picked.forEach(d => state.feedSeen.add(d.id));
  return picked;
}

/* Re-render just the results grid (keeps the search box focused
   while typing). */
function renderFeedGrid() {
  const grid = document.getElementById("feedGrid");
  const moreRow = document.getElementById("moreRow");
  if (!grid) return;
  const searching = state.query.trim().length > 0;
  const dishes = searching ? searchDishes(state.query) : pickFeed();
  grid.innerHTML = dishes.length
    ? dishes.map(dishCardHTML).join("")
    : `<div class="empty-note" style="grid-column:1/-1">Nothing matches. Try fewer filters or a different word.</div>`;
  grid.querySelectorAll("[data-dish]").forEach(b => b.addEventListener("click", () => openDish(b.dataset.dish)));
  if (moreRow) moreRow.classList.toggle("hidden", searching);
  hydrateAllArt(grid);
}

function renderFeed() {
  setCategoryTopbar("food");

  const hidden = getHidden().cuisines;
  const chips = Object.keys(CUISINES).map(c => {
    const active = state.cuisineFilter === c ? "active" : "";
    const muted = hidden.includes(c) ? "muted" : "";
    return `<button class="chip ${active} ${muted}" data-cuisine="${esc(c)}">${CUISINES[c].emoji} ${esc(c)}</button>`;
  }).join("");

  const moodChips = MOODS.map(m =>
    `<button class="chip mood ${state.mood === m.id ? "active" : ""}" data-mood="${m.id}">${m.label}</button>`
  ).join("");

  const hiddenNote = hidden.length
    ? `<div class="hint">Hidden today: ${hidden.map(esc).join(", ")}. Tap a crossed-out cuisine to bring it back.</div>`
    : `<div class="hint">Tap anything that looks good. We'll find it nearby.</div>`;

  app.innerHTML = `
    <div class="view-head">
      <h1>${state.cuisineFilter ? esc(state.cuisineFilter) : "What looks good?"}</h1>
      ${hiddenNote}
    </div>
    <div class="search-row">
      <input id="searchInput" type="search" placeholder="🔍 Search dishes: ramen, curry, tacos…" autocomplete="off" value="${esc(state.query)}" />
    </div>
    <div class="chips">
      <button class="chip ${state.cuisineFilter ? "" : "active"}" data-cuisine="">All</button>
      ${chips}
    </div>
    <div class="chips moods">${moodChips}</div>
    <div class="grid" id="feedGrid"></div>
    <div class="more-row" id="moreRow"><button class="btn-primary" id="moreBtn">Show me more</button></div>`;

  app.querySelectorAll("[data-cuisine]").forEach(b => b.addEventListener("click", () => {
    const c = b.dataset.cuisine || null;
    if (c && getHidden().cuisines.includes(c)) {
      unhideCuisine(c);
      toast(`${c} is back on the menu`);
    }
    state.cuisineFilter = c;
    state.feedSeen = new Set();
    renderFeed();
  }));
  app.querySelectorAll("[data-mood]").forEach(b => b.addEventListener("click", () => {
    state.mood = state.mood === b.dataset.mood ? null : b.dataset.mood; // tap again to clear
    state.feedSeen = new Set();
    renderFeed();
  }));
  document.getElementById("searchInput").addEventListener("input", e => {
    state.query = e.target.value;
    renderFeedGrid();
  });
  document.getElementById("moreBtn").onclick = () => { renderFeedGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  renderFeedGrid();
}

/* ----- Food Surprise Me ----- */
function renderSurprise() {
  setCategoryTopbar("food");

  const visible = DISHES.filter(d => !isHidden(d));
  const mealFit = visible.filter(d => d.meals.includes(currentMeal()));
  // Keep a full eight-card choice whenever there are enough visible dishes.
  // Meal-fit remains preferred, while dishWeight still handles favorites,
  // recent choices, and variety without asking the user anything.
  const pool = mealFit.length >= 8 ? mealFit : visible;
  if (!pool.length) {
    app.innerHTML = `
      <div class="decision-empty">
        <div class="decision-emoji">🍽️</div>
        <h1>Everything is hidden for today</h1>
        <p>Bring the cuisines back and I'll make a fresh mix.</p>
        <button class="btn-primary" id="restoreFood">Bring everything back</button>
      </div>`;
    document.getElementById("restoreFood").onclick = () => {
      store.set("hidden", { date: todayKey(), cuisines: [] });
      state.surpriseSeen = new Set();
      renderSurprise();
    };
    return;
  }

  const target = Math.min(8, pool.length);
  let picks = weightedSet(pool, target, state.surpriseSeen);
  if (picks.length < target && state.surpriseSeen.size) {
    state.surpriseSeen = new Set();
    const selected = new Set(picks.map(dish => dish.id));
    picks = picks.concat(weightedSet(pool, target - picks.length, selected));
  }
  picks.forEach(dish => state.surpriseSeen.add(dish.id));

  app.innerHTML = `
    <div class="surprise-head">
      <div class="eyebrow">TODAY'S MIX</div>
      <h1>Pick what looks good</h1>
      <div class="hint">Eight varied ideas, with no questionnaire.</div>
    </div>
    <div class="grid food-surprise-grid" id="surpriseGrid">
      ${picks.map(dishCardHTML).join("")}
    </div>
    <div class="more-row"><button class="btn-primary" id="moreFoodIdeas">Show another mix</button></div>`;

  const grid = document.getElementById("surpriseGrid");
  grid.querySelectorAll("[data-dish]").forEach(button => button.addEventListener("click", () => openDish(button.dataset.dish)));
  hydrateAllArt(grid);
  document.getElementById("moreFoodIdeas").onclick = () => {
    renderSurprise();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
}

/* ----- Cook at Home ----- */
function renderCook() {
  setCategoryTopbar("food");

  // Pantries saved before an ingredient was renamed ("lime" -> "citrus") or
  // before input was validated may hold terms that no longer exist.
  const lastPantry = [...new Set(getPantry().map(canonicalIngredient))].filter(i => INGREDIENTS.includes(i));
  const pantryHint = (!state.pantry.length && lastPantry.length)
    ? `<div class="pantry-hint">Last time you had: ${lastPantry.map(esc).join(", ")}. <button id="reuseBtn">Use again</button></div>`
    : "";

  app.innerHTML = `
    <div class="cook-view">
      <div class="view-head">
        <h1>Cook from your ingredients</h1>
        <div class="hint">Add ingredients directly; matches update as you type.</div>
      </div>
      <div class="ing-input-row">
        <input id="ingInput" type="text" placeholder="Type an ingredient: chicken, egg, rice…" autocomplete="off" />
        <div class="ing-suggest hidden" id="ingSuggest"></div>
      </div>
      <div class="tag-row" id="tagRow"></div>
      ${pantryHint}
      <div id="results"></div>
    </div>`;

  const input = document.getElementById("ingInput");
  const suggest = document.getElementById("ingSuggest");

  function renderTags() {
    document.getElementById("tagRow").innerHTML = state.pantry
      .map(i => `<button class="ing-tag" data-remove="${esc(i)}">${esc(i)} ✕</button>`).join("");
    document.querySelectorAll("[data-remove]").forEach(b =>
      b.addEventListener("click", () => {
        state.pantry = state.pantry.filter(i => i !== b.dataset.remove);
        store.set("pantry", state.pantry);
        renderTags(); renderResults();
      }));
  }

  /* Only vocabulary the recipes actually use can match anything. A unique
     prefix ("chick") resolves to its ingredient; anything else is refused
     with a hint instead of becoming a tag that silently matches nothing. */
  function resolveIngredient(raw) {
    const val = canonicalIngredient(raw);
    if (!val || INGREDIENTS.includes(val)) return val;
    const typed = fold(raw.trim());
    const viaAlias = typed.length >= 3 ? ALIAS_KEYS.filter(key => key.startsWith(typed)).map(key => INGREDIENT_ALIASES[key]) : [];
    const candidates = [...new Set([...INGREDIENTS.filter(i => i.startsWith(val)), ...viaAlias])];
    return candidates.length === 1 ? candidates[0] : null;
  }

  function addIngredient(raw) {
    const val = resolveIngredient(raw);
    if (val === "") return;
    if (val === null) {
      const options = INGREDIENTS.filter(i => i.startsWith(canonicalIngredient(raw))).slice(0, 3);
      toast(options.length
        ? `Did you mean ${options.join(" or ")}?`
        : `No recipes use "${raw.trim()}" yet. Try a pantry staple from the suggestions.`);
      return;
    }
    if (!state.pantry.includes(val)) {
      state.pantry.push(val);
      store.set("pantry", state.pantry);
    }
    input.value = "";
    suggest.classList.add("hidden");
    renderTags(); renderResults();
  }

  function renderResults() {
    const box = document.getElementById("results");
    if (!state.pantry.length) {
      box.innerHTML = `<div class="empty-note">Your matches will appear here. Tip: 3–4 ingredients works best.</div>`;
      return;
    }
    const have = new Set(state.pantry.map(canonicalIngredient));
    const scored = DISHES
      .filter(d => !isHidden(d))
      .map(d => {
        const matched = d.ing.filter(i => have.has(i));
        return { d, matched, score: matched.length / d.ing.length };
      })
      .filter(x => x.matched.length > 0)
      .sort((a, b) => b.matched.length - a.matched.length || b.score - a.score || a.d.ing.length - b.d.ing.length)
      .slice(0, 10);

    if (!scored.length) {
      box.innerHTML = `<div class="empty-note">No matches yet. Try common staples like rice, egg, chicken, or tomato.</div>`;
      return;
    }
    const diffLabel = { easy: "Easy", medium: "Medium", hard: "Hard" };
    box.innerHTML = scored.map(({ d, matched }) => {
      const missing = d.ing.filter(i => !have.has(i));
      return `
      <button class="recipe-card" data-recipe="${d.id}">
        ${artHTML(d)}
        <div class="info">
          <div class="name">${d.emoji} ${esc(d.name)}</div>
          <div class="meta">${d.time} min · ${diffLabel[d.diff]} · ${esc(d.cuisine)}</div>
          <div class="match">
            <span class="have">✓ ${matched.map(esc).join(", ")}</span>
            ${missing.length ? `<span class="need"> · need: ${missing.map(esc).join(", ")}</span>` : `<span class="have"> · you have everything</span>`}
          </div>
        </div>
      </button>`;
    }).join("");
    box.querySelectorAll("[data-recipe]").forEach(b =>
      b.addEventListener("click", () => openDish(b.dataset.recipe, { cookMode: true })));
    hydrateAllArt(box);
  }

  input.addEventListener("input", () => {
    const q = canonicalIngredient(input.value);
    if (!q) { suggest.classList.add("hidden"); return; }
    const typed = fold(input.value.trim());
    const viaAlias = typed.length >= 3
      ? ALIAS_KEYS.filter(key => key.startsWith(typed)).map(key => INGREDIENT_ALIASES[key]) : [];
    const matches = [...new Set([...INGREDIENTS.filter(i => i.startsWith(q)), ...viaAlias])]
      .filter(i => INGREDIENTS.includes(i) && !state.pantry.includes(i)).slice(0, 6);
    if (!matches.length) { suggest.classList.add("hidden"); return; }
    suggest.innerHTML = matches.map(m => `<button data-add="${esc(m)}">${esc(m)}</button>`).join("");
    suggest.classList.remove("hidden");
    suggest.querySelectorAll("[data-add]").forEach(b =>
      b.addEventListener("click", () => addIngredient(b.dataset.add)));
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") addIngredient(input.value);
  });

  const reuse = document.getElementById("reuseBtn");
  if (reuse) reuse.onclick = () => {
    state.pantry = [...lastPantry];
    renderCook();
  };

  renderTags(); renderResults();
}

/* ----- Workout browsers -----
   No self-assessment or questionnaire: suggestions use only the time
   of day and activities explicitly logged on this device. */
const DAY_MS = 86400000;
const KIND_LABEL = {
  cardio: "Aerobic", strength: "Strength", mobility: "Mobility", recovery: "Recovery"
};

const HOME_FILTER_GROUPS = [
  {
    key: "type", label: "Type", options: [
      ["all", "All"], ["cardio", "Cardio"], ["strength", "Strength"],
      ["core", "Core"], ["mobility", "Mobility & recovery"]
    ]
  },
  {
    key: "time", label: "Time", options: [
      ["all", "Any"], ["short", "10–15 min"], ["standard", "20–25 min"], ["long", "30+ min"]
    ]
  },
  {
    key: "level", label: "Level", options: [
      ["all", "Any"], ["beginner", "Beginner"], ["intermediate", "Intermediate"]
    ]
  },
  {
    key: "equipment", label: "Equipment", options: [
      ["all", "Any"], ["none", "None"], ["mat", "Mat"], ["bands", "Bands"],
      ["dumbbells", "Dumbbells"], ["chair", "Chair"]
    ]
  }
];

const NEARBY_FILTERS = [
  { id: "all", label: "All" },
  { id: "gym", label: "Gym floor" },
  { id: "class", label: "Classes & studios" },
  { id: "outdoors", label: "Outdoors" },
  { id: "pool", label: "Pool" }
];

function exerciseProgress() {
  const cutoff = Date.now() - 7 * DAY_MS;
  const recent = getExerciseHistory().filter(item => item.ts >= cutoff);
  const aerobic = recent.reduce((sum, item) => {
    const move = MOVEMENTS.find(m => m.id === item.id);
    return sum + (Number.isFinite(item.aerobic) ? item.aerobic : (move?.aerobic || 0));
  }, 0);
  const strengthDays = new Set(recent.filter(item => {
    const move = MOVEMENTS.find(m => m.id === item.id);
    return item.strength ?? move?.strength;
  }).map(item => localDateKey(new Date(item.ts)))).size;
  return { aerobic, strengthDays, recent };
}

function movementWeight(move, progress) {
  let weight = 1;
  const now = Date.now();
  const hour = new Date().getHours();
  const latest = [...progress.recent].sort((a, b) => b.ts - a.ts);
  if (isExerciseFavorite(move.id)) weight *= 1.7;

  // Keep the rotation genuinely varied without requiring the user to
  // describe soreness, goals, equipment, or experience.
  const repeatedRecently = latest.some(item => item.id === move.id && now - item.ts < 3 * DAY_MS);
  if (repeatedRecently) weight *= 0.08;
  // With no setup questions, universally accessible options should win
  // more often than activities that depend on a facility.
  if (move.equipment.length === 0) weight *= 1.35;
  if (move.tags.includes("gym") && !move.settings.includes("home") && !move.tags.includes("outdoors")) weight *= 0.65;
  if (progress.aerobic < 150 && move.kind === "cardio") weight *= 2;
  if (progress.strengthDays < 2 && move.strength) weight *= 2.4;

  const hardRecently = latest.some(item => {
    const prior = MOVEMENTS.find(m => m.id === item.id);
    return now - item.ts < 36 * 3600000 && (prior?.strength || prior?.tags.includes("challenging"));
  });
  if (hardRecently && ["mobility", "recovery"].includes(move.kind)) weight *= 2.8;
  if (hardRecently && move.tags.includes("challenging")) weight *= 0.35;
  if (hardRecently && move.strength && latest[0]?.focus === move.focus) weight *= 0.2;

  if (hour >= 20) {
    if (move.tags.includes("gentle") || move.tags.includes("quick")) weight *= 1.8;
    if (move.tags.includes("challenging")) weight *= 0.35;
    if (move.tags.includes("outdoors")) weight *= 0.5;
  } else if (hour < 9 && move.tags.includes("quick")) {
    weight *= 1.35;
  }
  if (progress.aerobic >= 150 && progress.strengthDays >= 2 && ["mobility", "recovery"].includes(move.kind)) {
    weight *= 1.8;
  }
  return weight;
}

function pickMovementFrom(candidates, exclude = new Set()) {
  const hidden = new Set(getHiddenExercises().ids);
  const pool = candidates.filter(m => !hidden.has(m.id) && !exclude.has(m.id));
  if (!pool.length) return null;
  const progress = exerciseProgress();
  const weights = pool.map(m => movementWeight(m, progress));
  let cursor = Math.random() * weights.reduce((sum, n) => sum + n, 0);
  for (let i = 0; i < pool.length; i++) {
    cursor -= weights[i];
    if (cursor <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function weightedMovementSet(candidates, n, exclude = new Set()) {
  const picks = [];
  const seen = new Set(exclude);
  while (picks.length < n) {
    const move = pickMovementFrom(candidates, seen);
    if (!move) break;
    picks.push(move);
    seen.add(move.id);
  }
  return picks;
}

function calorieRange(move, kg = 70) {
  const roundFive = n => Math.max(5, Math.round(n / 5) * 5);
  return move.mets.map(met => roundFive(met * kg * move.duration / 60));
}

function homeFilterMatch(move, filters) {
  const typeMatch = filters.type === "all" ||
    (filters.type === "core" ? move.focus === "core" :
      filters.type === "mobility" ? ["mobility", "recovery"].includes(move.kind) : move.kind === filters.type);
  const timeMatch = filters.time === "all" ||
    (filters.time === "short" && move.duration <= 15) ||
    (filters.time === "standard" && move.duration >= 20 && move.duration <= 25) ||
    (filters.time === "long" && move.duration >= 30);
  const levelMatch = filters.level === "all" || move.level === filters.level;
  const equipmentMatch = filters.equipment === "all" ||
    (filters.equipment === "none" ? move.equipment.length === 0 : move.equipment.includes(filters.equipment));
  return typeMatch && timeMatch && levelMatch && equipmentMatch;
}

function matchesHomeWorkoutFilters(move) {
  return homeFilterMatch(move, state.homeWorkoutFilters);
}

/* How many at-home workouts survive if this option replaces the current
   value of its own group, leaving the other groups untouched. The pool is
   small enough that most facet pairs have no overlap, so showing the count
   up front (and disabling the zeroes) is the difference between choosing
   and dead-ending. */
function homeFilterOptionCount(groupKey, value) {
  const hidden = new Set(getHiddenExercises().ids);
  const probe = { ...state.homeWorkoutFilters, [groupKey]: value };
  return MOVEMENTS.filter(move =>
    move.settings.includes("home") && !hidden.has(move.id) && homeFilterMatch(move, probe)
  ).length;
}

function movementPool(mode) {
  const hidden = new Set(getHiddenExercises().ids);
  return MOVEMENTS.filter(move =>
    move.settings.includes(mode) &&
    !hidden.has(move.id) &&
    (mode === "home" ? matchesHomeWorkoutFilters(move) : state.movementFilter === "all" || move.tags.includes(state.movementFilter))
  );
}

function workoutGuidanceHTML() {
  return `<p class="guidance-note">General guidance for healthy adults, not medical advice. Adults are generally advised to build toward at least 150 minutes of moderate-equivalent aerobic activity each week and muscle-strengthening activity on 2 days; some activity is better than none. Calorie ranges are broad MET-based estimates for a 70 kg / 154 lb reference adult and vary with body size, pace, equipment, and fitness. Start gradually and stop if you feel pain, dizziness, or unwell. <a href="https://www.cdc.gov/physical-activity-basics/adding-adults/index.html" target="_blank" rel="noopener">CDC guidance ↗</a> · <a href="https://pacompendium.com/" target="_blank" rel="noopener">MET reference ↗</a></p>`;
}

function pickMovementCards(mode, n = 12) {
  const pool = movementPool(mode);
  let picks = weightedMovementSet(pool, n, state.movementSeen);
  if (picks.length < Math.min(n, pool.length) && state.movementSeen.size) {
    state.movementSeen = new Set();
    const selected = new Set(picks.map(move => move.id));
    picks = picks.concat(weightedMovementSet(pool, n - picks.length, selected));
  }
  picks.forEach(move => state.movementSeen.add(move.id));
  return picks;
}

function bindMovementCards(root, mode) {
  root.querySelectorAll("[data-move]").forEach(button => {
    button.addEventListener("click", () => openExercise(button.dataset.move, { mode: button.dataset.moveMode || mode }));
  });
  hydrateAllMovementArt(root);
}

function renderMovementGrid(mode) {
  const grid = document.getElementById("movementGrid");
  if (!grid) return;
  const moves = pickMovementCards(mode);
  grid.innerHTML = moves.length
    ? moves.map(move => movementCardHTML(move, mode)).join("")
    : `<div class="empty-note" style="grid-column:1/-1">Nothing matches this filter today. Try another type.</div>`;
  bindMovementCards(grid, mode);
}

function renderWorkoutBrowser(mode) {
  if (mode === "home") {
    renderHomeWorkoutBrowser();
    return;
  }
  setCategoryTopbar("workout");

  const filters = NEARBY_FILTERS.map(filter =>
    `<button class="chip ${state.movementFilter === filter.id ? "active" : ""}" data-movement-filter="${filter.id}">${filter.label}</button>`
  ).join("");
  app.innerHTML = `
    <div class="view-head">
      <h1>Work out nearby</h1>
      <div class="hint">Pick a workout, then open the right place in Maps.</div>
    </div>
    <div class="chips workout-filters">${filters}</div>
    <div class="grid" id="movementGrid"></div>
    <div class="more-row"><button class="btn-primary" id="moreMoves">Show me more</button></div>
    ${workoutGuidanceHTML()}`;

  app.querySelectorAll("[data-movement-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.movementFilter = button.dataset.movementFilter;
      state.movementSeen = new Set();
      renderWorkoutBrowser(mode);
    });
  });
  document.getElementById("moreMoves").onclick = () => {
    renderMovementGrid(mode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  renderMovementGrid(mode);
}

function homeFilterGroupHTML(group) {
  return `
    <fieldset class="filter-group">
      <legend>${group.label}</legend>
      <div class="filter-options">
        ${group.options.map(([value, label]) => {
          const id = `home-${group.key}-${value}`;
          const count = homeFilterOptionCount(group.key, value);
          const checked = state.homeWorkoutFilters[group.key] === value;
          const disabled = count === 0 && !checked;
          return `<label class="filter-chip ${disabled ? "is-empty" : ""}" for="${id}">
            <input id="${id}" type="radio" name="home-${group.key}" value="${value}" data-home-filter="${group.key}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
            <span>${label} <em class="filter-count">${count}</em></span>
          </label>`;
        }).join("")}
      </div>
    </fieldset>`;
}

/* Refresh counts in place rather than re-rendering the panel, so the radio
   the user just activated keeps focus. */
function syncHomeFilterCounts() {
  HOME_FILTER_GROUPS.forEach(group => {
    group.options.forEach(([value]) => {
      const input = document.getElementById(`home-${group.key}-${value}`);
      if (!input) return;
      const count = homeFilterOptionCount(group.key, value);
      const checked = state.homeWorkoutFilters[group.key] === value;
      input.disabled = count === 0 && !checked;
      const chip = input.parentElement;
      if (!chip) return;
      chip.classList.toggle("is-empty", input.disabled);
      const tally = chip.querySelector(".filter-count");
      if (tally) tally.textContent = count;
    });
  });
}

function activeHomeFilters() {
  return HOME_FILTER_GROUPS.flatMap(group => {
    const value = state.homeWorkoutFilters[group.key];
    if (value === "all") return [];
    const option = group.options.find(([id]) => id === value);
    return option ? [{ key: group.key, group: group.label, label: option[1] }] : [];
  });
}

function syncHomeFilterControls() {
  HOME_FILTER_GROUPS.forEach(group => {
    const input = document.getElementById(`home-${group.key}-${state.homeWorkoutFilters[group.key]}`);
    if (input) input.checked = true;
  });
}

function renderHomeWorkoutResults() {
  const root = document.getElementById("homeWorkoutResults");
  if (!root) return;
  syncHomeFilterCounts();
  const moves = movementPool("home").sort((a, b) => a.duration - b.duration || a.name.localeCompare(b.name));
  const active = activeHomeFilters();
  root.innerHTML = `
    <div class="filter-summary">
      <strong role="status" aria-live="polite">${moves.length} workout${moves.length === 1 ? "" : "s"}</strong>
      ${active.length ? `<button class="clear-filters" id="clearHomeFilters">Clear all</button>` : ""}
    </div>
    ${active.length ? `<div class="applied-filters" aria-label="Applied filters">${active.map(filter =>
      `<button data-clear-home-filter="${filter.key}" aria-label="Remove ${esc(filter.group)} filter, ${esc(filter.label)}">${esc(filter.group)}: ${esc(filter.label)} <span aria-hidden="true">×</span></button>`
    ).join("")}</div>` : ""}
    <div class="grid" id="movementGrid">
      ${moves.length ? moves.map(move => movementCardHTML(move, "home")).join("") : `<div class="empty-note" style="grid-column:1/-1">No workouts match. Remove a filter to see more options.</div>`}
    </div>
    ${workoutGuidanceHTML()}`;
  bindMovementCards(root, "home");

  root.querySelectorAll("[data-clear-home-filter]").forEach(button => {
    button.addEventListener("click", () => {
      const key = button.dataset.clearHomeFilter;
      state.homeWorkoutFilters[key] = "all";
      syncHomeFilterControls();
      renderHomeWorkoutResults();
      document.getElementById(`home-${key}-all`)?.focus();
    });
  });
  const clear = document.getElementById("clearHomeFilters");
  if (clear) clear.onclick = () => {
    state.homeWorkoutFilters = { type: "all", time: "all", level: "all", equipment: "all" };
    syncHomeFilterControls();
    renderHomeWorkoutResults();
    document.getElementById("home-type-all")?.focus();
  };
}

function renderHomeWorkoutBrowser() {
  setCategoryTopbar("workout");
  app.innerHTML = `
    <div class="view-head">
      <h1>Work out at home</h1>
      <div class="hint">Everything is shown by default. Use any filter that helps.</div>
    </div>
    <section class="workout-filter-panel" aria-label="Filter at-home workouts">
      ${HOME_FILTER_GROUPS.map(homeFilterGroupHTML).join("")}
    </section>
    <div id="homeWorkoutResults"></div>`;
  app.querySelectorAll("[data-home-filter]").forEach(input => {
    input.addEventListener("change", () => {
      state.homeWorkoutFilters[input.dataset.homeFilter] = input.value;
      renderHomeWorkoutResults();
    });
  });
  renderHomeWorkoutResults();
}

function diverseMovementSet(n = 8) {
  const available = MOVEMENTS.filter(move => !getHiddenExercises().ids.includes(move.id));
  const picks = [];
  const seen = new Set(state.exerciseSeen);
  for (const kind of ["cardio", "strength", "mobility", "recovery"]) {
    const move = pickMovementFrom(available.filter(item => item.kind === kind), seen);
    if (move) {
      picks.push(move);
      seen.add(move.id);
    }
  }
  picks.push(...weightedMovementSet(available, n - picks.length, seen));
  return picks.slice(0, n);
}

function renderWorkoutSurprise() {
  setCategoryTopbar("workout");

  let moves = diverseMovementSet(8);
  if (!moves.length && MOVEMENTS.some(move => !getHiddenExercises().ids.includes(move.id))) {
    state.exerciseSeen = new Set();
    moves = diverseMovementSet(8);
  }
  if (!moves.length) {
    app.innerHTML = `
      <div class="decision-empty">
        <div class="decision-figure">${movementFigureSVG()}</div>
        <h1>Nothing else for today</h1>
        <p>Bring the workouts back and I'll make a fresh mix.</p>
        <button class="btn-primary" id="restoreMoves">Bring everything back</button>
      </div>`;
    document.getElementById("restoreMoves").onclick = () => {
      store.set("hiddenExercises", { date: todayKey(), ids: [] });
      state.exerciseSeen = new Set();
      renderWorkoutSurprise();
    };
    return;
  }
  moves.forEach(move => state.exerciseSeen.add(move.id));

  app.innerHTML = `
    <div class="view-head">
      <h1>Pick from today's mix</h1>
      <div class="hint">Eight varied options from home, studios, gyms, pools, and outdoors.</div>
    </div>
    <div class="grid workout-surprise-grid" id="movementGrid">
      ${moves.map(move => movementCardHTML(move, "surprise")).join("")}
    </div>
    <div class="more-row"><button class="btn-primary" id="moreMoves">Show another mix</button></div>
    ${workoutGuidanceHTML()}`;
  bindMovementCards(app, "surprise");
  document.getElementById("moreMoves").onclick = () => {
    renderWorkoutSurprise();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
}

function renderSaved() {
  setTopbar('<button class="btn-ghost" id="backBtn">Back</button>');
  document.getElementById("backBtn").onclick = () => go(state.savedReturn || "home");
  const foods = getFavorites().map(id => DISHES.find(dish => dish.id === id)).filter(Boolean);
  const workouts = getExerciseFavorites().map(id => MOVEMENTS.find(move => move.id === id)).filter(Boolean);

  if (!foods.length && !workouts.length) {
    app.innerHTML = `
      <div class="decision-empty saved-empty">
        <div class="saved-empty-heart" aria-hidden="true">♡</div>
        <h1>Nothing saved yet</h1>
        <p>Use the heart beside a food or workout name to keep it here.</p>
        <button class="btn-primary" id="browseFood">Browse food</button>
        <button class="btn-secondary" id="browseWorkout">Browse workouts</button>
      </div>`;
    document.getElementById("browseFood").onclick = () => go("food");
    document.getElementById("browseWorkout").onclick = () => go("workout");
    return;
  }

  app.innerHTML = `
    <div class="view-head saved-head">
      <h1>Saved</h1>
      <div class="hint">Food and workouts you marked with a heart.</div>
    </div>
    ${foods.length ? `<section class="saved-section"><div class="saved-section-head"><h2>Food</h2><span>${foods.length}</span></div><div class="grid" id="savedFoodGrid">${foods.map(dishCardHTML).join("")}</div></section>` : ""}
    ${workouts.length ? `<section class="saved-section"><div class="saved-section-head"><h2>Workout</h2><span>${workouts.length}</span></div><div class="grid" id="savedWorkoutGrid">${workouts.map(move => movementCardHTML(move, "favorites")).join("")}</div></section>` : ""}`;

  const foodGrid = document.getElementById("savedFoodGrid");
  if (foodGrid) {
    foodGrid.querySelectorAll("[data-dish]").forEach(button => button.addEventListener("click", () => openDish(button.dataset.dish)));
    hydrateAllArt(foodGrid);
  }
  const workoutGrid = document.getElementById("savedWorkoutGrid");
  if (workoutGrid) bindMovementCards(workoutGrid, "favorites");
}

/* ---------------- Dish detail modal ---------------- */
const backdrop = document.getElementById("modalBackdrop");
const modal = document.getElementById("modal");
let modalReturnFocus = null;

/* The Tab trap keeps keyboard focus inside the dialog, but a screen
   reader's virtual cursor ignores focus. Marking the page regions inert
   takes them out of the accessibility tree too. */
const BACKGROUND_REGIONS = ["topbar", "app", "siteFooter", "themeBtn"];
function setBackgroundInert(on) {
  BACKGROUND_REGIONS.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (on) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  });
}

function showModal() {
  modalReturnFocus = document.activeElement;
  backdrop.classList.remove("hidden");
  backdrop.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  setBackgroundInert(true);
  requestAnimationFrame(() => document.getElementById("closeModal")?.focus());
}

function favoriteHeartHTML(category, item) {
  const saved = category === "food" ? isFavorite(item.id) : isExerciseFavorite(item.id);
  return `<button class="favorite-heart ${saved ? "is-saved" : ""}" id="favoriteHeart" type="button" aria-label="Favorite ${esc(item.name)}" aria-pressed="${saved}" title="${saved ? "Remove from saved" : "Save for later"}"><span aria-hidden="true">${saved ? "♥" : "♡"}</span></button>`;
}

function updateFavoriteHeart(button, saved) {
  button.classList.toggle("is-saved", saved);
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("title", saved ? "Remove from saved" : "Save for later");
  button.innerHTML = `<span aria-hidden="true">${saved ? "♥" : "♡"}</span>`;
}

let modalNeedsRefresh = false;

function openDish(id, opts = {}) {
  const d = DISHES.find(x => x.id === id);
  if (!d) return;
  modalNeedsRefresh = false;
  const q = encodeURIComponent(`${d.name} ${d.cuisine !== "American" ? d.cuisine + " " : ""}restaurant near me`);
  const recipeQ = encodeURIComponent(`${d.name} recipe`);
  const diffLabel = { easy: "Easy", medium: "Medium", hard: "Hard" };

  const mainActions = opts.cookMode
    ? `<a href="https://www.google.com/search?q=${recipeQ}" target="_blank" rel="noopener">👩‍🍳 Find recipes</a>
       <a href="https://www.youtube.com/results?search_query=${recipeQ}" target="_blank" rel="noopener">▶️ Video guides</a>`
    : `<a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">📍 Google Maps</a>
       <a href="https://maps.apple.com/?q=${q}" target="_blank" rel="noopener">🍎 Apple Maps</a>`;

  const MEAL_LABEL = {
    full:  "✅ Works as a complete meal",
    light: "🌤 A light meal. Add a side if you're hungry",
    heavy: "🍽 Hearty and on the richer side",
    side:  "🥢 More of a snack or side than a full meal",
  };
  const n = d.n;
  const nutriHTML = n ? `
      <div class="nutri">
        <div class="nutri-row">
          <span class="kcal-chip">~${n.kcal[0]}–${n.kcal[1]} kcal</span>
          <span class="meal-verdict">${MEAL_LABEL[n.meal]}</span>
        </div>
        <p class="nutri-tip">🥗 ${esc(n.tip)}</p>
        <p class="nutri-next">⏭️ <strong>Next meal:</strong> ${esc(n.next)}</p>
        <p class="nutri-note">General estimate per typical serving—not medical advice. Actual portions and recipes vary.</p>
      </div>` : "";

  modal.innerHTML = `
    <div class="body compact">
      <button class="close-x" id="closeModal" aria-label="Close dialog">✕</button>
      <div class="modal-top">
        ${artHTML(d, "thumb")}
        <div class="modal-title">
          <div class="cuisine-tag">${esc(d.cuisine)}${opts.cookMode ? ` · ${d.time} min · ${diffLabel[d.diff]}` : ""}</div>
          <div class="title-with-heart"><h2 id="modalTitle">${d.emoji} ${esc(d.name)}</h2>${favoriteHeartHTML("food", d)}</div>
        </div>
      </div>
      <div class="photo-credit" id="photoCredit"></div>
      <p class="desc">${esc(d.desc)}</p>
      ${nutriHTML}
      <div class="action-grid">
        ${mainActions}
        <button class="eat-btn" id="eatBtn">I'm eating this!</button>
      </div>
      <button class="not-today" id="notToday">Not feeling ${esc(d.cuisine)}? Hide it for today</button>
    </div>`;
  document.getElementById("closeModal").onclick = closeModal;
  hydrateArt(modal.querySelector(".art"), d, {
    large: true,
    onPick: photo => showPhotoCredit(document.getElementById("photoCredit"), photo)
  });

  const favoriteBtn = document.getElementById("favoriteHeart");
  favoriteBtn.onclick = () => {
    const favorite = toggleFavorite(d.id);
    updateFavoriteHeart(favoriteBtn, favorite);
    updateSavedButton();
    if (state.view === "saved") modalNeedsRefresh = true;
    toast(favorite ? `${d.name} saved` : `${d.name} removed from saved`);
  };

  showModal();

  document.getElementById("eatBtn").onclick = () => {
    recordChoice(d);
    closeModal();
    // Flow straight into action: the toast carries the next step.
    toast(`Enjoy your ${d.name}! ${d.emoji}`, opts.cookMode
      ? { label: "Open recipes", href: `https://www.google.com/search?q=${recipeQ}` }
      : { label: "Find it nearby", href: `https://www.google.com/maps/search/?api=1&query=${q}` });
  };
  document.getElementById("notToday").onclick = () => {
    hideCuisine(d.cuisine);
    // Otherwise Eat Out would be left filtered to a cuisine that is now empty.
    if (state.cuisineFilter === d.cuisine) state.cuisineFilter = null;
    closeModal();
    toast(`Got it, no ${d.cuisine} today.`);
    render();
  };
}

function openExercise(id, opts = {}) {
  const move = MOVEMENTS.find(item => item.id === id);
  if (!move) return;
  modalNeedsRefresh = false;
  const mode = opts.mode || (move.settings.includes("home") ? "home" : "nearby");
  const videoQ = encodeURIComponent(move.youtube);
  const writtenQ = encodeURIComponent(`${move.name} beginner written exercise guide instructions`);
  const mapsQ = encodeURIComponent(move.maps);
  const actions = mode === "home"
    ? `<a href="https://www.google.com/search?q=${writtenQ}" target="_blank" rel="noopener">📖 Written guides</a>
       <a href="https://www.youtube.com/results?search_query=${videoQ}" target="_blank" rel="noopener">▶️ Video guides</a>`
    : `<a href="https://www.google.com/maps/search/?api=1&query=${mapsQ}" target="_blank" rel="noopener">📍 Google Maps</a>
       <a href="https://maps.apple.com/?q=${mapsQ}" target="_blank" rel="noopener">🍎 Apple Maps</a>`;
  // `strength` marks a session that covers the major muscle groups. Some
  // strength-kind work (core stability) trains muscle without qualifying,
  // so it needs its own line rather than the recovery wording.
  const contribution = move.strength
    ? "A strength-focused session; general guidance covers all major muscle groups across 2+ days."
    : move.kind === "strength"
      ? "Targeted strength work that supports a full-body routine rather than replacing one."
      : move.aerobic
        ? `About ${move.aerobic} moderate-equivalent aerobic minutes.`
        : "A useful movement or recovery session; it does not replace aerobic or full-body strength work.";

  modal.innerHTML = `
    <div class="body compact exercise-modal">
      <button class="close-x" id="closeModal" aria-label="Close dialog">✕</button>
      <div class="modal-top">
        ${exerciseArtHTML(move, "thumb")}
        <div class="modal-title">
          <div class="cuisine-tag">${KIND_LABEL[move.kind]} · ${move.duration} min · ${LEVEL_LABEL[move.level]} · ${esc(move.intensity)}</div>
          <div class="title-with-heart"><h2 id="modalTitle">${move.emoji} ${esc(move.name)}</h2>${favoriteHeartHTML("workout", move)}</div>
        </div>
      </div>
      <div class="photo-credit" id="photoCredit"></div>
      <p class="desc">${esc(move.desc)}</p>
      <div class="nutri exercise-facts">
        <div class="nutri-row">
          <span class="kcal-chip">${formatCalories(move)}</span>
          <span class="meal-verdict">${esc(contribution)}</span>
        </div>
        <p class="nutri-tip">${esc(move.benefit)}</p>
        <p class="equipment-note"><strong>Equipment:</strong> ${esc(equipmentText(move))}</p>
        <p class="nutri-note">Calorie range uses the activity's MET range and a 70 kg / 154 lb reference adult. Your actual energy use may differ substantially.</p>
      </div>
      <div class="action-grid exercise-actions">
        ${actions}
        <button class="eat-btn" id="doneMove">I'm doing this!</button>
      </div>
      <button class="not-today" id="notTodayMove">Not this today—show something else</button>
      <p class="modal-safety">Choose a beginner or familiar version, start gradually, and stop if you feel pain, dizziness, or unwell. This is general information for healthy adults, not an individual exercise prescription.</p>
    </div>`;
  document.getElementById("closeModal").onclick = closeModal;
  hydrateArt(modal.querySelector(".movement-art"), move, {
    large: true,
    onPick: photo => showPhotoCredit(document.getElementById("photoCredit"), photo)
  });
  const favoriteBtn = document.getElementById("favoriteHeart");
  favoriteBtn.onclick = () => {
    const favorite = toggleExerciseFavorite(move.id);
    updateFavoriteHeart(favoriteBtn, favorite);
    updateSavedButton();
    if (state.view === "saved") modalNeedsRefresh = true;
    toast(favorite ? `${move.name} saved` : `${move.name} removed from saved`);
  };
  document.getElementById("doneMove").onclick = () => {
    recordExercise(move);
    closeModal();
    toast(`${move.name} logged. Nice work.`);
    render();
  };
  document.getElementById("notTodayMove").onclick = () => {
    hideExercise(move.id);
    closeModal();
    render();
  };
  showModal();
}

function closeModal() {
  if (backdrop.classList.contains("hidden")) return;
  backdrop.classList.add("hidden");
  backdrop.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  setBackgroundInert(false); // must precede focus restore: inert blocks it
  if (modalReturnFocus?.isConnected) modalReturnFocus.focus();
  modalReturnFocus = null;
  if (modalNeedsRefresh) {
    modalNeedsRefresh = false;
    render();
  }
}
backdrop.addEventListener("click", e => { if (e.target === backdrop) closeModal(); });
document.addEventListener("keydown", e => {
  if (backdrop.classList.contains("hidden")) return;
  if (e.key === "Escape") {
    closeModal();
    return;
  }
  if (e.key !== "Tab") return;
  const focusable = [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
});

/* ---------------- Theme (light / dark) ----------------
   Always defaults to the SYSTEM setting. The toggle is an
   in-memory override for the current visit only: reloading the
   page resets to system. Nothing is persisted.               */
let themeOverride = null; // "light" | "dark" | null — never saved
const themeBtn = document.getElementById("themeBtn");
const systemDark = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;

function applyTheme() {
  const dark = themeOverride ? themeOverride === "dark" : systemDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeBtn.textContent = dark ? "☀️" : "🌙";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
}
themeBtn.addEventListener("click", () => {
  const nowDark = document.documentElement.dataset.theme === "dark";
  themeOverride = nowDark ? "light" : "dark";
  applyTheme();
});
// Follow live system changes unless the user toggled this visit
if (typeof window.matchMedia === "function") {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  if (mq.addEventListener) mq.addEventListener("change", () => {
    if (!themeOverride) applyTheme();
  });
}
applyTheme();

/* ---------------- Boot ---------------- */
pruneImageCache();
document.getElementById("brandBtn").addEventListener("click", () => go("home"));
render();

// Offline shell + install-on-phone support (GitHub Pages is https)
if (typeof navigator !== "undefined" && "serviceWorker" in navigator &&
    (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
