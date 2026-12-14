#!/usr/bin/env python3
"""SQM 3D · pipeline de datos (GitHub Actions).

1. Sismicidad USGS FDSN (M>=3, último año, Norte Grande) -> data/sismos.json
2. Huellas reales OpenStreetMap (Overpass) alrededor de cada faena -> data/osm_faenas.geojson

Escribe los archivos solo si el contenido cambió (el workflow hace commit solo con diferencias).
GeoIAN · Ian Arias · Análisis Geoespacial · licencia MIT
"""
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
UA = {"User-Agent": "geo-sqm/1.0 (https://github.com/ayam-arias)"}
BBOX = dict(minlatitude=-26, maxlatitude=-18, minlongitude=-72.5, maxlongitude=-66)


def write_if_changed(path: Path, obj: dict, key: str = "features") -> bool:
    old = None
    if path.exists():
        try:
            old = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            old = None
    if old is not None and old.get(key) == obj.get(key):
        print(f"= sin cambios: {path.name}")
        return False
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"✔ actualizado: {path.name} ({len(obj.get(key, []))} elementos)")
    return True


def sismos() -> None:
    start = (datetime.now(timezone.utc) - timedelta(days=365)).strftime("%Y-%m-%d")
    params = dict(format="geojson", starttime=start, minmagnitude=3, orderby="time", **BBOX)
    r = requests.get("https://earthquake.usgs.gov/fdsnws/event/1/query", params=params, headers=UA, timeout=60)
    r.raise_for_status()
    j = r.json()
    feats = []
    for f in j.get("features", []):
        p = f["properties"]
        feats.append({
            "type": "Feature",
            "id": f.get("id"),
            "properties": {"mag": p.get("mag"), "place": p.get("place"), "time": p.get("time"), "url": p.get("url")},
            "geometry": f["geometry"],
        })
    out = {"type": "FeatureCollection",
           "metadata": {"generated": datetime.now(timezone.utc).isoformat(), "fuente": "USGS FDSN Event API", "filtro": "M>=3, 365 días"},
           "features": feats}
    write_if_changed(DATA / "sismos.json", out)


def estilo(tags: dict):
    k = " ".join(f"{a}={b}" for a, b in tags.items() if a in ("building", "landuse", "man_made", "water", "natural"))
    if "building" in tags:
        c, h = "#22d3ee", 12
    elif tags.get("man_made") in ("storage_tank", "silo"):
        c, h = "#c8f3ff", 18
    elif tags.get("man_made") == "tailings_pond" or tags.get("landuse") == "landfill":
        c, h = "#a58b6f", 5
    elif "water" in tags or tags.get("natural") == "water":
        c, h = "#3fb7ff", 1.5
    elif tags.get("landuse") == "quarry":
        c, h = "#8a6a4a", 0.8
    else:
        c, h = "#ff9f43", 0.6
    try:
        if "height" in tags:
            h = float(str(tags["height"]).split()[0])
        elif "building:levels" in tags:
            h = float(tags["building:levels"]) * 3.5
    except ValueError:
        pass
    return k, c, h


def osm() -> None:
    faenas = json.loads((DATA / "faenas.json").read_text(encoding="utf-8"))["faenas"]
    feats = []
    for fa in faenas:
        rad = 14000 if fa["tipo"] == "salar" else 7000
        a = f"(around:{rad},{fa['lat']},{fa['lon']})"
        q = (f'[out:json][timeout:90];(way{a}["building"];way{a}["landuse"~"industrial|quarry|landfill"];'
             f'way{a}["man_made"~"tailings_pond|storage_tank|silo|works|pier|wastewater_plant"];'
             f'way{a}["water"];way{a}["natural"="water"];);out geom;')
        for intento in range(3):
            try:
                r = requests.post("https://overpass-api.de/api/interpreter", data={"data": q}, headers=UA, timeout=120)
                r.raise_for_status()
                els = r.json().get("elements", [])
                break
            except Exception as e:  # noqa: BLE001
                print(f"  reintento {intento + 1} {fa['id']}: {e}")
                time.sleep(15)
        else:
            els = []
        n0 = len(feats)
        for e in els:
            g = e.get("geometry") or []
            if e.get("type") != "way" or len(g) < 4:
                continue
            ring = [[round(p["lon"], 6), round(p["lat"], 6)] for p in g]
            if ring[0] != ring[-1]:
                continue
            k, c, h = estilo(e.get("tags", {}))
            feats.append({"type": "Feature",
                          "properties": {"faena": fa["id"], "k": k, "n": e.get("tags", {}).get("name", ""), "color": c, "h": h, "osm_id": e["id"]},
                          "geometry": {"type": "Polygon", "coordinates": [ring]}})
        print(f"  {fa['id']}: {len(feats) - n0} polígonos")
        time.sleep(5)
    out = {"type": "FeatureCollection",
           "metadata": {"generated": datetime.now(timezone.utc).isoformat(), "fuente": "© OpenStreetMap contributors (ODbL) vía Overpass API"},
           "features": feats}
    write_if_changed(DATA / "osm_faenas.geojson", out)


if __name__ == "__main__":
    tareas = sys.argv[1:] or ["sismos", "osm"]
    errores = 0
    for t in tareas:
        try:
            {"sismos": sismos, "osm": osm}[t]()
        except Exception as e:  # noqa: BLE001
            errores += 1
            print(f"✖ {t}: {e}")
    sys.exit(1 if errores == len(tareas) else 0)
