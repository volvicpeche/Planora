# Planora — 3D view plan

A third view, next to **Room** and **Wall**, that shows the whole room in 3D: walls with their doors and windows, partitions, wall objects and floor furniture. It follows the rules of the [refactor plan](refactor-plan.md): rules in `src/domain`, changes through `commands.ts`, lengths in cm, all text in i18n.

## Status (2026-12-23)

| Phase | Branch                | State                                                                                       |
| ----- | --------------------- | ------------------------------------------------------------------------------------------- |
| 3D1   | `feat/3d-scene-model` | Done: `buildScene` in `src/domain/scene3d.ts`, `wallPieces` in `src/domain/wallPieces.ts`   |
| 3D2   | `feat/3d-viewer`      | Done: 3D tab, lazy `View3D`, orbit, presets, hidden or see-through walls, shadows           |
| 3D3   | `feat/3d-shapes`      | Done: `src/domain/parts3d.ts` splits objects into parts; tones become materials in the view |
| 3D4   | `feat/3d-interaction` | Next                                                                                        |

Defaults taken from the open questions: the camera starts outside the room (3/4 view), and 3D editing (3D5) is decided after 3D1–3D4.

## 1. Decisions

| Topic        | Choice                                                                                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renderer     | `three` + `@react-three/fiber` v9 (the major that pairs with React 19) + `@react-three/drei` (orbit controls, edges, bounds)                                           |
| Bundle       | The 3D view is a lazy chunk (`React.lazy`): the 2D editor does not download three.js until the user opens the 3D tab                                                   |
| Scene source | A pure function `buildScene(project)` in `src/domain/scene3d.ts` turns the project into simple solids. The React side only draws them. No geometry logic in components |
| Units        | The scene stays in centimetres; one `<group scale={0.01}>` at the root shows metres to three.js (better for camera near/far and lighting)                              |
| Axes         | Plan x → 3D x, plan y → 3D z, height above the floor → 3D y. The conversion lives in one place (`scene3d.ts`) and is unit tested                                       |
| Openings     | Walls are cut into pieces around openings (rectangle splitting), not with CSG. Cheap, exact and testable                                                               |
| Scope (v1)   | Look, orbit, select. Moving objects stays in the 2D views at first; 3D dragging comes in a later phase                                                                 |
| Data         | Phases 1–4 change **no stored data**: no new `schemaVersion`. The camera and 3D options live in a view store, like the 2D viewports                                    |
| Wall-only    | Projects without a room show their single wall standing on a strip of floor (it is one segment from (0,0) to (width,0)), so the tab works for every project            |

## 2. What the 3D view shows

| Element       | Source                                                             | Drawn as                                                                                                   |
| ------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Floor         | `roomOutline(room)`                                                | Flat polygon (extruded 1 cm), light wood or grey                                                           |
| Outer walls   | `roomSegments(room)`, `room.height`, `WALL_THICKNESS`              | Prisms from the inner face outward, mitred at the corners (works for the inner corner of an L)             |
| Openings      | Wall items with `kind: 'opening'`                                  | Holes through the wall; a door leaf (slightly open) or a pane of glass (transparent) inside the hole       |
| Wall objects  | Wall items, placed with `wallPoint(seg, x, z)`, `y`, `w`, `h`, `d` | Boxes against the wall at their height; shape-specific details later (TV screen, cabinet fronts, slats)    |
| Floor objects | `room.items`, `floorItemCorners`, `h`, `rotation`                  | Boxes at first, then simple shapes per `FloorShape` (sofa = seat + back + arms, round table = cylinder, …) |
| Partitions    | `room.partitions`, `partitionCorners`, `height`                    | Prisms from floor to their height (low walls are just shorter)                                             |
| Ceiling       | —                                                                  | Not drawn (we always look from above or inside)                                                            |

Colours come from each object's `color`. Problem objects (overlaps from `findRoomProblems`) get a red outline, as in 2D.

## 3. Architecture

```
src/
  domain/
    scene3d.ts          buildScene(project) → Scene3D (pure, tested)
    scene3d.test.ts
    wallPieces.ts       split a wall rectangle around openings (pure, tested)
  features/editor/view3d/
    View3D.tsx          lazy entry: <Canvas>, lights, camera, WebGL check
    SceneMeshes.tsx     draws Scene3D solids (memoised per solid id)
    shapes/             detailed meshes per ItemShape / FloorShape (phase 3)
    cameraStore.ts      camera position, target, options (Zustand, not saved)
    CameraControls.tsx  orbit, presets, keyboard
```

**`Scene3D` (domain output)**

```ts
type Solid =
  | {
      type: 'box'
      id: string
      ref: SceneRef
      center: Vec3
      size: Vec3
      rotationY: number
      color: string
    }
  | {
      type: 'prism'
      id: string
      ref: SceneRef
      footprint: Point[]
      bottom: number
      top: number
      color: string
    }

/** What a solid belongs to, so a click can select it in the editor. */
type SceneRef =
  | { kind: 'wall'; wallId: string }
  | { kind: 'wallItem'; wallId: string; itemId: string }
  | { kind: 'floorItem'; itemId: string }
  | { kind: 'partition'; partitionId: string }

interface Scene3D {
  floor: Point[]
  solids: Solid[]
  openings: { id: string; wallId: string; itemId: string; shape: 'door' | 'window'; frame: Solid }[]
  bounds: { min: Vec3; max: Vec3 } // for "fit view"
}
```

Shape details (phase 3) are added as extra fields (`shape`, `furniture`) on the solids, so the domain still decides every position and the meshes only style them.

**Rules**

- `buildScene` runs again (with `useMemo`) whenever the project changes; it is cheap. Meshes keep their geometry until their own sizes or corners change, so editing one object does not rebuild the others.
- The canvas uses `frameloop="demand"`: it renders only when the scene or the camera changes, so an idle 3D tab costs nothing.
- If WebGL is not available, the tab shows a short message instead of crashing (inside the existing error boundary).

## 4. Camera and navigation

- **Orbit** (drei `OrbitControls`): drag to turn, right-drag or two fingers to pan, wheel or pinch to zoom. The camera cannot go under the floor.
- **Presets** in the view's toolbar: 3/4 view (default), top, and "facing wall A/B/C…" for each wall.
- **Cutaway walls:** walls between the camera and the room centre are faded or hidden (option: _hide / transparent / all walls_), so the room is always visible from outside, like a dollhouse.
- **Fit view** (existing shortcut and button) frames `scene.bounds`. The zoom buttons of the top bar move the camera closer or further.
- **Keyboard:** arrows turn, Shift+arrows pan, `+`/`−` zoom, `0` fit. The canvas has an `aria-label` and the object list stays available for keyboard users.

## 5. Phases

One branch per phase, stacked, each with `npm run check` green and merged through a PR.

| #     | Branch                | Contents                                                                                                                                                                                                                                                                   | Done when                                                                                   |
| ----- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 3D1   | `feat/3d-scene-model` | `scene3d.ts` and `wallPieces.ts`: floor, mitred walls, wall pieces around openings, wall items, floor items, partitions, bounds. Unit tests for axes, rotation, L rooms, openings at a wall's end, overlapping openings                                                    | Tests cover every room shape and corner; no UI change                                       |
| 3D2   | `feat/3d-viewer`      | Dependencies, `EditorView` gains `'3d'`, **3D** tab in `ViewSwitch`, lazy `View3D`, lights (hemisphere + one sun with soft shadows), boxes for everything, orbit, presets, cutaway walls, fit view, WebGL fallback, FR/EN texts, Playwright test (tab opens, canvas draws) | A user can open any project in 3D and look around; the 2D bundle size does not grow         |
| 3D3   | `feat/3d-shapes`      | Shapes per `FloorShape` and `ItemShape`: sofa, bed, tables, chairs, plant, lamp, rug; TV screen, speaker, outlets/switches as thin plates, door leaf, glass, slats (instanced strips), cabinet fronts from `furnitureLayout` (doors, drawers, handles)                     | The 3D view reads like the 2D drawings; every shape has a fallback box                      |
| 3D4   | `feat/3d-interaction` | Hover highlight, click selects (same `selection` as the 2D views, inspector opens), Delete/Ctrl+D work, double-click a wall opens its wall view, "focus selection", problem outlines, PNG export of the current 3D view in `ExportMenu`                                    | Selecting in 3D and editing in the inspector updates the scene live; one undo step per edit |
| 3D5   | `feat/3d-editing`     | Drag floor objects on the floor plane (raycast, same snapping and collision rules as the plan), rotate with a handle, slide wall items along their wall; `beginGesture`/`endGesture` for one undo step per drag                                                            | Moving in 3D gives the same result as moving on the plan                                    |
| later | `feat/room-finishes`  | Floor and wall finishes (colour or material per wall, floor type), maybe ceiling height per wall. **Changes stored data:** `schemaVersion` 5 and a migration in `importProject.ts`                                                                                         |                                                                                             |
| later | `feat/3d-walk`        | First-person walk at eye height (1.60 m) with WASD and touch joystick                                                                                                                                                                                                      |                                                                                             |

## 6. Tests

- **Domain (Vitest):** most of the logic. Examples: a wall item at `x = 0` on wall B starts at corner B; a 90° floor item turns its back towards +x; a door at the end of a wall leaves one piece, not a zero-width one; an L room makes 6 walls whose outer faces meet; scene bounds include partitions.
- **Components (Vitest + jsdom):** jsdom has no WebGL, so only the shell is tested (tab switching, fallback message, toolbar buttons) with `View3D`'s canvas mocked.
- **e2e (Playwright, Chromium):** headless Chromium renders WebGL in software. Open the template project, switch to 3D, check the canvas is drawn (non-empty pixels), click a known object and see the inspector.

## 7. Risks and open questions

- **Bundle size:** the lazy 3D chunk is about 260 kB gzipped (three.js plus drei's lines and controls), more than the 150 kB first guessed; the 2D editor grew by under 1 kB. If it matters, replace drei's `Edges` (fat lines) with plain `LineSegments`.
- **Wall-item depth:** outlets and switches have `d` near 0; they get a minimum thickness (as `wallItemFootprint` already does) so they are visible but not z-fighting with the wall.
- **Shapes stay inside their box**, so collisions and selection keep using `w × h × d`. Exceptions, on purpose: a bed's headboard rises 40 cm above its mattress height `h`, and handles, switches and window sills stand a few cm proud of the front.
- **Stacked/attached items** (`parentId`) are already in wall coordinates, so they need no special case.
- **Low-end devices / phones:** shadows off by default on touch devices; an option to turn them on.
- **Partitions carry no objects yet**, so the 3D view does not either; if partitions get items later, `buildScene` treats them like a wall segment.
- **Open:** should the default 3D view be from outside (dollhouse) or inside the room? Suggested: outside 3/4, with presets for inside views.
- **Open:** do we want editing in 3D (phase 3D5) or is 3D a viewer only? Suggested: ship 3D1–3D4 first and decide after using it.
