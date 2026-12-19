#!/usr/bin/env python3
"""
Paso 1 — Descarga textos oficiales de CIMA (AEMPS) para una lista de principios activos.

Qué baja (solo lo relevante para "cómo tomarlo" y "qué evitar"):
  - Ficha técnica  4.2 (posología y forma de administración) y 4.5 (interacciones)
  - Prospecto      2 (incluye "toma con alimentos, bebidas y alcohol") y 3 (cómo tomar)

Uso:
  pip install requests beautifulsoup4
  python cima_fetch.py --ingredients ingredients_es.txt --db drugfood.db --max-per-ingredient 2
  python cima_fetch.py --ingredients ingredients_es.txt --dry-run     # solo muestra qué medicamentos elegiría

Notas:
  - Educado con el servidor: pausa entre llamadas, reintentos y caché en disco (./cache).
  - Los textos se guardan tal cual (limpiados a texto plano) con su URL de origen y fecha.
  - Revisa las condiciones de reutilización de la información de CIMA/AEMPS antes de uso comercial.
"""
import argparse
import hashlib
import json
import re
import sqlite3
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests
from bs4 import BeautifulSoup

BASE = "https://cima.aemps.es/cima/rest"
HTML_BASE = "https://cima.aemps.es/cima/dochtml"
DOC_TYPE = {"ft": 1, "p": 2}  # 1 = ficha técnica, 2 = prospecto
SECTIONS = {"ft": ["4.2", "4.5"], "p": ["2", "3"]}
UA = "NutriMM-research/0.1 (contacto: tu-correo@ejemplo.com)"  # <- pon tu correo real


class Client:
    def __init__(self, cache_dir="cache", pause=0.6):
        self.s = requests.Session()
        self.s.headers.update({"User-Agent": UA, "Accept": "application/json"})
        self.cache = Path(cache_dir)
        self.cache.mkdir(exist_ok=True)
        self.pause = pause

    def get_json(self, path, params=None):
        key = hashlib.sha1(f"{path}|{sorted((params or {}).items())}".encode()).hexdigest()
        cf = self.cache / f"{key}.json"
        if cf.exists():
            return json.loads(cf.read_text(encoding="utf-8"))
        url = f"{BASE}/{path}"
        for attempt in range(4):
            try:
                r = self.s.get(url, params=params, timeout=30)
                if r.status_code == 204 or not r.content:
                    data = None
                    break
                if r.status_code == 200:
                    data = r.json()
                    break
                if r.status_code in (429, 500, 502, 503, 504):
                    time.sleep(2 ** attempt)
                    continue
                r.raise_for_status()
            except (requests.RequestException, ValueError):
                if attempt == 3:
                    raise
                time.sleep(2 ** attempt)
        else:
            raise RuntimeError(f"Sin respuesta válida: {url} {params}")
        cf.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        time.sleep(self.pause)
        return data


def html_to_text(html):
    soup = BeautifulSoup(html or "", "html.parser")
    for br in soup.find_all("br"):
        br.replace_with("\n")
    for tag in soup.find_all(["p", "li", "tr", "h1", "h2", "h3", "h4"]):
        tag.append("\n")
    text = soup.get_text()
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text)
    return text.strip()


def search_medicines(client, ingredient, max_results):
    """Busca medicamentos comercializados por principio activo; prefiere monocomponentes."""
    found = []
    for params in ({"practiv1": ingredient, "comerc": 1}, {"nombre": ingredient, "comerc": 1}):
        page = 1
        while True:
            data = client.get_json("medicamentos", {**params, "pagina": page})
            rows = (data or {}).get("resultados") or []
            found.extend(rows)
            total = (data or {}).get("totalFilas", 0)
            if not rows or len(found) >= total or len(found) >= 60:
                break
            page += 1
        if found:
            break

    def mono(m):
        pa = (m.get("pactivos") or "")
        return not re.search(r"[,/;]| y ", pa.lower())

    found.sort(key=lambda m: (not mono(m), not m.get("generico", False)))
    return [m for m in found if mono(m)][:max_results] or found[:max_results]


def fetch_sections(client, nregistro, kind, sections):
    out = {}
    for sec in sections:
        data = client.get_json(
            f"docSegmentado/contenido/{DOC_TYPE[kind]}", {"nregistro": nregistro, "seccion": sec}
        )
        if not data:
            continue
        items = data if isinstance(data, list) else [data]
        html = "\n".join((i.get("contenido") or "") for i in items if isinstance(i, dict))
        text = html_to_text(html)
        if text:
            out[sec] = text
    return out


def init_db(path):
    db = sqlite3.connect(path)
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS medicines(
          nregistro TEXT PRIMARY KEY, nombre TEXT, pactivos TEXT, ingredient_query TEXT, fetched_at TEXT);
        CREATE TABLE IF NOT EXISTS raw_sections(
          nregistro TEXT, doc_kind TEXT, seccion TEXT, text TEXT, source_url TEXT, fetched_at TEXT,
          PRIMARY KEY(nregistro, doc_kind, seccion));
        """
    )
    return db


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ingredients", required=True, help="archivo con un principio activo por línea")
    ap.add_argument("--db", default="drugfood.db")
    ap.add_argument("--max-per-ingredient", type=int, default=2)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--cache-dir", default="cache")
    args = ap.parse_args()

    names = [l.strip() for l in Path(args.ingredients).read_text(encoding="utf-8").splitlines()
             if l.strip() and not l.startswith("#")]
    client = Client(args.cache_dir)
    db = None if args.dry_run else init_db(args.db)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    misses = []

    for name in names:
        meds = search_medicines(client, name, args.max_per_ingredient)
        if not meds:
            misses.append(name)
            print(f"✗ {name}: sin resultados")
            continue
        print(f"✓ {name}: " + " | ".join(f"{m.get('nombre')} [{m.get('nregistro')}]" for m in meds))
        if args.dry_run:
            continue
        for m in meds:
            nreg = str(m["nregistro"])
            db.execute("INSERT OR REPLACE INTO medicines VALUES (?,?,?,?,?)",
                       (nreg, m.get("nombre"), m.get("pactivos"), name, now))
            for kind, secs in SECTIONS.items():
                got = fetch_sections(client, nreg, kind, secs)
                url = (f"{HTML_BASE}/ft/{nreg}/FichaTecnica.html" if kind == "ft"
                       else f"{HTML_BASE}/p/{nreg}/Prospecto.html")
                for sec, text in got.items():
                    db.execute("INSERT OR REPLACE INTO raw_sections VALUES (?,?,?,?,?,?)",
                               (nreg, kind, sec, text, url, now))
            db.commit()

    if misses:
        print("\nSin resultados (revisa el nombre tal como lo escribe CIMA):", ", ".join(misses))


if __name__ == "__main__":
    sys.exit(main())
