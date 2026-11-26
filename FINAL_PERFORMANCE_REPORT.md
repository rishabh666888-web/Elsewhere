# Rendering performance
## Release finding
Mobile Reality Shift averaged 15.1 FPS on the candidate and 22.7 FPS on the updated application. The updated desktop Auto shift averaged 4.3 FPS and greenhouse pointer movement averaged 10.8 FPS. The 60 FPS target remains open. One run per build on a shared CPU is insufficient to attribute the differences to the edits.
## Method
Production Next.js, Linux x86-64, Intel Xeon Platinum 8370C, Chromium headless shell 153.0.8010.0, software rendering. The repository benchmark drove identical desktop 1440 × 900 and emulated mobile 390 × 844 viewports, three world shifts, pan and zoom. Frame intervals are measured using requestAnimationFrame. Other verification jobs shared the host. Captures and benchmarks preceded the final Escape and action-menu fixes. The available evidence does not establish physical-device performance.

| Interaction | Candidate FPS | Updated FPS | Candidate p95 ms | Updated p95 ms | Long tasks before / after |
|---|---:|---:|---:|---:|---:|
| Homepage idle | 9.4 | 8.3 | 183.3 | 266.7 | 0 / 0 |
| Homepage scroll | 16.7 | 8.4 | 200 | 383.3 | 27 / 28 |
| Auto Atlas idle | 17.6 | 3.4 | 100 | 1116.6 | 0 / 1 |
| Auto Atlas pan | 9.6 | 9 | 233.3 | 216.6 | 3 / 6 |
| Auto Atlas zoom | 3.5 | 5.7 | 850 | 416.6 | 19 / 2 |
| Auto Atlas shift | 5.5 | 4.3 | 433.3 | 650 | 8 / 11 |
| High Atlas idle | 15.3 | 13.1 | 116.7 | 233.3 | 0 / 0 |
| High Atlas pan | 7.8 | 12.8 | 333.3 | 200 | 5 / 1 |
| High Atlas zoom | 6.3 | 9.4 | 499.9 | 216.6 | 3 / 1 |
| High Atlas shift | 5.2 | 7.8 | 733.2 | 350 | 11 / 9 |
| Balanced Atlas idle | 10.3 | 15.8 | 266.7 | 133.3 | 0 / 1 |
| Balanced Atlas pan | 7.3 | 6.4 | 466.6 | 533.4 | 4 / 5 |
| Balanced Atlas zoom | 5 | 4 | 666.6 | 600.1 | 8 / 7 |
| Balanced Atlas shift | 4.5 | 6.7 | 516.7 | 416.7 | 9 / 8 |
| Low Atlas idle | 54.6 | 51.7 | 33.3 | 33.4 | 0 / 0 |
| Low Atlas pan | 9 | 14.7 | 383.3 | 116.8 | 6 / 0 |
| Low Atlas zoom | 12.1 | 17 | 300 | 200 | 6 / 2 |
| Low Atlas shift | 9.9 | 10.5 | 383.2 | 333.3 | 4 / 6 |
| Greenhouse pointer movement | 12.3 | 10.8 | 133.4 | 166.6 | 2 / 1 |
| Mobile Atlas idle | 30.8 | 44.7 | 66.7 | 49.9 | 1 / 1 |
| Mobile Atlas shift | 15.1 | 22.7 | 133.4 | 100.1 | 6 / 10 |
## Loading and memory
- Candidate: homepage LCP 1928 ms, FCP 1180 ms, load 1196 ms, CLS 0, 250 KiB transferred JS.
- Updated: homepage LCP 1964 ms, FCP 804 ms, load 864 ms, CLS 0, 250 KiB transferred JS.
- Separate 2.4-second desktop samples for the recovered artifact measured 27 → 44 FPS (p95 100 → 49.9 ms). The populated evidence board measured 42 → 56 FPS (p95 50.1 → 33.3 ms).
- The raw JSON files in benchmarks/bench-e2e-before.json and benchmarks/bench-e2e-after.json include average, median, p95, maximum interval, long tasks, blocking time and sampled heap. Short start/end heap observations cannot certify leak-free sustained play.
## Implemented changes
Inactive portal motifs pause. Low-quality gameplay disables looping SVG object and hotspot animations. New environment details use static vector geometry and existing server state. No new continuous JavaScript animation loop is required. Physical GPU profiling and field Web Vitals remain outstanding.
