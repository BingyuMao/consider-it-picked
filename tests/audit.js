#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const read = file => fs.readFileSync(path.join(root, file), "utf8");

const requiredFiles = [
  "index.html", "styles.css", "app.js", "data.js", "exercise-data.js",
  "manifest.json", "sw.js", "icon.svg", "icon-192.png", "icon-512.png"
];
requiredFiles.forEach(file => check(fs.existsSync(path.join(root, file)), `Missing ${file}`));

for (const file of ["app.js", "data.js", "exercise-data.js", "sw.js"]) {
  try { new vm.Script(read(file), { filename: file }); }
  catch (error) { failures.push(`${file} syntax: ${error.message}`); }
}

const context = vm.createContext({});
try {
  vm.runInContext(`${read("data.js")}\n${read("exercise-data.js")}\nthis.auditData = { DISHES, CUISINES, INGREDIENTS, MOVEMENTS };`, context);
} catch (error) {
  failures.push(`Could not load data: ${error.message}`);
}

if (context.auditData) {
  const { DISHES, CUISINES, INGREDIENTS, MOVEMENTS } = context.auditData;
  check(DISHES.length >= 100, `Expected at least 100 dishes, found ${DISHES.length}`);
  check(MOVEMENTS.length >= 50, `Expected at least 50 movements, found ${MOVEMENTS.length}`);
  check(new Set(DISHES.map(item => item.id)).size === DISHES.length, "Dish IDs must be unique");
  check(new Set(MOVEMENTS.map(item => item.id)).size === MOVEMENTS.length, "Movement IDs must be unique");
  check(new Set(INGREDIENTS).size === INGREDIENTS.length, "Ingredient vocabulary must be unique");

  const nonVegetarian = new Set(["beef", "chicken", "duck", "fish", "fish sauce", "pork", "shrimp"]);
  DISHES.forEach(dish => {
    check(Boolean(CUISINES[dish.cuisine]), `${dish.id}: unknown cuisine ${dish.cuisine}`);
    check(Array.isArray(dish.meals) && dish.meals.length > 0, `${dish.id}: missing meal fit`);
    check(Array.isArray(dish.ing) && dish.ing.length > 0, `${dish.id}: missing ingredients`);
    check(dish.n && dish.n.kcal?.length === 2, `${dish.id}: missing nutrition estimate`);
    if (dish.n?.kcal) check(dish.n.kcal[0] > 0 && dish.n.kcal[1] >= dish.n.kcal[0], `${dish.id}: invalid calorie range`);
    if (dish.tags.includes("veg")) {
      check(!dish.ing.some(item => nonVegetarian.has(item)), `${dish.id}: vegetarian tag conflicts with ingredients`);
    }
  });

  const kinds = new Set(["cardio", "strength", "mobility", "recovery"]);
  const settings = new Set(["home", "nearby"]);
  const levels = new Set(["beginner", "intermediate"]);
  MOVEMENTS.forEach(move => {
    check(kinds.has(move.kind), `${move.id}: invalid movement kind`);
    check(Number.isFinite(move.duration) && move.duration > 0, `${move.id}: invalid duration`);
    check(move.mets?.length === 2 && move.mets[0] > 0 && move.mets[1] >= move.mets[0], `${move.id}: invalid MET range`);
    check(Number.isFinite(move.aerobic) && move.aerobic >= 0, `${move.id}: invalid aerobic contribution`);
    check(typeof move.strength === "boolean", `${move.id}: strength flag must be boolean`);
    check(Boolean(move.youtube), `${move.id}: missing video-search query`);
    check(Boolean(move.wiki) && Boolean(move.imageQuery), `${move.id}: missing Wikimedia photo lookup`);
    // Workout photos are curated by hand. A runtime guess from filenames used
    // to surface journal papers, scanned books and animals, so every workout
    // either carries a vetted photo or says outright that it has none.
    if (move.noPhoto) {
      check(!move.img, `${move.id}: noPhoto and img are mutually exclusive`);
    } else {
      check(Array.isArray(move.img) && move.img.length >= 1, `${move.id}: needs a curated img (or noPhoto: true)`);
      (move.img || []).forEach(photo => {
        check(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/(250|330|500|960)px-[^/]+$/.test(photo.src || ""),
          `${move.id}: photo src must be an upload.wikimedia.org thumbnail at a standard width (others are rejected with HTTP 400)`);
        check(/^File:.+\.jpe?g$/i.test(photo.file || ""), `${move.id}: photo needs its Commons file name for the credit link`);
        check(photo.repo === "commons", `${move.id}: curated photos come from Commons`);
        check(Boolean(photo.license), `${move.id}: record the photo's licence`);
      });
    }
    check(Array.isArray(move.settings) && move.settings.length > 0, `${move.id}: missing workout setting`);
    check(move.settings.every(setting => settings.has(setting)), `${move.id}: invalid workout setting`);
    check(Boolean(move.emoji), `${move.id}: missing workout emoji`);
    check(levels.has(move.level), `${move.id}: invalid workout level`);
    check(Array.isArray(move.equipment), `${move.id}: equipment must be an array`);
    if (move.settings.includes("nearby")) {
      check(Boolean(move.maps), `${move.id}: nearby workout needs a Maps query`);
      check(Boolean(move.venue), `${move.id}: nearby workout needs a venue label`);
    }
  });
  const photoFiles = MOVEMENTS.flatMap(move => (move.img || []).map(photo => photo.file));
  check(new Set(photoFiles).size === photoFiles.length, "Two workouts share one photo; each card should show a different image");
  const withoutPhoto = MOVEMENTS.filter(move => move.noPhoto).length;
  check(withoutPhoto <= 10, `${withoutPhoto} workouts have no photo; curate more before adding another placeholder`);
  check(MOVEMENTS.filter(move => move.settings.includes("home")).length >= 32, "Expected at least 32 at-home workouts");
  check(MOVEMENTS.filter(move => move.settings.includes("nearby")).length >= 26, "Expected at least 26 nearby workouts");
  // The nearby view filters by tag rather than by facet, so a tag with only
  // one or two workouts behind it makes for a very thin grid.
  for (const tag of ["gym", "class", "outdoors", "pool"]) {
    const behind = MOVEMENTS.filter(move => move.settings.includes("nearby") && move.tags.includes(tag)).length;
    check(behind >= 3, `Only ${behind} nearby workouts are tagged "${tag}"`);
  }
  check(new Set(MOVEMENTS.filter(move => move.maps).map(move => move.maps)).size >= 24, "Nearby Maps searches should be destination-specific");
}

try {
  const manifest = JSON.parse(read("manifest.json"));
  check(manifest.name === "Consider It Picked", "Manifest should use the Consider It Picked name");
  check(manifest.short_name === "Picked", "Manifest should use the Picked short name");
  check(manifest.start_url === "./", "Manifest start_url should remain relative for GitHub Pages");
  check(manifest.scope === "./", "Manifest scope should remain relative for GitHub Pages");
} catch (error) {
  failures.push(`manifest.json: ${error.message}`);
}

const html = read("index.html");
check(html.includes("Consider It Picked"), "Page metadata and header should use the product name");
check(html.indexOf('src="exercise-data.js"') < html.indexOf('src="app.js"'), "Load exercise-data.js before app.js");
check(html.includes('aria-labelledby="modalTitle"'), "Modal should have an accessible label");
check(read("sw.js").includes('"./exercise-data.js"'), "Service worker shell must include exercise-data.js");
const appSource = read("app.js");
const cssSource = read("styles.css");
check(!appSource.includes('id="decisionCategory"'), "Home should use category cards, not a dropdown");
check(appSource.includes('data-go="food"') && appSource.includes('data-go="workout"'), "Home needs Food and Workout category cards");
check(appSource.includes('"workout-home"') && appSource.includes('"workout-nearby"') && appSource.includes('"workout-surprise"'), "Workout routes are incomplete");
check(appSource.includes('saved: renderSaved'), "Saved route is missing");
check(!appSource.includes("progress-track") && !cssSource.includes("progress-track"), "Workout progress bars should not be present");
check(!appSource.includes("calorie-callout"), "Workout calories should use plain card text, not a progress/callout block");
check(appSource.includes('el.classList.add("has-photo")') && cssSource.includes(".art.has-photo .movement-figure"), "Loaded workout photos must hide the fallback figure");
check(cssSource.includes("height: 128px") && cssSource.includes("height: 116px"), "Grid and recipe cards need fixed content heights");
check(cssSource.includes("--choice-card-width: 212px") && cssSource.includes("--choice-card-height: 176px"), "Landing cards must use the shared compact dimensions");
check(cssSource.includes("grid-template-columns: repeat(3, var(--choice-card-width))") && cssSource.includes("grid-template-columns: repeat(2, var(--choice-card-width))"), "Landing grids must use fixed-width centered tracks");
check(!appSource.includes('<div class="cook">') && cssSource.includes(".cook-view"), "Cook page and Cook landing card classes must not collide");
check(!appSource.includes("Give me one good answer") && !appSource.includes("just one suggestion"), "Food Surprise copy must describe the eight-choice grid");
check(appSource.includes("aria-pressed") && appSource.includes("favorite-heart"), "Accessible favorite-heart toggle is missing");
check(!read("icon.svg").includes("circle") && !html.includes("🎯"), "Logo should not use a target/bullseye motif");

// Small dependency-free DOM shim: catches missing globals and render-time
// exceptions in every top-level view without pretending to be a layout test.
try {
  class FakeClassList {
    constructor(initial = []) { this.values = new Set(initial); }
    add(...names) { names.forEach(name => this.values.add(name)); }
    remove(...names) { names.forEach(name => this.values.delete(name)); }
    contains(name) { return this.values.has(name); }
    toggle(name, force) {
      const on = force === undefined ? !this.contains(name) : force;
      on ? this.add(name) : this.remove(name);
      return on;
    }
  }
  class FakeElement {
    constructor(id = "") {
      this.id = id;
      this.innerHTML = "";
      this.value = "";
      this.dataset = {};
      this.isConnected = true;
      this.classList = new FakeClassList(id === "modalBackdrop" ? ["hidden"] : []);
    }
    addEventListener() {}
    setAttribute() {}
    removeAttribute() {}
    focus() {}
    appendChild() {}
    querySelectorAll() { return []; }
    querySelector() { return new FakeElement(); }
  }
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
  };
  const storage = new Map();
  const runtime = vm.createContext({
    console, URL, Date, Math, Set, Promise, encodeURIComponent,
    setTimeout, clearTimeout,
    requestAnimationFrame: callback => callback(),
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key),
      key: index => [...storage.keys()][index] ?? null,
      get length() { return storage.size; }
    },
    document: {
      getElementById: getElement,
      createElement: tag => new FakeElement(tag),
      querySelectorAll: () => [],
      addEventListener() {},
      activeElement: new FakeElement("active"),
      documentElement: { dataset: {} },
      body: new FakeElement("body")
    },
    window: {
      scrollTo() {},
      matchMedia: () => ({ matches: false, addEventListener() {} })
    },
    navigator: {},
    location: { protocol: "file:", hostname: "" }
  });
  vm.runInContext(`${read("data.js")}\n${read("exercise-data.js")}\n${read("app.js")}`, runtime);
  const landingDestinations = html => [...html.matchAll(/<button class="[^"]*\bchoice-card\b[^"]*" data-go="([^"]+)"/g)].map(match => match[1]);
  const surpriseDishIds = html => [...html.matchAll(/<button class="dish-card" data-dish="([^"]+)"/g)].map(match => match[1]);
  runtime.go("home");
  check(getElement("app").innerHTML.includes("What needs deciding?"), "Home view did not render");
  check((getElement("app").innerHTML.match(/category-card/g) || []).length === 2, "Home should render exactly 2 category cards");
  check(JSON.stringify(landingDestinations(getElement("app").innerHTML)) === JSON.stringify(["food", "workout"]), "Home cards must share one size class and keep the Food/Workout order");
  runtime.go("food");
  check((getElement("app").innerHTML.match(/class="big-btn/g) || []).length === 3, "Food landing should render exactly 3 action cards");
  check(getElement("app").innerHTML.includes("Surprise Me"), "Food third action should be Surprise Me");
  check(JSON.stringify(landingDestinations(getElement("app").innerHTML)) === JSON.stringify(["cook", "feed", "surprise"]), "Food landing cards must share one size class and preserve their destinations");
  runtime.go("workout");
  check((getElement("app").innerHTML.match(/class="big-btn/g) || []).length === 3, "Workout landing should render exactly 3 action cards");
  check(getElement("app").innerHTML.includes("Surprise Me"), "Workout third action should be Surprise Me");
  check(JSON.stringify(landingDestinations(getElement("app").innerHTML)) === JSON.stringify(["workout-home", "workout-nearby", "workout-surprise"]), "Workout landing cards must share one size class and preserve their destinations");
  runtime.go("feed");
  runtime.go("cook");
  runtime.go("surprise");
  const firstFoodMix = surpriseDishIds(getElement("app").innerHTML);
  check(firstFoodMix.length === 8 && new Set(firstFoodMix).size === 8, "Food Surprise should render exactly 8 unique dish cards");
  check(getElement("app").innerHTML.includes("food-surprise-grid") && getElement("app").innerHTML.includes("Show another mix"), "Food Surprise needs a grid and a refresh action");
  check(!getElement("app").innerHTML.includes("decision-card") && !getElement("app").innerHTML.includes("food-decision"), "Food Surprise must not regress to a single decision card");
  check(typeof getElement("moreFoodIdeas").onclick === "function", "Food Surprise refresh action is not wired");
  getElement("moreFoodIdeas").onclick();
  const secondFoodMix = surpriseDishIds(getElement("app").innerHTML);
  check(secondFoodMix.length === 8 && new Set(secondFoodMix).size === 8, "Refreshed Food Surprise mix should still contain 8 unique dishes");
  check(secondFoodMix.some(id => !firstFoodMix.includes(id)), "Food Surprise refresh should change the displayed mix");
  for (let turn = 0; turn < 16; turn++) {
    runtime.renderSurprise();
    const ids = surpriseDishIds(getElement("app").innerHTML);
    check(ids.length === 8 && new Set(ids).size === 8, `Food Surprise mix ${turn + 3} became partial or duplicated after pool exhaustion`);
  }
  runtime.go("workout-home");
  check(getElement("app").innerHTML.includes("Work out at home"), "At-home workout view did not render");
  check(getElement("app").innerHTML.includes("workout-filter-panel"), "At-home workout filter panel did not render");
  const expectedHome = context.auditData.MOVEMENTS.filter(move => move.settings.includes("home")).length;
  check((getElement("homeWorkoutResults").innerHTML.match(/movement-card/g) || []).length === expectedHome, "At-home workout view should show every workout before filtering");
  vm.runInContext('state.homeWorkoutFilters = { type: "strength", time: "standard", level: "beginner", equipment: "mat" }; this.filteredHome = movementPool("home");', runtime);
  check(runtime.filteredHome.length > 0, "Combined at-home filters should produce a result");
  check(runtime.filteredHome.every(move => move.kind === "strength" && move.duration >= 20 && move.duration <= 25 && move.level === "beginner" && move.equipment.includes("mat")), "At-home filter facets are not combined correctly");
  vm.runInContext('state.homeWorkoutFilters = { type: "all", time: "all", level: "all", equipment: "all" };', runtime);
  runtime.go("workout-nearby");
  check(getElement("app").innerHTML.includes("Work out nearby"), "Nearby workout view did not render");
  check((getElement("movementGrid").innerHTML.match(/movement-card/g) || []).length === 12, "Nearby workout view should render 12 cards");
  runtime.go("workout-surprise");
  check((getElement("app").innerHTML.match(/movement-card/g) || []).length === 8, "Workout surprise view should render 8 cards");
  runtime.openExercise("bodyweight-full", { mode: "home" });
  check(getElement("modal").innerHTML.includes("Written guides") && getElement("modal").innerHTML.includes("Video guides"), "At-home workout modal needs written and video guidance");
  check(!getElement("modal").innerHTML.includes("Google Maps"), "At-home workout modal should not show Maps");
  check(getElement("modal").innerHTML.includes("I'm doing this!"), "Workout completion action has the wrong label");
  runtime.closeModal();
  runtime.openExercise("swim", { mode: "nearby" });
  check(getElement("modal").innerHTML.includes("📍 Google Maps") && getElement("modal").innerHTML.includes("🍎 Apple Maps"), "Nearby workout modal needs both map actions");
  check(!getElement("modal").innerHTML.includes("Google Maps:") && !getElement("modal").innerHTML.includes("Video guides"), "Nearby workout modal should use short Maps labels and no video action");
  runtime.closeModal();
  // Workouts must never reach the network: curated photos are used as written
  // and a workout without one keeps its placeholder figure.
  let lookups = 0;
  runtime.fetch = () => { lookups++; return Promise.reject(new Error("the audit has no network")); };
  for (const move of context.auditData.MOVEMENTS) runtime.getImages(move);
  check(lookups === 0, `Workout photos triggered ${lookups} runtime lookups; they should be curated only`);
  // Every movement has to survive being opened in each mode it advertises.
  // Spot-checking two of them stopped being meaningful once the catalogue grew.
  const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const modalFailures = [];
  for (const move of context.auditData.MOVEMENTS) {
    for (const mode of move.settings) {
      try {
        runtime.openExercise(move.id, { mode });
        const html = getElement("modal").innerHTML;
        if (!html.includes(escapeHtml(move.name))) modalFailures.push(`${move.id} (${mode}): name missing from modal`);
        if (mode === "nearby" && !html.includes("Google Maps")) modalFailures.push(`${move.id} (nearby): no Maps action`);
        if (mode === "home" && !html.includes("Video guides")) modalFailures.push(`${move.id} (home): no video guidance`);
        runtime.closeModal();
      } catch (error) {
        modalFailures.push(`${move.id} (${mode}): threw ${error.message}`);
      }
    }
  }
  check(modalFailures.length === 0, `Movement modals failed (${modalFailures.length}): ${modalFailures.slice(0, 4).join("; ")}`);

  runtime.openDish("ramen");
  check(getElement("modal").innerHTML.includes("favorite-heart"), "Food modal needs a title heart");
  check(!getElement("modal").innerHTML.includes("Save favorite"), "Food modal should not have a separate favorite action tile");
  runtime.closeModal();
  runtime.toggleFavorite("ramen");
  runtime.toggleExerciseFavorite("swim");
  runtime.go("saved");
  check(getElement("app").innerHTML.includes("savedFoodGrid") && getElement("app").innerHTML.includes("savedWorkoutGrid"), "Saved view should group Food and Workout favorites");

  // PageImages returns whatever an editor put at the top of the article,
  // which is not always a usable photo of the subject: "Squat (exercise)"
  // leads with an SVG diagram and "Stretching" leads with a tiger.
  const leadResponse = name => ({
    query: { pages: { 1: { pageimage: name, thumbnail: { source: `https://upload.wikimedia.org/x/800px-${name}` } } } }
  });
  const movement = id => context.auditData.MOVEMENTS.find(move => move.id === id);
  check(runtime.parsePageImages(leadResponse("Squats.svg"), movement("lower-strength")) === null,
    "A diagram lead photo must be rejected");
  check(runtime.parsePageImages(leadResponse("Siberian_Tiger_by_Malene_Th.jpg"), movement("mobility-reset")) === null,
    "A lead photo unrelated to the subject must be rejected");
  check(runtime.parsePageImages(leadResponse("Bodyweight_squat_exercise.jpg"), movement("lower-strength")) !== null,
    "A relevant lead photo must still be accepted");
  check(runtime.parsePageImages(leadResponse("Ramen_in_a_restaurant.jpg"), context.auditData.DISHES.find(d => d.id === "ramen")) !== null,
    "An editor-chosen lead photo stays exempt from the off-subject heuristics");
  // Exercises skip the off-subject heuristics, so the archival patterns have
  // to be enforced separately. "Boxing" really does lead with a 1945 photo.
  check(runtime.parsePageImages(leadResponse("Boxing_Tournament_at_the_Royal_Naval_Air_Station_July_1945_A29806.jpg"), movement("boxing-gym")) === null,
    "An archival photo must be rejected even for an exercise, and even as a lead");
  check(runtime.parsePageImages(leadResponse("Kickboxing_training_illustration.jpg"), movement("cardio-kickboxing")) === null,
    "An illustration must be rejected even for an exercise");
  check(runtime.parsePageImages(leadResponse("Aqua_Aerobics.JPG"), movement("water-aerobics")) !== null,
    "A relevant modern exercise lead photo must still be accepted");

  // Camera serials are sequence numbers, not years; a real year still marks
  // archival material.
  check(runtime.parsePageImages(leadResponse("IMG_1834_Ramen.jpg"), context.auditData.DISHES.find(d => d.id === "ramen")) !== null,
    "A camera serial such as IMG_1834 must not be mistaken for a year");
  check(runtime.parsePageImages(leadResponse("DSC01712_Ramen.jpg"), context.auditData.DISHES.find(d => d.id === "ramen")) !== null,
    "A camera serial such as DSC01712 must not be mistaken for a year");
  check(runtime.parsePageImages(leadResponse("Ramen_stall_1923.jpg"), context.auditData.DISHES.find(d => d.id === "ramen")) === null,
    "A standalone 1900s year must still mark a photo as archival");
  check(runtime.parsePageImages(leadResponse("Ramen_2019_01.jpg"), context.auditData.DISHES.find(d => d.id === "ramen")) !== null,
    "A 2000s year must not mark a photo as archival");

  // Titles from the media list and Commons search carry a "File:" prefix, and
  // size suffixes are not years.
  const ramenDish = context.auditData.DISHES.find(d => d.id === "ramen");
  for (const name of ["File:IMG_1834_Ramen.jpg", "File:DSC_1834_Ramen.jpg", "Ramen_1920x1080.jpg", "Ramen_1800px.jpg"]) {
    check(runtime.imageVerdict(name, ramenDish) >= 0, `${name} must not be rejected as archival`);
  }
  check(runtime.imageVerdict("File:Ramen_stall_1923.jpg", ramenDish) < 0, "A prefixed title with a real year must still be rejected");

  // Multiword and singular pantry input resolves through aliases.
  for (const [typed, expected] of [["lemon juice", "citrus"], ["fresh lime wedge", "citrus"], ["scallion", "onion"],
    ["prawn", "shrimp"], ["chilli", "chili"], ["cilantro", "herbs"]]) {
    check(runtime.canonicalIngredient(typed) === expected, `"${typed}" should resolve to ${expected}`);
  }

  // Ingredient matching: lemon and lime share one slot, and plurals resolve.
  check(runtime.canonicalIngredient("lemon") === "citrus" && runtime.canonicalIngredient("Limes") === "citrus",
    "Lemon and lime should both resolve to the shared citrus ingredient");
  check(runtime.canonicalIngredient("tomatoes") === "tomato" && runtime.canonicalIngredient("eggs") === "egg"
    && runtime.canonicalIngredient("chilies") === "chili" && runtime.canonicalIngredient("mushrooms") === "mushroom",
    "Plural ingredient names should resolve to the vocabulary term");
  check(!context.auditData.INGREDIENTS.includes("lime"), "The vocabulary should say citrus, not lime");

  // Photo cache hygiene: expired entries are pruned, fresh ones survive.
  runtime.localStorage.setItem("cip.img5.old-dish", JSON.stringify({ ts: Date.now() - 30 * 86400000, urls: [1] }));
  runtime.localStorage.setItem("cip.img5.fresh-dish", JSON.stringify({ ts: Date.now(), urls: [1] }));
  runtime.localStorage.setItem("cip.favorites", "[]");
  runtime.pruneImageCache();
  check(runtime.localStorage.getItem("cip.img5.old-dish") === null, "Expired photo cache entries should be pruned");
  check(runtime.localStorage.getItem("cip.img5.fresh-dish") !== null, "Fresh photo cache entries must survive pruning");
  check(runtime.localStorage.getItem("cip.favorites") !== null, "Pruning must never touch favorites or history");

  // "Last pick" only uses a bare weekday while it is unambiguous.
  vm.runInContext('store.set("history", [{ id: "ramen", cuisine: "Japanese", ts: Date.now() - 9 * 86400000 }]);', runtime);
  check(!/(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/.test(runtime.recentPickHTML("food")),
    "A pick from over a week ago must not be labelled with a bare weekday");
  // "Today" and "yesterday" are calendar days, not 24-hour windows.
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  vm.runInContext(`store.set("history", [{ id: "ramen", cuisine: "Japanese", ts: ${startOfToday.getTime() - 60000} }]);`, runtime);
  check(runtime.recentPickHTML("food").includes(", yesterday"), "A pick from just before midnight is yesterday's, however early it is now");
  vm.runInContext(`store.set("history", [{ id: "ramen", cuisine: "Japanese", ts: ${Date.now()} }]);`, runtime);
  check(runtime.recentPickHTML("food").includes(", today"), "A pick made just now is today's");
  vm.runInContext('store.set("history", []);', runtime);

  // Hiding the cuisine you are filtered to must not strand Eat Out on an empty grid.
  vm.runInContext('state.cuisineFilter = "Japanese";', runtime);
  runtime.go("feed");
  runtime.openDish("ramen");
  getElement("notToday").onclick();
  check(vm.runInContext("state.cuisineFilter", runtime) === null, "Hiding the active cuisine should clear its filter");
  vm.runInContext('store.set("hidden", { date: todayKey(), cuisines: [] });', runtime);

  // Entering the at-home browser starts unfiltered.
  vm.runInContext('state.homeWorkoutFilters = { type: "core", time: "short", level: "all", equipment: "all" };', runtime);
  runtime.go("workout-home");
  check(vm.runInContext("Object.values(state.homeWorkoutFilters).every(v => v === 'all')", runtime),
    "Entering at-home workouts should reset stale filters");

  // `strength` means "covers the major muscle groups". Core work is
  // strength-kind but does not qualify, so it must not inherit either the
  // full-strength or the recovery wording.
  runtime.openExercise("core-stability", { mode: "home" });
  check(getElement("modal").innerHTML.includes("Targeted strength work"),
    "Strength-kind work that skips the major muscle groups needs its own contribution line");
  check(!getElement("modal").innerHTML.includes("does not replace aerobic or full-body strength work"),
    "core-stability must not describe itself as a recovery session");
  runtime.closeModal();

  // The at-home pool is small, so most facet pairs have no overlap. Options
  // that would empty the grid are disabled, which has to leave every
  // reachable combination populated.
  const homeMoves = context.auditData.MOVEMENTS.filter(move => move.settings.includes("home"));
  const facets = {
    type: ["all", "cardio", "strength", "core", "mobility"],
    time: ["all", "short", "standard", "long"],
    level: ["all", "beginner", "intermediate"],
    equipment: ["all", "none", "mat", "bands", "dumbbells", "chair"]
  };
  const resultCount = filters => homeMoves.filter(move => runtime.homeFilterMatch(move, filters)).length;
  const filterKey = f => `${f.type}/${f.time}/${f.level}/${f.equipment}`;
  const origin = { type: "all", time: "all", level: "all", equipment: "all" };
  const reachable = new Set([filterKey(origin)]);
  const pending = [origin];
  while (pending.length) {
    const current = pending.shift();
    for (const facet of Object.keys(facets)) {
      for (const value of facets[facet]) {
        const probe = { ...current, [facet]: value };
        if (resultCount(probe) === 0) continue; // the UI disables this option
        if (reachable.has(filterKey(probe))) continue;
        reachable.add(filterKey(probe));
        pending.push(probe);
      }
    }
  }
  check(resultCount(origin) === homeMoves.length, "The unfiltered at-home view should list every at-home workout");
  check(reachable.size >= 200, `Only ${reachable.size} at-home filter combinations remain reachable; disabling is too aggressive`);

  // Disabling an option is honest when the combination is genuinely absurd
  // (cardio with a yoga mat) and a content gap otherwise. Pin the six that
  // are real so a seventh has to be argued for rather than absorbed.
  const expectedEmptyPairs = new Set([
    "type=cardio+equipment=mat", "type=cardio+equipment=bands", "type=cardio+equipment=dumbbells",
    "type=core+equipment=dumbbells", "type=mobility+equipment=bands", "type=mobility+equipment=dumbbells"
  ]);
  const groups = Object.keys(facets);
  const emptyPairs = [];
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      for (const left of facets[groups[i]]) {
        for (const right of facets[groups[j]]) {
          if (left === "all" || right === "all") continue;
          const probe = { ...origin, [groups[i]]: left, [groups[j]]: right };
          if (resultCount(probe) === 0) emptyPairs.push(`${groups[i]}=${left}+${groups[j]}=${right}`);
        }
      }
    }
  }
  const unexpectedEmpty = emptyPairs.filter(pair => !expectedEmptyPairs.has(pair));
  check(unexpectedEmpty.length === 0,
    `At-home facet pairs with no workouts behind them: ${unexpectedEmpty.join(", ")}`);

  // The promise on each chip has to match what selecting it produces. If the
  // count and the grid ever compute the pool differently, the UI will either
  // disable a usable option or leave a dead end enabled.
  vm.runInContext(`
    var __facets = ${JSON.stringify(facets)};
    var __states = ${JSON.stringify([...reachable])};
    var __mismatches = [];
    // Run the sweep with one workout dismissed for the day, so the counts and
    // the grid have to agree about "Not this today" as well as the facets.
    store.set("hiddenExercises", { date: todayKey(), ids: ["core-stability"] });
    for (var __key of __states) {
      var __parts = __key.split("/");
      var __base = { type: __parts[0], time: __parts[1], level: __parts[2], equipment: __parts[3] };
      for (var __facet of Object.keys(__facets)) {
        for (var __value of __facets[__facet]) {
          state.homeWorkoutFilters = Object.assign({}, __base);
          var __promised = homeFilterOptionCount(__facet, __value);
          state.homeWorkoutFilters = Object.assign({}, __base, { [__facet]: __value });
          var __actual = movementPool("home").length;
          if (__promised !== __actual) {
            __mismatches.push(__key + " " + __facet + "=" + __value + ": promised " + __promised + ", got " + __actual);
          }
        }
      }
    }
    store.set("hiddenExercises", { date: todayKey(), ids: [] });
    state.homeWorkoutFilters = { type: "all", time: "all", level: "all", equipment: "all" };
    this.countMismatches = __mismatches;
  `, runtime);
  check(runtime.countMismatches.length === 0,
    `At-home option counts disagree with the filtered grid (${runtime.countMismatches.length}): ${runtime.countMismatches.slice(0, 3).join("; ")}`);

  vm.runInContext('state.homeWorkoutFilters = { type: "core", time: "all", level: "all", equipment: "all" };', runtime);
  runtime.renderWorkoutBrowser("home");
  check(getElement("app").innerHTML.includes("filter-count"), "At-home filter options need visible result counts");
  check(getElement("app").innerHTML.includes("disabled"), "Filter options that would empty the grid must be disabled");
  check(getElement("app").innerHTML.includes("is-empty"), "Disabled filter options need their styling hook");
  vm.runInContext('state.homeWorkoutFilters = { type: "all", time: "all", level: "all", equipment: "all" };', runtime);

  // One h1 per view: the top-level heading used to start at h2 everywhere
  // except the three landing pages.
  for (const view of ["home", "food", "workout", "feed", "surprise", "cook",
    "workout-home", "workout-nearby", "workout-surprise", "saved"]) {
    runtime.go(view);
    const found = (getElement("app").innerHTML.match(/<h1[ >]/g) || []).length;
    check(found === 1, `${view} view should render exactly one h1, found ${found}`);
  }
} catch (error) {
  failures.push(`View runtime smoke test: ${error.stack || error.message}`);
}

// Attribution: Wikimedia photos carry per-file licences, several of which
// require credit wherever the photo appears.
check(appSource.includes('"art-credit"') && cssSource.includes(".art-credit"),
  "Grid cards must carry a visible photo source label");
check(appSource.includes("credit &amp; licence"),
  "The detail view must link each photo to its credit and licence page");
check(html.includes("each under its own licence"),
  "The footer must state that photos carry their own licences");
check(appSource.includes("setBackgroundInert"),
  "The page behind an open dialog must be inert for screen readers");
check(html.includes('property="og:image"'), "Social previews need an og:image");

// Repository hygiene for a public project.
["LICENSE", "package.json", ".gitignore", ".github/workflows/audit.yml"].forEach(file =>
  check(fs.existsSync(path.join(root, file)), `Missing ${file}`));

if (failures.length) {
  console.error(`Audit failed (${failures.length}):`);
  failures.forEach(message => console.error(`- ${message}`));
  process.exit(1);
}

console.log(`Audit passed: ${context.auditData.DISHES.length} dishes, ${context.auditData.MOVEMENTS.length} movements, GitHub Pages shell valid.`);
