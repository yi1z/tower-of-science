# Map responsiveness and mobile reading

## What changed

React Flow now gets the known dimensions and handle positions of cards and pillars when the graph changes detail level. It can exclude offscreen nodes before mounting them. The connection layer checks the actual line segments against a padded viewport, keeps a reusable canvas for background lines during motion, and leaves selected routes, focus, count buttons and pointer targets in SVG or HTML. Full SVG drawing returns after 120 ms of rest.

A pinch that starts during a drag uses the latest camera position, including movement that has yet to reach the screen. Lifting one finger continues the drag from the other finger. The minimap uses the latest pointer coordinates on each frame and applies the final position on release. This removes the previous 250 ms animation on each move.

On a phone, tapping a map idea opens a short preview. The camera preserves zoom and only pans when the card needs room. Expanding, collapsing and closing do not move the camera or add history entries. Search on the Tower locates a result and opens its preview. Index entries, shared reading links and journeys open the reader directly.

| View | English | Simplified Chinese |
| --- | --- | --- |
| Bottom preview | [Preview](mobile-preview-en.png) | [预览](mobile-preview-zh-CN.png) |
| Article | [Reader](mobile-reader-en.png) | [正文](mobile-reader-zh-CN.png) |
| Chronological Index | [Index](mobile-index-en.png) | [索引](mobile-index-zh-CN.png) |
| Guided journey | [Journey](mobile-journey-en.png) | [导览](mobile-journey-zh-CN.png) |

## Measuring motion

The baseline was a production build of `2759ffe`. The comparison used the same content, browser, build settings and scripted gestures on the working tree. Tests ran in headless Chrome 159.0.8154.58 on Windows with GPU acceleration (NVIDIA GeForce RTX 4090). The browser reported a visible document. Its fastest sustained animation callback cadence was about 6.1 ms (roughly 165 Hz). Scheduling varied between runs, so these are local observations. Physical display refresh, touch hardware and scanout were not measured.

- Desktop used 1440 × 900. The overview shows the entire tower. The dense scene adds all connections and highlights the origins of diffusion generative models.
- Each scene used three runs of 56 mouse moves out and back, then 44 Ctrl+wheel events through both detail boundaries in both directions. These runs enabled reduced motion.
- The 390 × 844 phone used Chrome touch emulation. Each run moved two contacts apart and back over 48 steps. Chrome can coalesce touch events.
- The controls run used ordinary animation settings. Each of three rounds included 40 two-axis wheel events, 12 alternating zoom button clicks and 56 minimap pointer moves.

Each pair of times below is **median / 95th percentile in milliseconds**, pooled across three rounds. The 33 ms target applies to the 95th percentile of animation callback gaps. Input time uses Chrome's original input and frame swap timestamps for a matching latency event. Frame swap is a browser measurement and can precede completion of a deliberate animation. The sample counts exclude events with missing timestamps and duplicate wheel records. Long tasks are main-thread tasks reported by Chrome at the 50 ms threshold.

| Gesture | Frames | Gaps before | Gaps after | Inputs | Input to swap before | Input to swap after | Long tasks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Overview drag | 188 → 188 | 13.4 / 19.2 | 11.9 / 17.9 | 168 → 168 | 23.6 / 34.8 | 17.8 / 38.2 | 0 → 0 |
| Overview zoom | 297 → 298 | 13.2 / 20.5 | 11.9 / 18.0 | 132 → 132 | 36.1 / 102.9 | 35.7 / 59.6 | 9 → 0 |
| Dense drag | 245 → 266 | 12.9 / 19.8 | 11.8 / 18.0 | 168 → 168 | 27.6 / 106.4 | 26.7 / 56.4 | 0 → 0 |
| Dense zoom | 301 → 308 | 12.9 / 23.7 | 11.0 / 17.8 | 132 → 132 | 44.1 / 108.6 | 37.6 / 63.5 | 12 → 0 |
| Emulated pinch | 300 → 309 | 12.6 / 17.0 | 6.1 / 11.1 | 90 → 90 | 25.9 / 33.2 | 16.6 / 22.7 | 0 → 0 |
| Wheel pan | 260 → 252 | 11.2 / 16.8 | 12.6 / 17.4 | 8 → 6 | Inconclusive | Inconclusive | 0 → 0 |
| Zoom buttons | 1081 → 1020 | 10.8 / 17.3 | 11.8 / 17.4 | 36 → 36 | 11.1 / 21.8 | 10.8 / 22.2 | 0 → 0 |
| Minimap drag | 262 → 277 | 13.2 / 20.0 | 11.5 / 18.3 | 168 → 168 | 17.4 / 32.1 | 18.7 / 31.0 | 0 → 0 |

**Interpretation.** All eight updated 95th-percentile frame gaps were below 33 ms. A few individual frames exceeded it. The longest updated gap was 38.4 ms during dense dragging. The largest input improvements came during slow zoom transitions and dense drags. The two wheel-zoom scenes produced 21 long tasks in the baseline and zero in the updated build.

The overview drag median improved by 5.8 ms while its 95th percentile increased by 3.4 ms. Button input at the 95th percentile rose by 0.4 ms, and the median minimap input rose by 1.3 ms. A minimap frame swap can show only the beginning of the old animation. The new camera follows the pointer directly. The wheel pan completed all 120 camera changes in each build, but Chrome yielded too few complete timing records to compare input delay. Wheel and button frame gaps rose by 0.6 and 0.1 ms at the 95th percentile. The emulated pinch ran at different median frame cadences, so its apparent improvement is inconclusive for a physical phone. Repeat runs varied with the host's scheduling.

**Detail during motion.** An earlier production build found a 36.4 ms dense zoom frame gap at the 95th percentile. Skipping the paint work for invisible SVG paths brought subsequent runs under target. In an additional matched test at a 6.1 ms median cadence, dropping background arrows and dash patterns gave the same 12.2 ms dense zoom and 12.1 ms dense drag frame gaps at the 95th percentile as retaining them. This was within run-to-run variation. The shipped code keeps those cues and adapts how it draws inactive connections during motion.

**In-app benchmark.** The production zoom sweep at 1440 × 900 recorded all eight transitions over 402 frame intervals, with a 20.5 ms 95th-percentile gap. The cards, subbranches and sections runs measured 20.2, 19.7 and 19.6 ms respectively. All four runs were valid and recorded zero long tasks.

## Checks and limits

- All 79 tests passed. The production build passed TypeScript, layout, graph and bilingual content validation.
- Chrome exercised touch drags on the background, a connection, a bundle count and a collapsed pillar. Checks included adding and lifting a second contact, pointer cancellation, tapping after a drag, minimap navigation, keyboard fit, SVG endpoints, sidebar visibility and guide history restoration.
- Phone checks included 320 × 520, 320 × 560, 390 × 760, 390 × 844, 441 × 844, 568 × 320, 759 × 920 and 844 × 390. Tablet checks included 760, 768, 820 and 1024 pixel widths. Desktop included 1440 × 850 and 1440 × 900.
- At 50% zoom a fully visible card kept its position. Selecting the lower card moved the map up 114.44 CSS pixels and left zoom at 50%. Changing reader state and scrolling did not change the view. At 114% zoom in 568 × 320 landscape, the selected title fit between the ruler and the zoom buttons.
- English and Simplified Chinese checks covered search, shared URLs, learning guides and the first and last stops of all ten journeys. Checks also covered switching language, filtering, formula display, composition events and opening the last Index entry with the journey player visible.
- These are local browser checks. Physical phones, a hardware trackpad, Safari, Android browser keyboards and native input methods remain unverified. The composition check used a simulated browser event.

## Repeat locally

Run `npm test` and `npm run build`. The optional browser script requires a locally available `playwright` Node package and installed Chrome. It reads a local build from disk. For comparisons, pass the path to the other production build in place of `dist` and use the same flags and browser for both. Run one browser benchmark at a time.

```sh
node scripts/measure-motion.mjs dist
node scripts/measure-motion.mjs dist --controls
node scripts/measure-motion.mjs dist --no-trace
```

For a synthetic test, run `npm run preview`, open the printed URL with `?benchmark=1`, and expand **Local motion benchmark**. Run the fixed ranges and the zoom sweep separately. The sweep should record eight changes across sections, subbranches and cards. The panel's viewport-request delay is an estimate to the next animation callback. Discard results marked `validTiming: false`. The benchmark attaches no observers on ordinary visits.
