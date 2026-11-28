"""Real building heights for Dhaka from Google's Open Buildings 2.5D Temporal dataset (2023, CC-BY 4.0).

    python3 tools/building-heights.py data/raw/dhaka-heights.bin

Reads only the 4 m overview of the cloud-optimised GeoTIFFs covering Dhaka (HTTP range requests, a few
tens of MB per 12.5 km tile, instead of the multi-GB full files), takes the building-height band, and
resamples it onto the game's own grid (x east, z south, metres from Karwan Bazar, see tools/osm-bake.mjs)
at 4 m. Output: a 16-byte header (minX, minZ as float32, width, height as uint32) then uint16 heights in
decimetres, row by row (z), 0 where there is no building. tools/osm-bake.mjs reads it when present.

Data: Google Open Buildings 2.5D Temporal, https://sites.research.google/gr/open-buildings/temporal/
"""
import json, math, struct, sys, urllib.request, zlib
import numpy as np

BUCKET = "https://storage.googleapis.com/open-buildings-temporal-data/"
MANIFESTS = ["v1/manifests/31_EPSG_32646_2023_06_30.json", "v1/manifests/37_EPSG_32646_2023_06_30.json"]
BOX = dict(s=23.68, w=90.33, n=23.885, e=90.5)        # same box as osm-bake.mjs
LAT0, LON0 = 23.744, 90.393
KX = math.cos(math.radians(LAT0)) * 111320
KZ = 110540
CELL = 4.0
HEIGHT_BAND = 1  # bands: building_presence, building_height, building_fractional_count

def get(url, a=None, b=None):
    req = urllib.request.Request(url, headers={"Range": f"bytes={a}-{b}"} if a is not None else {})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()

def utm46(lon, lat):
    """WGS84 -> UTM zone 46N (EPSG:32646), vectorised."""
    a = 6378137.0; f = 1 / 298.257223563; k0 = 0.9996; e2 = f * (2 - f); ep2 = e2 / (1 - e2)
    la = np.radians(lat); A = np.cos(la) * (np.radians(lon) - math.radians(93))
    N = a / np.sqrt(1 - e2 * np.sin(la) ** 2); T = np.tan(la) ** 2; C = ep2 * np.cos(la) ** 2
    M = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * la - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * np.sin(2 * la)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * np.sin(4 * la) - (35 * e2**3 / 3072) * np.sin(6 * la))
    x = k0 * N * (A + (1 - T + C) * A**3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A**5 / 120) + 500000
    y = k0 * (M + N * np.tan(la) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A**4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A**6 / 720))
    return x, y

def ifds(url):
    """Directories of a classic little/big-endian TIFF: list of dicts tag -> values."""
    head = get(url, 0, 1 << 17)
    bo = "<" if head[:2] == b"II" else ">"
    assert struct.unpack(bo + "H", head[2:4])[0] == 42, "BigTIFF not handled"
    sizes = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8, 16: 8}
    fmts = {1: "B", 3: "H", 4: "I", 16: "Q"}
    off = struct.unpack(bo + "I", head[4:8])[0]
    out = []
    while off:
        if off + 2 > len(head): head = get(url, 0, off + (1 << 16))
        n = struct.unpack(bo + "H", head[off:off + 2])[0]
        d = {}
        for i in range(n):
            e = head[off + 2 + i * 12: off + 14 + i * 12]
            tag, typ, cnt = struct.unpack(bo + "HHI", e[:8])
            sz = sizes.get(typ, 1) * cnt
            if sz <= 4: raw = e[8:8 + sz]
            else:
                p = struct.unpack(bo + "I", e[8:12])[0]
                raw = head[p:p + sz] if p + sz <= len(head) else get(url, p, p + sz - 1)
            if typ in fmts: d[tag] = struct.unpack(bo + fmts[typ] * cnt, raw)
        out.append(d)
        nxt = off + 2 + n * 12
        off = struct.unpack(bo + "I", head[nxt:nxt + 4])[0]
    return out, bo

def read_band(url, d, bo, band):
    W, H, tw, th = d[256][0], d[257][0], d[322][0], d[323][0]
    assert d[259][0] == 8 and d.get(317, (1,))[0] == 3 and d[284][0] == 2, "expects deflate, float predictor, planar"
    tx, ty = -(-W // tw), -(-H // th)
    offs, cnts = d[324], d[325]
    per = tx * ty
    img = np.zeros((ty * th, tx * tw), np.float32)
    for k in range(per):
        o, c = offs[band * per + k], cnts[band * per + k]
        if not c: continue
        raw = np.frombuffer(zlib.decompress(get(url, o, o + c - 1)), np.uint8).reshape(th, tw * 4)
        raw = np.cumsum(raw, axis=1, dtype=np.uint8)              # undo horizontal byte differencing
        f = raw.reshape(th, 4, tw).transpose(0, 2, 1).copy()       # byte planes -> samples (MSB first)
        if bo == "<": f = f[:, :, ::-1].copy()
        vals = f.view(np.float32 if bo == "<" else ">f4").reshape(th, tw)
        r, cc = divmod(k, tx)
        img[r * th:(r + 1) * th, cc * tw:(cc + 1) * tw] = vals
    return img[:H, :W]

def main(out):
    xs = [utm46(lo, la) for lo in (BOX["w"], BOX["e"]) for la in (BOX["s"], BOX["n"])]
    ux0, ux1 = min(p[0] for p in xs), max(p[0] for p in xs)
    uy0, uy1 = min(p[1] for p in xs), max(p[1] for p in xs)
    tiles = []
    for m in MANIFESTS:
        man = json.loads(get(BUCKET + m))
        pre = man["uriPrefix"].replace("gs://open-buildings-temporal-data/", "")
        for ts in man["tilesets"]:
            for s in ts["sources"]:
                a = s["affineTransform"]
                x0, y1 = a["translateX"], a["translateY"]
                x1 = x0 + s["dimensions"]["width"] * a["scaleX"]; y0 = y1 + s["dimensions"]["height"] * a["scaleY"]
                if x1 > ux0 and x0 < ux1 and y1 > uy0 and y0 < uy1: tiles.append((pre + s["uris"][0], x0, y1, x1 - x0))
    tiles = sorted(set(tiles))
    # game grid
    gx0, gx1 = (BOX["w"] - LON0) * KX, (BOX["e"] - LON0) * KX
    gz0, gz1 = -(BOX["n"] - LAT0) * KZ, -(BOX["s"] - LAT0) * KZ
    W, H = int((gx1 - gx0) / CELL), int((gz1 - gz0) / CELL)
    grid = np.zeros((H, W), np.uint16)
    gx = gx0 + (np.arange(W) + 0.5) * CELL
    for n, (uri, tx0, ty1, span) in enumerate(tiles):
        url = BUCKET + uri
        dirs, bo = ifds(url)
        d = min((d for d in dirs if d[256][0] * 4 >= span / 1.01), key=lambda d: d[256][0])  # coarsest >= 4 m
        img = read_band(url, d, bo, HEIGHT_BAND)
        px = span / img.shape[1]
        for row in range(H):
            gz = gz0 + (row + 0.5) * CELL
            lat = LAT0 - gz / KZ
            lon = LON0 + gx / KX
            ux, uy = utm46(lon, np.full_like(lon, lat))
            c = ((ux - tx0) / px).astype(np.int64); r = ((ty1 - uy) / px).astype(np.int64)
            ok = (c >= 0) & (c < img.shape[1]) & (r >= 0) & (r < img.shape[0])
            if not ok.any(): continue
            v = np.nan_to_num(img[r[ok], c[ok]], nan=0.0)
            dm = np.clip(np.round(v * 10), 0, 65535).astype(np.uint16)
            grid[row, ok] = np.maximum(grid[row, ok], dm)
        print(f"tile {n + 1}/{len(tiles)} {uri.split('/')[-1]} overview {img.shape[1]}px ({px:.1f} m), max {np.nanmax(img):.1f} m", flush=True)
    with open(out, "wb") as fh:
        fh.write(struct.pack("<ffII", gx0, gz0, W, H))
        fh.write(grid.tobytes())
    nz = grid[grid > 0]
    print(f"grid {W}x{H} at {CELL} m; {nz.size} built cells, median {np.median(nz) / 10:.1f} m, p95 {np.percentile(nz, 95) / 10:.1f} m")

if __name__ == "__main__":
    main(sys.argv[1])
