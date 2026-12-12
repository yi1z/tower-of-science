# Tower of Science

An interactive museum atlas of **643 scientific concepts**, from early counting to modern theoretical frameworks. Explore 12 science sections and 43 named subbranches, follow historical connections, and find the foundations for a topic you want to learn.

The application runs locally and builds into a static website. Its content and Latin fonts are bundled; Chinese text uses local system fonts. Opening a source citation is the only interaction that needs an external site. No account, backend, API key, or deployment is required.

**Explore the published atlas:** [Tower of Science](https://yi1z.github.io/tower-of-science/).

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://127.0.0.1:5173`.

```sh
npm run validate   # Content, graph, citations, tours, and layout integrity
npm test           # Graph, filtering, search, links, and validation tests
npm run build      # Validate, type-check, and build dist/
npm run preview    # Serve the production build locally
```

For repeatable map performance checks, open `?benchmark=1` on the local site. The panel offers three fixed zoom ranges and a sweep across sections, subbranches and cards. The [interaction report](docs/interaction-performance.md) includes browser input measurements, reproduction steps and mobile screenshots.

To check STRATA in Chrome with Playwright available locally, build with `VITE_BASE_PATH=/tower-of-science/` and run `node scripts/check-strata-motion.mjs`. This optional check uses the files in `dist/`. It tests deferred 3D loading, keyboard controls, touch navigation, route framing, browser history, graphics context loss and reduced motion.

## GitHub Pages

The [deployment workflow](.github/workflows/deploy-pages.yml) automatically publishes updates pushed to `main`. It installs the lockfile dependencies with Node.js 22, runs the tests, validates the content, type-checks the application, and builds the site before uploading only `dist/`. A separate deployment job publishes the successful build to the `github-pages` environment. Deployments are serialized; a running deployment is never canceled by a newer push.

To deploy manually, open the repository's **Actions → Deploy to GitHub Pages → Run workflow**, select **main**, and run it. To retry a failed deployment, open its workflow run and choose **Re-run failed jobs** after resolving the cause. Only `main` can publish. Under **Settings → Pages → Build and deployment**, the source must be **GitHub Actions**.

The workflow sets `VITE_BASE_PATH=/tower-of-science/` so JavaScript, styles, fonts, and the favicon resolve under the project URL. Local commands keep the relative `./` base by default. Concept, filter, and journey links use the URL hash and support refresh and browser Back/Forward on Pages without server rewrites.

## Explore

- On your first home visit, choose **Tower** for the historical timeline or **STRATA** for the map of science. Your browser remembers the choice. Switch views at any time to keep your place and change your preference. Shared links open the sender’s view and leave your preference intact.
- Choose **English** or **简体中文** in the header. The first visit follows the browser language, and manual choices are remembered. Shared links include `lang=en` or `lang=zh-CN`, which takes precedence over the saved choice. Existing links without a language remain valid.
- Search in either language, including Chinese or English concept names and contributor names. Chinese details retain the original English title and contributor names for cross-reference.
- Search for a concept, alias, or contributor. Press Ctrl/Cmd+K to focus search.
- Use the sidebar button beside the desktop logo to make room for the tower. The atlas remembers your choice and reopens the menu at its previous scroll position during the visit.
- On phones, tap an idea on the Tower to open a bottom preview at your current zoom. Choose **Read full article**, then use the down arrow to return to the preview. The book button reopens a dismissed selection. Search locates its result, while Index entries and shared reading links open the article directly.
- Open **Display** to change connections or formulas on a phone. Use the map button beside the zoom controls to open the minimap. Drag there to move directly through the tower.
- At overview zoom, each era tag shows its name and date range. Hover over a pillar with a rotated name, or focus it with the keyboard, to read the name horizontally.
- Select a concept to see its introduction, origins, contributors, limitations, and supporting references. Closing its detail panel preserves your camera position and zoom. The index also preserves the camera until you select a different concept.
- Open **Learn first** in a concept's detail panel to check off familiar topics and follow a suggested study order. Each prerequisite explains what it helps you do and links to a source. Some topics offer additional routes for particular methods. For example, [Statistical classification](https://yi1z.github.io/tower-of-science/#lang=en&concept=statistical-classification) offers routes for interpreting class probabilities and for fitting a classifier by gradient descent. Browser Back returns to the guide. Checkmarks last until you reload or close the page.
- Drag from blank space, an edge, a bundle count, or a collapsed pillar to pan. A short click still opens the relationship; dragging never opens it accidentally.
- Zoom out to see inactive subbranches, then major sections, represented by serif names and discipline symbols centered inside their existing pillars. Narrow pillars rotate their titles; they never move or become floating cards. Select a pillar to reveal its ideas without changing selection or filters. Active paths remain individual; summary bundles retain all original relationship evidence.
- Switch between **Words** and **Formulas & definitions** in the toolbar or detail panel. The 454 sourced representations include symbol explanations and assumptions. This choice is included in shared links and retained during tours and resets.
- Use **Trace origins** or **Follow influence** to highlight multiple generations. Filtered-out connecting concepts remain visible as dashed context nodes.
- Choose **Bundled**, **Focus only**, or **All connections**. Open a counted bundle (or the bundle index beside the selector) to inspect all member relationships and citations, then **Expand these connections** to see their individual paths. Selecting an idea reveals its immediate links.
- Select a connection or expand **Why they connect** in a concept panel to read its evidence.
- Navigate by era, section, or subbranch. Expand a section in the sidebar: tick checkboxes to filter, or use a branch arrow to visit its region in the current era. The sticky ruler provides the same navigation. Combine branch, discipline, standing, and relationship filters without moving cards.
- Follow **[From neural networks to Transformers](https://yi1z.github.io/tower-of-science/#lang=en&concept=neural-networks&tour=neural-networks-to-transformers&step=0)** / **[从神经网络到Transformer](https://yi1z.github.io/tower-of-science/#lang=zh-CN&concept=neural-networks&tour=neural-networks-to-transformers&step=0)** through eight stops on context, memory, encoder–decoder learning, and attention, ending with the original 2017 architecture.
- Use **Index** for a chronological reading view or **Pillars** for ideas with many descendants.
- Open **Journeys** to search 58 guided paths by level, category, keywords and reading time. Each of eight categories has two sets of middle school, high school and advanced stories alongside ten longer journeys. The first 34 journeys retain all 317 stop addresses. Previews list every matching lab in stop order. Reading time estimates cover the narration and a brief pause at each stop. Open **Full article** for optional reading. Choose the title above a stop to return to the filtered library.
- In STRATA, choose a field, a branch and then an idea. The 12 fields keep their positions as the camera moves. Drag to pan and scroll or pinch to zoom. The angle adjusts automatically. With the map focused, use the arrow keys, **+**, **−** and **Home** to pan, zoom and reset.
- Select **Fit connections** to see counts for all linked fields, then **Focus idea** to return. **Network** shows nearby routes and **Direct** isolates immediate links. Choose a field count to browse its connections. Inspect a route to frame both names, the direction arrow and the evidence. **Follow** opens the other idea. Browser Back restores the preview. Switching views preserves the exact links you selected.
- Open **Labs** from Tower’s **Journeys** window or STRATA’s navigation to browse all 24 experiments. Select **Pause** in Tower or **Show on map** in STRATA during a journey, then **Resume journey** to return to the same stop. You can also resume after visiting a lab. Your predictions stay private during a view switch and clear when you close or reload the experiment.
- STRATA’s **Settings and help** includes the field guide and motion controls. Reduced motion applies across STRATA when requested by your system or disabled in settings.
- When you advance a journey, the amber trace follows the new segment and the marker settles on the next stop.
- Try 24 experiments, three per category. The 16 newest labs offer an optional prediction before you adjust the controls. Predictions stay local. Shared settings include the journey and stop, plus the random seed and trial count for dice rolls. **Share** copies the current URL with the exact controls. **Reset** restores the experiment defaults. The diagrams and numerical results use simplified teaching models.
- Copy a view’s browser address to preserve its selected concept, tour step, filters, connection mode, and content display mode. Browser Back and Forward restore these selections.
- Read **About the atlas** for dating conventions, source policy, relationship definitions, and limits of coverage.

## Architecture

React and TypeScript render the application; React Flow supplies the graph viewport and interactions. `src/graph.ts` computes deterministic chronological positions and graph indexes. Shared historical periods form floors. Each era reserves separate subbranch regions sized for their busiest floor. Cards are centered within those cells, and era bounds are centered overall. Growing science sections join across era gaps. Individual routes use empty floor gutters and fan their ports to avoid unrelated cards. Bundle membership and routes are precomputed separately from the authoritative historical graph. `src/overview.ts` maps summaries onto fixed pillar bounds with zoom hysteresis and cached gutter routes. One SVG layer draws connections and culls by actual route segments, eliminating invisible anchor nodes. `src/viewport.ts` updates caption transforms without rerendering the graph. During gestures, `src/MotionConnections.tsx` caches inactive connection ink in an overscanned canvas; selected paths remain SVG, and all interactive SVG paths return after 120 ms of rest. The minimap separates static artwork from its camera indicator. `src/interaction.ts` and `src/useEdgePan.ts` distinguish explicit camera navigation and click/drag gestures. `src/state.ts` encodes view state in the URL hash. No force simulation or layout recalculation occurs while filtering or switching content display.

Content lives in ten JSON collections in the versioned atlas under `src/data/`, with separate tour and versioned branch catalogs. Bilingual learning guides in `src/data/learning-guides/` refer to the same stable concept IDs. `src/learning.ts` resolves the essential prerequisites in study order and includes method-specific prerequisites when the reader opens that route. Historical chronology and pillar rankings use the historical connections. The atlas metadata records its edition and editorial review date.

`src/i18n/` holds interface messages, localized taxonomy, language preference handling, and presentation composition. The Simplified Chinese edition covers all 643 concepts and learning guides, 1,125 historical relationship explanations, and 58 journeys with 509 stops. Both languages share the same IDs, source records, dates used for ordering, graph geometry, and traversal. The static build includes the translations. Validation rejects missing entries and stale review digests.

The two maps use the same concept and relationship data. `src/strataMap.ts` places 643 ideas in 43 topic regions with a consistent orientation across screen sizes. `src/strataTerrain.ts` and `src/FieldEmblem.tsx` draw each field’s terrain and symbol. `src/strataRoutes.ts` groups distant connections on crowded maps. The STRATA interface and experiment panels load on demand. The experiment control order and units in `src/experiments.ts` are part of the shared URL format. Keep them stable when editing a model.

The atlas uses a shared perspective projection in `src/strataCamera.ts` for terrain, markers and routes. `src/strataAtlas.ts` fits the selection to the space beside or above the reading panel. Pan, zoom and tilt stay local to the map and leave shared links unchanged.

`src/useAtlasTerrain.ts` supplies the same elevation samples to the shaded canvas and the optional Three.js renderer in `src/atlasRelief.ts`. If WebGL 2 is unavailable or interrupted, the canvas keeps the atlas interactive. Journey library previews still use `src/useRelief.ts`, with 3D available for previews at least 560 pixels wide and 200 pixels tall. Journey stops, smaller previews and article maps use the shaded canvas. Keep the separate Three.js bundle in `vite.config.ts` so that Tower and the chooser can load independently.

Home reads `tower-of-science.view` from local storage when available. New links include `view=tower`, `view=list` (Tower’s index) or `view=strata`. Older content links without a view open in Tower. The optional `screen` parameter accepts `index`, `pillars`, `labs`, `about` or `map`. Setting `screen=map` during a journey keeps its stop available to resume. Both views use the same journey, article and experiment IDs. For example, `#lang=en&view=strata&screen=labs&concept=pinhole&experiment=pinhole&settings=31,2` opens a 0.31 mm pinhole with the sailboat scene.

The visual design uses locally packaged DM Sans and Libre Caslon Display, Chinese system font fallbacks, CSS, and SVG. Font licenses are included with their npm packages. React Flow attribution remains visible.

## Editorial boundaries

This is an introductory, source-linked synthesis, not an exhaustive history or a specialist-reviewed scholarly edition. Approximate dates select milestones for navigation. Similar ideas do not establish historical transmission. Conceptual edges explicitly identify editorial inferences. Open and speculative proposals are distinguished from established frameworks; obsolete models remain for historical context.

Source records include original papers, scholarly histories, official scientific institutions, and textbooks. Some publishers restrict full text; their public abstracts or publication records support bibliographic milestones. Automated validation checks reference integrity and graph structure, not the truth of every claim. Continued specialist review is valuable.

The Chinese edition uses machine-assisted translation with an editorial pass for terminology, summaries, date conventions, interface text, and journey narration. It has not received independent specialist translation review. Bibliographic titles, publishers, URLs, and citations retain their original form. Mathematical notation is preserved; explanatory prose and prose definitions are translated.

See [Content authoring](docs/content-authoring.md) to add or revise an entry.

See [Verification notes and preview images](docs/verification.md) for the checks completed on this edition.

## Local motion benchmark

Open the production preview with `?benchmark=1`, expand **Local motion benchmark**, and run it with the browser foregrounded. The opt-in panel measures the same pan/zoom sequence at card, subbranch, and section scales. It reports frame intervals, long tasks, and application/summary/route/node-array/component render counts. Repeat with each connection mode and a selected concept. `validTiming: false` flags insufficient samples or one-second browser throttling; those runs are not evidence of a frame-rate target. No observers run in normal sessions.
