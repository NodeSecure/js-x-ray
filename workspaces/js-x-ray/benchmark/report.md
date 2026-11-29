# Benchmark Report

- **Timestamp:** 2026-11-29T04:28:39.392Z
- **Runtime:** node
- **CPU:** AMD EPYC 7763 64-Core Processor (~3.09 GHz)

| Benchmark | min | max | p25 | p50 | p75 | p99 | p999 | avg | samples | heap (avg) | gc (avg) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Small File (jscrush.js - 1.03KB) | 244.17 µs | 1.32 ms | 273.77 µs | 310.18 µs | 414.12 µs | 811.40 µs | 1.17 ms | 367.34 µs | 1893 | 275.38 KB | — |
| Small File (npm-audit.js - 1.46KB) | 613.34 µs | 1.85 ms | 676.43 µs | 721.71 µs | 1.13 ms | 1.53 ms | 1.77 ms | 868.35 µs | 802 | 412.62 KB | — |
| Small File (forbes-skimmer.js - 2.15KB) | 1.68 ms | 4.83 ms | 1.77 ms | 1.90 ms | 2.33 ms | 3.84 ms | 4.45 ms | 2.13 ms | 324 | 754.83 KB | — |
| Small File (rate-map.js - 2.21KB) | 1.55 ms | 4.18 ms | 1.62 ms | 1.72 ms | 2.11 ms | 3.74 ms | 3.93 ms | 1.96 ms | 351 | 763.93 KB | — |
| Small File (event-stream.js - 3.76KB) | 1.71 ms | 4.14 ms | 1.82 ms | 2.21 ms | 2.37 ms | 3.76 ms | 4.00 ms | 2.20 ms | 313 | 905.80 KB | — |
| Small File (modrrnize.js - 9.28KB) | 1.12 ms | 3.17 ms | 1.20 ms | 1.30 ms | 1.56 ms | 2.49 ms | 2.92 ms | 1.42 ms | 488 | 770.10 KB | — |
| Small File (smith.js - 9.28KB) | 1.11 ms | 2.93 ms | 1.19 ms | 1.26 ms | 1.52 ms | 2.27 ms | 2.77 ms | 1.38 ms | 505 | 769.23 KB | — |
| Medium File (kopiluwak.js - 15.45KB) | 2.28 ms | 5.68 ms | 2.43 ms | 2.81 ms | 2.94 ms | 4.59 ms | 4.94 ms | 2.88 ms | 239 | 1.37 MB | — |
| Large File (obfuscate.js - 89.57KB) | 83.36 ms | 94.89 ms | 86.38 ms | 92.25 ms | 93.07 ms | 93.08 ms | 93.08 ms | 90.27 ms | 9 | 31.51 MB | 14.11 ms |
| jscrush.js | 274.57 µs | 1.40 ms | 313.35 µs | 347.14 µs | 476.14 µs | 830.04 µs | 1.31 ms | 406.07 µs | 1716 | 273.07 KB | — |
| obfuscate.js | 49.81 ms | 83.82 ms | 54.15 ms | 56.10 ms | 66.63 ms | 68.33 ms | 68.33 ms | 60.23 ms | 12 | 20.60 MB | — |
