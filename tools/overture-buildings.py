"""Convert an Overture Maps buildings extract for Dhaka into the small JSON that tools/osm-bake.mjs merges.

    python3 tools/overture-buildings.py data/raw/overture-dhaka-buildings.parquet data/raw/overture-dhaka.json

Keeps only footprints that did not come from OpenStreetMap (OSM's own buildings are baked from the .pbf);
those are machine-detected outlines (Microsoft, Google, Esri) that fill the blocks OSM has not mapped.
Each entry: {"s": source, "h": height m or null, "f": floors or null, "p": [lon, lat, ...]} (outer ring).
Overture data is © Overture Maps Foundation contributors, ODbL / CDLA-Permissive-2.0 by source.
"""
import json
import sys

import pyarrow.parquet as pq
import shapely

src, out = sys.argv[1], sys.argv[2]
t = pq.read_table(src, columns=["geometry", "height", "num_floors", "sources"]).to_pylist()
keep, osm, counts = [], 0, {}
for row in t:
    datasets = {s.get("dataset") for s in (row["sources"] or [])}
    if "OpenStreetMap" in datasets:
        osm += 1
        continue
    g = shapely.from_wkb(row["geometry"])
    if g.geom_type == "MultiPolygon":
        g = max(g.geoms, key=lambda x: x.area)
    if g.geom_type != "Polygon":
        continue
    ring = list(g.exterior.coords)[:-1]
    if len(ring) < 3:
        continue
    name = sorted(d for d in datasets if d)[0] if datasets - {None} else "?"
    counts[name] = counts.get(name, 0) + 1
    keep.append({
        "s": name,
        "h": round(row["height"], 1) if row["height"] else None,
        "f": row["num_floors"] or None,
        "p": [round(v, 7) for xy in ring for v in xy],
    })
with open(out, "w") as fh:
    json.dump(keep, fh, separators=(",", ":"))
print(f"{len(t)} buildings: {osm} from OSM (skipped), kept {len(keep)} {counts}")
