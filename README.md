# Island City

An open-world driving and adventure game that runs in the browser. The main island has a city, suburb,
airport, harbour, mountain, beach and race track. A second island, home to dinosaurs, lies across the sea.
Drive, sail, fly, dive, race, take on 20 missions, rob a bank, run businesses or photograph a Tyrannosaurus.
Play as one of nine characters, or make your own: face, eyes, lips, make-up, hair, build and clothes.
No account and no download needed.

## Run it

    npm install
    npm run dev        # http://localhost:5199

`npm run build` makes the finished site in `dist/`. `npm run preview` serves that build on port 5198.

## Test it

    npm test                                             # rules, physics, AI drivers, missions, online checks
    node tools/look.mjs tools/smoke.mjs <output folder>  # plays the basics in Chrome (needs npm run dev)

Add `?debug=1` to the address to see the frame rate, draw calls and triangles.

## Put it online

1. On GitHub, create an empty repository. Do not add a README or licence there.
2. In this folder, run these commands with your own repository address:

       git init -b main
       git add .
       git commit -m "Island City 2.0"
       git remote add origin https://github.com/<your-name>/<your-repo>.git
       git push -u origin main

3. On vercel.com choose **Add New, Project**, import the repository and press **Deploy**. The settings are read
   from `vercel.json`, so nothing needs changing. Every later push to `main` updates the site.

Vercel's free Hobby plan is enough, for non-commercial use.

Leaderboards and cloud saves are optional. They stay off until the Vercel project has a `DATABASE_URL`
environment variable pointing at a Postgres database, such as a free Neon project. Add it in the Vercel
dashboard under Settings, Environment Variables, then redeploy. Never put it in a file in this folder. The tables are
created on first use. Scores are range-checked but come from the player's browser, so a determined
cheat can still post a false one.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/world` | Map layout, terrain, roads, buildings, sky, water, rooms |
| `src/physics` | Cars, boats, aircraft, submarine |
| `src/entities` | Vehicle list, characters, the player |
| `src/game` | Game loop, traffic, people, police, combat, gangs, city life, casino, missions, races |
| `src/dino` | Dino Island: layout, animals, activities |
| `src/gfx` | Materials, lighting, shadows, optional effects |
| `src/ui` | On-screen display, menus, map |
| `src/core` | Input, sound, saving, settings |
| `api` | Online functions (optional) |
| `tools` | Model baking and browser checks |

Change the map in `src/world/layout.ts`, vehicles in `src/entities/vehicleDefs.ts`, missions in
`src/game/missions.ts`, races in `src/game/raceDefs.ts`, and what the character creator offers in
`tools/people/kit.py` and `src/game/recipe.ts`.

The scripts in `tools` rebuild `public/assets` from the original model, animation and texture packs. You only need
them to add or change assets. Licences are listed in `public/CREDITS.txt`.
