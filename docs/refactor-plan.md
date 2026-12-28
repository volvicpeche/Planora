# Planora — Refactor Plan

From a single-page prototype ([legacy/Original.html](../legacy/Original.html)) to a maintainable, multi-user-ready wall planning app.

## 1. Decisions

| Topic      | Choice                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| Stack      | React + TypeScript (strict) + Vite                                                                                         |
| Storage    | Local-first (IndexedDB + JSON export), behind a repository interface so a cloud backend (e.g. Supabase) can be added later |
| Scope (v1) | Any wall, any size, with objects placed from a catalog. Front view and top view stay.                                      |
| Language   | i18n from day one, French and English                                                                                      |

## Status (2026-12-20)

Phases 0–6 are implemented, one branch per phase, stacked in this order:

| Phase | Branch                      | State                                                 |
| ----- | --------------------------- | ----------------------------------------------------- |
| 0     | `chore/scaffold-vite-react` | Done                                                  |
| 1     | `feat/domain-core`          | Done                                                  |
| 2     | `feat/state-persistence`    | Done                                                  |
| 3     | `feat/editor-canvas`        | Done                                                  |
| 4     | `feat/editor-panels`        | Done                                                  |
| 5     | `feat/pro-editing`          | Done                                                  |
| 6     | `chore/release-hardening`   | Done; deployed on GitHub Pages (`chore/github-pages`) |

Follow-up branches, stacked on phase 6:

| Branch                        | Content                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `feat/attached-items`         | Objects fixed on a support (`parentId`) and re-centred when it moves or resizes  |
| `feat/furniture-configurator` | Cabinet fronts: columns, doors, shelves, drawers, base, handles; clearer drawing |
| `feat/room-generator`         | Rooms (rectangle or L) whose walls follow the outline; floor furniture on a plan |
| `feat/room-doors-partitions`  | Doors and windows added from the plan; partition walls and low walls             |

Project format is now **version 6** (`room`, optional, with `room.partitions`; optional materials and cabinet fronts). Versions 1–5 are migrated on load.

**Rooms (`feat/room-generator`)**

- `project.room` holds the generator settings (shape, width, depth, height, L cut-out and corner) and the floor objects. Projects without `room` are single walls, as before.
- The walls are derived from the outline: wall _i_ runs from corner _i_ to corner _i + 1_, clockwise, seen from inside, so a wall item at `x` sits `x` cm from corner _i_. `syncRoomWalls` runs after every change (in `applyRules`): it sets lengths and heights, adds walls, and drops extra ones while keeping ids and items in order.
- Floor objects (`FloorItem`) have a centre, a free rotation, width/depth/height. Overlaps are checked between floor objects, and against wall items when their heights overlap (a wall cabinet above a sofa is fine).
- Editor: a **Room / Wall** switch in the top bar. The room view has its own viewport, library (floor catalog), inspector and shortcuts; double-clicking a wall opens its front view. Export in the room view produces the floor plan.
- **Doors and partitions (`feat/room-doors-partitions`):** doors, French windows and windows are added from the room plan (on the selected wall, or dropped on the closest wall at a free spot) and any wall item slides along its wall on the plan. `room.partitions` are free-standing walls (end points, thickness, height up to the ceiling; low walls are shorter), with end handles, snapping to wall faces and to 45° steps, and the same overlap and distance checks as furniture. Partitions do not carry objects yet.
- **Next:** a 3D view of the whole room (React Three Fiber), planned in [3d-view-plan.md](3d-view-plan.md) as phases 3D1–3D5, one branch each.

**Saving safely (`fix/data-integrity`)**

- `ProjectRepository.save` refuses a project that does not fit the stored format, since it could never be opened again; `keepInRange` (in `applyRules`) keeps positions within its limits.
- Several tabs: a save says which stored version it is based on (`updatedAt`) and is refused when another tab saved meanwhile. The editor then offers to load the other version or to keep its own as a copy. A tab without unsaved changes loads the latest version when it gets the focus.
- Stored plans that cannot be read stay in the project list, where they can be exported or deleted.

**Backup (`feat/backup-restore`)**

- The home page saves every plan and "My objects" in one JSON file (`format: planora-backup`, with its own `version`). Plans are stored in it as they are and migrated when restored, so a change of `schemaVersion` needs nothing more.
- **Import** accepts a plan or a backup. Restoring only adds: a plan already there is skipped, and one that differs is added as a "(restored)" copy.
- A note suggests a backup when plans changed and the last one is two weeks old. The app also asks the browser for persistent storage.

**Cut and shopping lists (`feat/cut-list`)**

- `src/domain/cutList.ts` turns cabinets into boards from the same `furnitureLayout` as the drawings, in whole millimetres. Doors and drawer fronts sit flush between the sides; drawer boxes are not listed, since they depend on the runners.
- Board and back thickness are a preference of the browser, not of the plan, so the stored format is unchanged. The drawings always use 18 mm.
- Cabinets that are unticked count as bought. Openings and fixtures start unticked.

**Share by link (`feat/share-link`)**

- The whole plan is compressed into the part of the address after `#`, which is never sent to a server. `src/domain/share.ts` drops ids, dates and defaults to keep it short; the version of the stored format is kept, so old links are migrated like files.
- `/view/` shows the plan in 3D and stores nothing until the visitor saves a copy. Data from a link is limited in size and validated.
- A QR code is shown while the link is short enough to be read by a phone. This is how a plan reaches the phone for augmented reality, the next step.

**Augmented reality (`feat/augmented-reality`)**

- The 3D view has a "See it in my room" button. On a computer it shows the QR code of the shared plan, since AR needs the phone.
- `arModel.ts` builds one model for both routes, from the same `Scene3D` as the 3D view: objects only (the real walls and doors are there), in the frame of the wall the user is facing.
- iPhone and iPad: a USDZ file made on the device opens in Apple's viewer (Quick Look). It has a guide line to slide against the foot of the wall.
- Android: WebXR in Chrome. The user marks one point on the wall when the phone recognises it, or two along its foot (`src/domain/arPlacement.ts`), because phones often miss plain walls. A finger then slides the plan along the wall or up and down: furniture may hide the ends of the wall, and phones misjudge the floor by a few centimetres.
- Soft contact shadows on the floor and the wall keep objects from seeming to float. Real objects do not hide virtual ones.

**Materials (`feat/real-materials`)**

- A material is a pattern drawn in the object's own colour: `material` next to `color` on objects and partitions, `finish` on walls, `floor` on the project. Drawings, labels and lists only read the colour, so they work without knowing materials.
- `src/domain/materials.ts` lists the ready-made finishes and which objects they suit. `src/domain/patterns.ts` computes the patterns (seamless grey images at real size), so there are no pictures to download.
- The 3D view and augmented reality lay patterns at real size, the grain along each board, and make the colour lighter by as much as the pattern darkens it.
- Cabinets can have another finish for their doors and drawers (`front`, `feat/cabinet-front-finish`); without it, they follow the body.
- Links use short keys for the new fields. A short key must not be the full name of another field (`h` is a height).
- **Next:** lighting (sun through the windows, lamps at night).

**Where the build differs from this plan**

- **Linter:** oxlint (the Vite template default) instead of ESLint.
- **UI kit:** small in-house components (`src/ui`) on Tailwind instead of shadcn/ui; native `<dialog>` for modals.
- **Undo/redo:** whole-project snapshots that Immer shares structurally, instead of patches. Simpler and still cheap; one drag is one step.
- **IndexedDB:** `idb` instead of Dexie.
- **No `rotation` field:** "Rotate 90°" swaps width and height around the centre.
- **New `z` field:** distance from the wall to the item's back (e.g. TV unit in front of the slats), shown and dragged in the top view.
- **Items have a `shape`** (box, door, tv, speaker, outlet, slats…) that controls how they are drawn, next to their `kind` (furniture, opening, device, fixture, finish).
- **No "remaining width" badge:** replaced by the dimension chain above the wall and by "fill gap".
- **Extra features:** "My objects" (save any item to a personal library) and an object list for keyboard access.
- **`legacy/Original.html` is still in the repo** as a reference; delete it once you no longer need it.

## 2. Goals and non-goals

**Goals**

- Nothing tied to one room: any wall, any objects, any sizes.
- A clean split: **domain** (pure TypeScript, tested), **state**, **persistence**, **UI**.
- Everything the prototype does still works (see §8), then professional editor features: snapping, zoom/pan, multi-select, redo, autosave, export.
- A clean experience: accessible, keyboard-friendly, responsive, translated.
- Existing JSON saves from the prototype can be imported.

**Non-goals for v1**

- Rooms with several walls, 3D, real-time collaboration, user accounts. The data model leaves room for them (§4). Rooms are now done and 3D is planned ([3d-view-plan.md](3d-view-plan.md)).

## 3. Tech stack

| Concern                   | Library                                                              | Why                                                 |
| ------------------------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| Build / dev               | Vite                                                                 | Fast and standard                                   |
| UI                        | React + TypeScript strict                                            |                                                     |
| Styling                   | Tailwind (built by Vite, not the CDN) + shadcn/ui (Radix primitives) | Accessible components with a consistent look        |
| State                     | Zustand + Immer                                                      | Small, works outside React (good for drag handlers) |
| Undo/redo                 | Command/patch history in the store (Immer patches)                   | Precise control: one drag = one undo step           |
| Validation and migrations | Zod                                                                  | One schema for import, storage and future API       |
| Persistence               | IndexedDB via Dexie (or idb)                                         | Holds many projects; async; survives reloads        |
| i18n                      | react-i18next                                                        | `fr.json` / `en.json`                               |
| Routing                   | React Router                                                         | `/` project list, `/p/:id` editor                   |
| Tests                     | Vitest + Testing Library, Playwright for e2e                         |                                                     |
| Quality                   | ESLint, Prettier, `tsc --noEmit`, GitHub Actions CI                  |                                                     |
| Hosting                   | Static hosting (Vercel / Netlify / GitHub Pages)                     | No server needed for v1                             |

Rendering stays **SVG**: crisp dimension lines, easy hit-testing and styling, and it scales to hundreds of objects.

## 4. Domain model

All lengths are in **centimetres** (`number`). The model never stores screen coordinates.

```ts
type Project = {
  id: string
  name: string
  schemaVersion: number // drives migrations
  createdAt: string
  updatedAt: string
  walls: Wall[] // v1 UI edits walls[0]; array prepared for rooms
  settings: { gridCm: number; snap: boolean; showDimensions: boolean; unit: 'cm' | 'm' | 'in' }
}

type Wall = {
  id: string
  name: string
  width: number // cm
  height: number // cm
  items: Item[]
}

type Item = {
  id: string
  catalogId?: string // where it came from (optional: custom items)
  name: string
  kind: 'furniture' | 'opening' | 'device' | 'finish' | 'fixture'
  x: number // from the wall's left edge
  y: number // height of the bottom edge above the floor
  w: number
  h: number
  d: number // width, height, depth from the wall
  rotation: 0 | 90 // replaces "vertical/horizontal" speakers
  style: { fill?: string; pattern?: 'slats' | 'hatch' | null }
  collides: boolean // false for finishes such as wood slats
  locked: boolean
  zIndex: number
}
```

**Mapping from the prototype:** the "segments" laid side by side (GTL, door, bookcase, slats) become ordinary items with `x` and `y = 0`. The door is an `opening`, the slats a `finish` with `collides: false`. The "remaining/exceeding cm" badge becomes a generic **coverage** helper, and "fit the slats to the remainder" becomes a generic **fill gap** action that works on any item.

**Catalog** (`src/catalog/builtin.ts`): entries with category, i18n name key, default size, style and `collides`. It is seeded with the prototype's objects (TV, TV unit, 48.3×28.6×12.7 speaker, 3×2P+T outlet, switch, door, bookcase, electrical panel, slat panel). Users can save their own entries (stored locally).

## 5. Architecture

```
src/
  app/            routing, providers, layout shell
  domain/         PURE TS, no React, fully unit tested
    model.ts        types above
    schema.ts       Zod schemas + migrations (incl. legacy prototype JSON)
    geometry.ts     rect ops, intersection, bounds, clamping
    collisions.ts   generic overlap detection over all colliding items
    layout.ts       align, distribute, center-on, fill-gap, snap
    units.ts        cm/m/in formatting & parsing
  state/
    editorStore.ts  project + selection + view state (Zustand)
    history.ts      undo/redo with patch coalescing
    commands.ts     named actions (addItem, moveItems, resizeWall, …)
  persistence/
    ProjectRepository.ts   interface: list/get/save/delete
    indexedDbRepository.ts
    fileIO.ts              JSON import/export (Zod-validated), SVG/PNG export
  catalog/
  features/
    projects/     project list, create/rename/duplicate/delete
    editor/
      canvas/       Viewport (pan/zoom, cm↔px transform), ElevationView,
                    PlanView, ItemShape, DimensionLine, SelectionHandles,
                    SnapGuides, useDrag hook
      toolbar/      undo/redo, zoom, toggles, export
    library/      catalog sidebar (search, categories, drag to place)
    inspector/    properties of the selected item(s), wall settings
    alerts/       collisions & warnings panel (click → select item)
  ui/             shared shadcn-based components
  i18n/           fr.json, en.json, setup
legacy/Original.html   kept as reference until parity is reached
```

**Rules**

- `domain/` imports nothing from React, the store or the browser. That is what makes it testable and reusable (e.g. on a future server).
- The UI only changes state through `commands.ts`, so every change can be undone and checked.
- **One coordinate transform** (`Viewport`) converts cm to px for both views. No more `currentScale`/`dataset.originX` globals.
- No `innerHTML`. React escapes text, which closes the injection risk from imported JSON.

## 6. Planned UX

- **Layout:** top bar (project name, undo/redo, zoom, export) · left library · centre canvas (front view above, top view below, divider adjustable) · right inspector.
- **Selection:** click, shift-click, drag a box to select several. Any item can be selected, not just outlets.
- **Moving:** drag, or arrow keys (1 cm, Shift = 10 cm). Snap to grid, wall edges, and other items' edges and centres, with visible guides.
- **Editing:** inspector fields for every property, with units shown. Handles on the canvas to resize.
- **Feedback:** colliding items outlined in red. A side list of collisions; clicking one selects the items involved. Items stay inside the wall.
- **Shortcuts:** Ctrl+Z / Ctrl+Shift+Z, Del, Ctrl+C/V/D, zoom keys, Esc to deselect.
- **Saving:** autosave to IndexedDB (debounced) with a "saved" indicator; JSON export/import; SVG/PNG export and a printable sheet with dimensions.

## 7. Phases

Each phase ends with a working, tested state and a merge to `main`.

| #     | Phase                   | Contents                                                                                                                                | Done when                                                                      |
| ----- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 0     | **Scaffold**            | Vite+React+TS, Tailwind, ESLint/Prettier, Vitest, CI, i18n setup, move `Original.html` to `legacy/`                                     | CI green on an empty app                                                       |
| 1     | **Domain core**         | model, Zod schema, geometry, collisions, layout ops, units, **legacy importer**                                                         | Unit tests cover the prototype's behaviour; a prototype JSON imports correctly |
| 2     | **State & persistence** | Zustand store, commands, undo/redo with drag coalescing, IndexedDB repository, autosave, project list                                   | Create/open/rename/delete projects; reloading keeps everything                 |
| 3     | **Canvas (parity)**     | Viewport, front view, top view, item shapes (slats pattern, door swing), dimension lines, drag, selection, collision highlighting       | Everything in §8 works in the new app                                          |
| 4     | **Panels**              | Library with built-in catalog, inspector, wall settings, alerts panel, FR/EN translations                                               | A user can build a plan of any wall without touching code                      |
| 5     | **Pro features**        | snapping and guides, multi-select, align/distribute, copy/paste, resize handles, zoom/pan, SVG/PNG/print export, custom catalog entries |                                                                                |
| 6     | **Hardening & release** | Playwright e2e, accessibility pass, performance check, error boundary, onboarding/empty states, deploy                                  | Public URL; `legacy/` removed                                                  |
| later | **Cloud**               | Supabase auth + `SupabaseRepository`, sharing links (rooms with several walls are done, see Status)                                     |                                                                                |

## 8. Prototype feature checklist

| Prototype                                    | New home                                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| Wall width/height + remaining-space badge    | Wall settings in the inspector + coverage helper                                        |
| Segments (GTL, door, bookcase, slats)        | Catalog items placed at floor level                                                     |
| "TV wall → 541 cm", "fit slats to remainder" | Generic "set width" and "fill gap" actions (the 541 preset disappears)                  |
| TV unit, wall TV, "center TV on unit"        | Catalog items + generic "center on…" action                                             |
| Speakers, LCR preset, align to TV            | Speaker item + `rotation` + "align/distribute" + optional "LCR around selection" preset |
| Outlets / switches                           | Device items                                                                            |
| Drag in the front view                       | Drag in both views (front view: x/y; top view: x/depth)                                 |
| Collision banner                             | Red outlines + alerts panel, for **all** colliding items                                |
| Undo (10 steps)                              | Undo/redo, ~100 steps, one drag = one step                                              |
| Show/hide dimensions                         | View toggle                                                                             |
| JSON save/import with validation             | Zod-validated import/export + legacy format migration                                   |
| Reset                                        | "New project" / "Reset to template"                                                     |

## 9. Risks and open questions

- **Top view of tall items:** for now the top view draws each item's footprint (`x`, `w`, `d`). Items stacked at different heights overlap in it, which is expected and gets a lighter style.
- **Project templates:** offer the original living-room wall as an example template? (Suggested: yes; it makes a good demo.)
- **Units:** imperial display is cheap to add because the model stays in cm; it decides how fields parse input.
- **Licence / public repo:** decide before deploying publicly.
