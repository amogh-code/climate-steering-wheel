"""Turns the per-model warming patterns and Natural Earth shapes into the globe's data files.
usage: python build_globe.py PATTERN_DIR NATURAL_EARTH_GEOJSON_DIR OUT"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
pat, ne, out = map(Path, sys.argv[1:4])
runs = {f.stem: np.load(f) for f in sorted(pat.glob("*.npz"))}
runs = {k: v for k, v in runs.items() if v["g"] > 1.5}       # one archive copy holds the wrong years
ann, hot = (np.stack([v[k] for v in runs.values()]) for k in ("ann", "hot"))
print(len(runs), "models:", ", ".join(runs))
lat = np.radians(np.arange(-89, 90, 2.0)); w = np.cos(lat)[:, None]
print("area mean of the pattern (should be 1):", round(float((ann.mean(0) * w).sum() / (w.sum() * 180)), 3))
q = lambda a, s: np.clip(np.round(a * s), 0, 255).astype(np.uint8)
(out / "globe.bin").write_bytes(q(ann.mean(0), 64).tobytes() + q(ann.std(0), 128).tobytes() + q(hot.mean(0), 64).tobytes())
(out / "globe-models.json").write_text(json.dumps(sorted(runs)))
W, H, k = 1440, 720, 3
im = Image.new("L", (W * k, H * k), 0); d = ImageDraw.Draw(im)
for f in json.load(open(ne / "ne_50m_land.geojson"))["features"]:
    g = f["geometry"]; polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for p in polys:
        for i, ring in enumerate(p): d.polygon([((x + 180) / 360 * W * k, (90 - y) / 180 * H * k) for x, y, *_ in ring], fill=0 if i else 255)
im.resize((W, H), Image.LANCZOS).save(out / "land.png")
P = [f["properties"] | {"xy": f["geometry"]["coordinates"]} for f in json.load(open(ne / "ne_10m_populated_places_simple.geojson"))["features"]]
P = sorted((p for p in P if p["pop_max"] >= 400000 or p["featurecla"].startswith("Admin-0 capital")), key=lambda p: -p["pop_max"])
seen, places = set(), []
for p in P:
    key = (p["name"], p["adm0name"])
    if key in seen: continue
    seen.add(key); places.append([p["name"], p["adm0name"], round(p["xy"][1], 2), round(p["xy"][0], 2)])
(out / "places.json").write_text(json.dumps(places, ensure_ascii=False, separators=(",", ":")))
print(len(places), "places", [x[0] for x in places if x[1] == "India"][:12])
for n in ("Bangalore", "Bengaluru", "Delhi", "London", "Reykjavík", "Murmansk"):
    for x in places:
        if x[0] == n: i, j = int((x[2] + 90) // 2), int((x[3] % 360) // 2); print(n, "local per global degree", round(float(ann.mean(0)[i, j]), 2), "+-", round(float(ann.std(0)[i, j]), 2), "hot month", round(float(hot.mean(0)[i, j]), 2))
