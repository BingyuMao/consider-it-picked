# Consider It Picked

**Quick, useful options for everyday choices: what to eat and how to move.**

[**Open the app →**](https://bingyumao.github.io/consider-it-picked/)

Small decisions add up. Consider It Picked helps with two of the most common ones in a couple of taps: choose **Food** or **Workout** and get a short set of relevant ideas to pick from. There is no account, no quiz, and no endless scrolling.

## What you can do

**Food**

- **Cook at Home**: type the ingredients you have and see which dishes they make, with what you would still need.
- **Eat Out**: browse dishes by cuisine or mood (spicy, cozy, light, vegetarian, quick, street food), search by name, and open a Maps search for places nearby.
- **Surprise Me**: eight varied ideas that suit the time of day.

**Workout**

- **Work Out at Home**: filter by type, time, level, and equipment. Each option shows how many workouts it leaves, and links lead to written and video guides.
- **Work Out Nearby**: pick a workout, then open the right Maps search for a gym, pool, studio, or outdoor spot.
- **Surprise Me**: a varied mix from home, studios, gyms, pools, and outdoors.

**Everywhere**

- Tap the heart on any item to save it, and use "Not today" to hide something until tomorrow.
- Light and dark themes, following your device by default.
- Installable as an app on your phone or computer, and the basics work offline once you have visited.

## How it decides

Suggestions come from a hand-built collection of more than 120 dishes and 50 workouts. Choices are varied gently using the time of day, your favorites, and what you picked recently. All of that stays on your device.

Calorie figures are broad estimates: ranges for typical food servings, and for exercise a reference adult weighing 70 kg (154 lb). They are general context, not medical or weight-loss advice.

## Privacy

There are no accounts, no analytics, no tracking, and no backend. Your favorites, choices, and dismissals are stored only in your browser, and clearing the site's data removes them.

Two kinds of requests do leave your browser:

- **Photos** are loaded from Wikipedia and Wikimedia Commons. For dishes, the app asks those sites for a photo by the dish's name.
- **Links you tap** (Maps, recipe searches, videos) open Google, Apple Maps, or YouTube in a new tab, where their own terms apply.

## Run it yourself

It is a static site with no build step and no dependencies.

```bash
npm start      # serve it at http://localhost:8000
npm test       # run the built-in checks (Node 18 or newer)
```

To publish your own copy, serve the folder from any static host. On GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / root**.

## Photo credits

Photos are not stored in this repository. They come from Wikimedia Commons and Wikipedia, and each file keeps its own licence (public domain, CC BY, CC BY-SA, and similar). Every photo is labelled on its card, and opening an item shows the file name with a link to its Wikimedia page, where the author and licence are listed. If you add your own images, keep that credit in place.

## Health guidance

Activity information draws on these public sources:

- [CDC adult physical activity guidance](https://www.cdc.gov/physical-activity-basics/adding-adults/index.html)
- [Physical Activity Guidelines for Americans](https://odphp.health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines/current-guidelines/top-10-things-know)
- [Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/)

## License

[MIT](LICENSE) © Bingyu Mao. The licence covers the code and written content in this repository, not the Wikimedia photos, which keep their own licences.
