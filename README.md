# Planora

Plan a wall in 2D: place furniture, doors, TVs, speakers, outlets and finishes, and see them in a front view and a top view that stay in sync, with live dimensions and overlap checks.

Everything runs in the browser. Plans are saved locally (IndexedDB) and can be exported as JSON, PNG, SVG or printed. Interface in French and English.

## Features

- Any wall size; objects from a built-in catalog or saved as "My objects"
- Rooms: rectangle or L-shaped outline whose walls follow it, furniture placed on the floor plan (sofa, tables, bed…), doors and windows, partition walls and low walls, distances to the walls, overlap checks with wall furniture
- Drag, resize, multi-select, align, distribute, copy/paste, undo/redo
- Snapping to edges, centres and grid, with guides (hold Alt to place freely)
- Dimension chain, distances around the selected object, centre height
- Overlap and out-of-bounds checks
- Units: cm, m or inches
- Cut list for the plan's cabinets (boards, hardware) and shopping list for the rest, as CSV or printed
- Share a plan by link or QR code: it opens in 3D on any device, without account or server
- Materials at real size in 3D and augmented reality: wood, parquet, brick, tiles, concrete, marble, fabric, metal and paint, on walls, floor and furniture, with another finish for cabinet doors and drawers
- Augmented reality: see the plan's furniture at real size against your own wall (iPhone, iPad, and Android with Chrome)
- Backup of all plans and "My objects" in one file; restoring it never overwrites a plan
- Import of files saved by the original prototype (`legacy/Original.html`)

## Development

Requires Node 22+.

```sh
npm install
npm run dev          # dev server
npm run check        # typecheck + lint + format check + unit tests
npm run test:e2e     # browser tests (first run: npx playwright install chromium)
npm run build        # production build in dist/
```

## Project layout

```
src/
  domain/        pure TypeScript: model, Zod schema, geometry, collisions, layout, import
  catalog/       built-in objects, custom objects, templates
  state/         editor store (history, selection) and editing commands
  persistence/   repositories (IndexedDB, memory), autosave, file export
  features/      projects page, editor (canvas, library, inspector, export)
  ui/            shared components
  i18n/          fr.json, en.json
e2e/             Playwright tests
```

Architecture and roadmap: [docs/refactor-plan.md](docs/refactor-plan.md).

## Deploying

`npm run build` produces a static site in `dist/`. `vercel.json` (Vercel) and `public/_redirects` (Netlify) send every path to `index.html` so links like `/p/<id>` work.

**GitHub Pages** (current host): `.github/workflows/deploy.yml` runs the CI checks on every push to `main`, then builds with `--base=/<repo>/` and publishes if they pass, at `https://<owner>.github.io/<repo>/`. Pages has no rewrites, so the workflow also serves the app as `404.html`. In the repository settings, Pages must use **GitHub Actions** as its source.

Plans are stored in each visitor's browser (IndexedDB), per site address: plans made on `localhost` do not appear on the deployed site. Use **Back up** and **Import** to move them all, or **Export → JSON** for a single plan.
