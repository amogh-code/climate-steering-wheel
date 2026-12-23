# Climate steering wheel

**Turn the wheel. The road ahead is Earth's temperature.**

[Drive it](https://amogh-code.github.io/climate-steering-wheel/) · Built by Amogh Sai Krishnan · [All my cool projects](https://amogh-code.github.io/)

![The road to 2100](shots/road.jpg)

Ten climate policies on a steering wheel. A published climate model, running 841 times in your browser on every turn. Seven guess-first lessons. A planet at the end.

No server, no accounts, no AI, no build step.

## Is it right?

Press the rear-view mirror. The page runs the IPCC's five main scenarios live and shows its answers beside the published ones, misses included.

| 2081-2100, °C above 1850-1900 | IPCC AR6 best (range) | This page |
|---|---|---|
| SSP1-1.9 | 1.4 (1.0-1.8) | 1.5 |
| SSP1-2.6 | 1.8 (1.3-2.4) | 1.8 |
| SSP2-4.5 | 2.7 (2.1-3.5) | 2.6 |
| SSP3-7.0 | 3.6 (2.8-4.6) | 3.2 |
| SSP5-8.5 | 4.4 (3.3-5.7) | 4.1 |

- The climate half is a port of [FaIR 2.2](https://github.com/OMS-NetZero/FAIR) with calibration 1.4.1. It stays within 0.01 °C of the official Python code.
- The policy half is original and simple. It was tuned with published totals in view (today's policies about 2.8 °C), so agreement there is not independent proof.
- It has no countries, costs, damages or tipping points. Its carbon price is about half as strong as in En-ROADS.

## Files

| | |
|---|---|
| `js/climate.js` | emissions to temperature, 841 versions of Earth |
| `js/energy.js` | ten policies to emissions, one year at a time |
| `js/scene.js`, `js/shapes.js` | the windshield view (WebGL 2) |
| `js/wheel.js`, `js/dials.js` | the wheel and the dashboard |
| `js/lessons.js`, `js/demo.js` | the driving school and the demo |
| `js/check.js` | the live check and the limits |
| `tools/` | Python that packed the public data into `data/` |

## Run and test

```
python3 -m http.server      # then open http://localhost:8000
npm test                    # the model against the official code, the IPCC and its own lessons
npm i && npm run test:browser   # clicks through the page in Chrome
```

To publish a change, push to `main`.

## Data and thanks

FaIR (Apache 2.0), fair-calibrate, CMIP7 ScenarioMIP and RCMIP emissions, Indicators of Global Climate Change 2025 (CC BY 4.0), CMIP6 models through Pangeo (CC BY 4.0), Our World in Data (CC BY 4.0), Global Carbon Budget, Natural Earth (public domain), Overpass typeface (SIL Open Font License).

Code: MIT.

## The start page

`index.html` is the start page: what this is, how to use it, then Start. The project itself is `play.html` beside it. The start page is written by [`start/make.mjs`](https://github.com/amogh-code/amogh-code.github.io/tree/main/start) in the home page repo, so change it there. Links with a `?` or `#` skip straight to `play.html`.
