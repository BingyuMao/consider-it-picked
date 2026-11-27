# Consider It Picked

Quick, useful options for everyday choices. The site currently helps with food and workouts without accounts, onboarding questions, or questionnaires.

## Use the site

Choose the **Food** or **Workout** card on the home page.

- Food includes **Cook at Home**, **Eat Out**, and **Surprise Me**.
- Workout includes **Work Out at Home**, **Work Out Nearby**, and **Surprise Me**.
- At-home workouts can be filtered by type, time, level, and equipment, with written and video guidance. Each filter option shows how many workouts it leaves; options that would empty the grid are disabled rather than leading to a dead end.
- Nearby workouts open destination-specific Maps searches such as a gym, pool, yoga studio, or dance studio.
- Use the heart beside an item name to add it to **Saved**.

Favorites, completed choices, daily dismissals, and recent activity stay in the current browser. They are used only to improve variety and relevance.

## Recommendation pipeline

1. Use the selected category and path to build an eligible set.
2. Remove anything hidden for today and apply the selected filters.
3. Gently weight time, favorites, recent choices, recovery, and variety where relevant.
4. Present a small grid of relevant food or workout choices.
5. Save history only after the user explicitly chooses or completes something.

Exercise calories are broad MET-based estimates for a reference adult weighing 70 kg / 154 lb. Food calories are broad ranges for typical servings. Both are general context rather than medical or weight-loss advice.

## Run locally

Serve the folder so the service worker and relative paths behave normally:

```bash
npm start          # python3 -m http.server 8000
```

Open `http://localhost:8000`, then run the project audit with:

```bash
npm test           # node tests/audit.js
```

The audit needs Node 18 or newer and has no dependencies. It checks the dish and
movement databases for structural problems, renders every view against a small
DOM stub to catch render-time errors, and asserts the invariants that are easy
to regress by hand: that no at-home filter combination dead-ends, that the
counts on each filter chip match the grid it produces, that every workout
opens cleanly in each setting it advertises, and that a photo is credited
wherever it appears. GitHub Actions runs it on every push and pull request.

## Deploy with GitHub Pages

This is a static site with no build step, backend, API key, or environment file.

1. Create a GitHub repository named `consider-it-picked` and push this folder to its `main` branch.
2. Open **Settings → Pages** in GitHub.
3. Choose **Deploy from a branch**, then select **main / (root)**.
4. Visit `https://BingyuMao.github.io/consider-it-picked/` after deployment finishes.

The application shell works offline after a successful visit. Photos, maps, videos, and other external searches require an internet connection.

## Privacy

There is no account, no analytics, no tracking script, and no backend. Favorites,
history, dismissals, and the cached photo list live in this browser's
`localStorage` and are never transmitted anywhere. Clearing site data removes
all of it.

Two things do leave the browser, both only as ordinary web requests:

- **Photos.** Workout photos are fixed files on Wikimedia Commons, so showing a card just loads an image from Wikimedia. Dish cards also query Wikipedia and Wikimedia Commons for a photo, which reveals to those sites that someone is looking up that dish. Dish results are cached locally for seven days to keep the traffic low.
- **Links you tap.** Maps, recipe, and video actions open Google, Apple Maps, or YouTube in a new tab, at which point their own terms and tracking apply.

## Attribution and licensing

Photos are not bundled with this repository. They are loaded at runtime from
Wikipedia and Wikimedia Commons, and each file carries its own licence — some
public domain, many CC BY or CC BY-SA, which require credit.

Workout photos are chosen by hand: each workout in `exercise-data.js` names one
reviewed Commons file (`img`), with its licence recorded beside it. Dish photos
are still picked automatically from Wikipedia and Commons by filename rules.

To respect that, every card displays a source label on the photo, and opening
any item names the specific file and links to its Wikimedia file page, where the
author and licence terms live. Because a card is a button, it cannot itself hold
a link; the label plus the linked detail view is how attribution is carried.

If you fork this project and add your own images, keep the credit path intact or
replace it with one appropriate to your sources. Note also that Wikimedia asks
API clients to identify themselves and to keep request rates modest; the request
queue and the seven-day cache in `app.js` (used for dish photos) exist for that
reason, so avoid removing them. Wikimedia also only serves certain thumbnail
widths (250, 330, 500, 960, and so on); other widths return HTTP 400, which is
why the audit checks the curated URLs.

## References

- [CDC adult physical activity guidance](https://www.cdc.gov/physical-activity-basics/adding-adults/index.html)
- [Physical Activity Guidelines for Americans](https://odphp.health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines/current-guidelines/top-10-things-know)
- [Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/)

## Known gaps

- **The health numbers are unsourced estimates.** The 122 calorie ranges and 56 MET ranges are broad and plausible, but none is individually cited. They are presented as general context, never as measurement, and every view that shows them says so. Citing the Compendium activity codes for the MET ranges is the first thing to fix.
- **Deep filter combinations are still narrow.** Thirty-five at-home workouts across four facets leave most three- and four-facet combinations resolving to one or two results. Six facet pairs have nothing behind them at all, and all six are genuinely absurd rather than missing content — cardio with a yoga mat, mobility work with dumbbells. The audit pins that list, so a seventh has to be argued for.
- **Seven workouts have no photo yet** (`noPhoto: true`): Chair Strength Circuit, Elliptical Session, Standing Core, Seated Core, 10-Minute Band Circuit, Band Anti-Rotation Core and Chair Yoga. Commons had nothing that both shows the exercise and passes review, so they keep the placeholder figure rather than a wrong picture. Several other photos are acceptable rather than ideal (Stair Walking is motion-blurred, Casual Court Sport is a beach game), and a few share a photoshoot. Replace any of them by editing `img` in `exercise-data.js`.
- **Dish photos are still chosen automatically**, using the same filename heuristics that misfired for workouts. They have not been audited, and a curated pass like the workout one is the natural next step.
- **Some dishes share a Wikipedia article** — gyoza and dumplings, for one — so they can draw the same photo. Each sets a distinct image query, which usually separates them, but not reliably. Workouts are unaffected because each has its own curated photo.

## Roadmap

- Review and source every nutrition range and activity MET range, and curate the dish photos the way the workout photos were.
- Add automated responsive-layout and service-worker checks; the audit currently covers structure, rendering, filter behaviour, and attribution.
- Add more one-answer decisions such as a short break, one useful task, a free-time activity, and weather-aware clothing suggestions.
- Keep questionnaires, mandatory accounts, chat-first interaction, and false health precision out of the default experience.

## License

[MIT](LICENSE) © Bingyu Mao. The licence covers the code and the written content
of this repository. It does not cover the Wikipedia and Wikimedia Commons photos
loaded at runtime, which remain under their own individual licences.
