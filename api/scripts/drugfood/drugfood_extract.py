#!/usr/bin/env python3
"""
Paso 2 — Extrae "cómo tomarlo / qué evitar / qué separar" de los textos de CIMA con un LLM,
VERIFICA que cada cita sea literal, y prepara el material para revisión de un profesional.

Flujo:
  python drugfood_extract.py extract --db drugfood.db [--model gemini-2.5-flash] [--products 1]
  python drugfood_extract.py export-review --db drugfood.db --out revision.csv
        (el farmacéutico/nutricionista llena la columna 'decision': approved | rejected)
  python drugfood_extract.py import-review --db drugfood.db --csv revision.csv --reviewer "Nombre Apellido"
  python drugfood_extract.py export-approved --db drugfood.db --out drug_food_approved.json

Requisitos: pip install pydantic google-genai   y   export GEMINI_API_KEY=...

Regla de oro: solo se publica lo que (a) tiene cita literal verificada en el texto oficial y
(b) fue aprobado por una persona. Lo demás no sale a la app.
"""
import argparse
import csv
import json
import re
import sqlite3
import sys
import unicodedata
from datetime import datetime, timezone
from typing import Callable, Literal, Optional

from pydantic import BaseModel

Category = Literal["alimento", "bebida", "alcohol", "suplemento", "medicamento", "otro"]


class AvoidItem(BaseModel):
    item: str
    category: Category
    effect: str
    quote: str


class SeparateItem(BaseModel):
    item: str
    category: Category
    hours: Optional[float] = None
    quote: str


class PositiveItem(BaseModel):
    item: str
    reason: str
    quote: str


class NoteItem(BaseModel):
    text: str
    quote: str


class Guidance(BaseModel):
    take_with: Literal["con_comida", "en_ayunas", "con_o_sin_comida", "no_especificado"]
    take_with_quote: Optional[str] = None
    timing_note: Optional[str] = None
    timing_quote: Optional[str] = None
    avoid: list[AvoidItem] = []
    separate_from: list[SeparateItem] = []
    positive_pairings: list[PositiveItem] = []
    notes: list[NoteItem] = []


SYSTEM_PROMPT = """Eres un extractor de información farmacéutica. Recibes fragmentos oficiales de la \
ficha técnica y del prospecto de un medicamento (AEMPS/CIMA). Tu única tarea es transcribir de forma \
estructurada lo que esos textos dicen sobre la relación del medicamento con ALIMENTOS, BEBIDAS, ALCOHOL, \
SUPLEMENTOS y MINERALES, y sobre el MOMENTO de la toma respecto a las comidas.

REGLAS ESTRICTAS
1. Usa SOLO el texto proporcionado. No uses conocimiento propio ni completes lo que falte.
2. Cada elemento DEBE incluir "quote": una cita COPIADA LITERALMENTE del texto (máx. 300 caracteres), \
sin cambiar palabras, tildes ni puntuación. Si no puedes citarlo literalmente, NO lo incluyas.
3. "take_with": "con_comida", "en_ayunas" o "con_o_sin_comida" solo si el texto lo afirma de forma \
explícita; en cualquier otro caso "no_especificado" y take_with_quote = null.
4. "avoid": alimentos/bebidas/alcohol/suplementos que el texto indica evitar o que alteran el efecto \
(p. ej. pomelo, alcohol, lácteos). "separate_from": lo que debe tomarse con separación temporal; indica \
"hours" solo si el texto da un número concreto.
5. "positive_pairings": SOLO si el texto recomienda explícitamente tomarlo junto con algo para mejorar \
su absorción, efecto o tolerancia. Si no, lista vacía. No inventes recomendaciones.
6. Interacciones puramente medicamento–medicamento que no involucren alimentos, bebidas, alcohol, \
suplementos, minerales o antiácidos NO se incluyen.
7. No des consejos, no reformules con tus palabras en "quote", no añadas advertencias propias.
8. "effect"/"reason"/"text" deben ser un resumen breve y fiel de la cita (máx. 25 palabras).
9. Si el texto no contiene nada relevante, devuelve take_with="no_especificado" y listas vacías.
Responde únicamente con JSON válido según el esquema."""


# ---------------------------------------------------------------- verificación de citas
def norm(s):
    s = unicodedata.normalize("NFKC", s or "").lower()
    s = s.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    s = s.replace("\u2013", "-").replace("\u2014", "-").replace("«", '"').replace("»", '"')
    return re.sub(r"\s+", " ", s).strip()


def quote_in_text(quote, text_norm):
    """Verdadero si la cita aparece literalmente (los '...' separan fragmentos que deben aparecer)."""
    q = norm(quote)
    if not q:
        return False
    frags = [f.strip(" .,;:") for f in re.split(r"\.\.\.|…", q) if len(f.strip(" .,;:")) >= 12]
    if not frags:
        return False
    return all(f in text_norm for f in frags)


def locate(quote, sections):
    q = norm(quote)
    first = next((f.strip(" .,;:") for f in re.split(r"\.\.\.|…", q) if len(f.strip(" .,;:")) >= 12), q)
    for s in sections:
        if first in norm(s["text"]):
            kind = "FT" if s["doc_kind"] == "ft" else "Prospecto"
            return f"{kind} {s['seccion']} (nº reg. {s['nregistro']})"
    return None


def verify(raw, sections):
    """Devuelve (guidance_dict_verificado, issues). Descarta lo que no tenga cita literal."""
    g = Guidance.model_validate(raw)
    big = norm(" ".join(s["text"] for s in sections))
    issues = []
    out = g.model_dump()

    if out["take_with"] != "no_especificado":
        if not out["take_with_quote"] or not quote_in_text(out["take_with_quote"], big):
            issues.append(f"take_with='{out['take_with']}' descartado: cita no literal")
            out["take_with"], out["take_with_quote"] = "no_especificado", None
        else:
            out["take_with_source"] = locate(out["take_with_quote"], sections)
    if out.get("timing_note") and not (out.get("timing_quote") and quote_in_text(out["timing_quote"], big)):
        issues.append("timing_note descartado: cita no literal")
        out["timing_note"] = out["timing_quote"] = None

    for key in ("avoid", "separate_from", "positive_pairings", "notes"):
        kept = []
        for it in out[key]:
            if quote_in_text(it["quote"], big):
                it["source"] = locate(it["quote"], sections)
                kept.append(it)
            else:
                label = it.get("item") or it.get("text")
                issues.append(f"{key}: '{label}' descartado: cita no literal")
        out[key] = kept
    return out, issues


# ---------------------------------------------------------------- modelo
def gemini_model_fn(model):
    from google import genai
    from google.genai import types

    client = genai.Client()  # usa GEMINI_API_KEY / GOOGLE_API_KEY

    def fn(system, user):
        r = client.models.generate_content(
            model=model,
            contents=user,
            config=types.GenerateContentConfig(
                system_instruction=system, temperature=0,
                response_mime_type="application/json", response_schema=Guidance),
        )
        return json.loads(r.text)

    return fn


# ---------------------------------------------------------------- base de datos
def init_tables(db):
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS drug_food_guidance(
          active_ingredient TEXT PRIMARY KEY,
          take_with TEXT, take_with_quote TEXT, take_with_source TEXT,
          timing_note TEXT, timing_quote TEXT,
          avoid_json TEXT, separate_json TEXT, positive_json TEXT, notes_json TEXT,
          sources_json TEXT, issues_json TEXT, model TEXT, extracted_at TEXT,
          review_status TEXT DEFAULT 'pending', reviewed_by TEXT, reviewed_at TEXT, review_comment TEXT);
        """
    )


def load_sections(db, ingredient, n_products):
    meds = [r[0] for r in db.execute(
        "SELECT nregistro FROM medicines WHERE ingredient_query=? ORDER BY rowid", (ingredient,))]
    secs = []
    for nreg in meds[:n_products]:
        for kind, sec, text, url in db.execute(
                "SELECT doc_kind, seccion, text, source_url FROM raw_sections WHERE nregistro=? "
                "ORDER BY doc_kind, seccion", (nreg,)):
            secs.append({"nregistro": nreg, "doc_kind": kind, "seccion": sec, "text": text, "url": url})
    return secs


def build_user_text(ingredient, sections):
    parts = [f"Principio activo: {ingredient}\n"]
    for s in sections:
        kind = "FICHA TÉCNICA" if s["doc_kind"] == "ft" else "PROSPECTO"
        parts.append(f"### {kind} · sección {s['seccion']} · nº registro {s['nregistro']}\n{s['text']}\n")
    return "\n".join(parts)


def cmd_extract(a, model_fn=None):
    db = sqlite3.connect(a.db)
    init_tables(db)
    model_fn = model_fn or gemini_model_fn(a.model)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    ingredients = [r[0] for r in db.execute("SELECT DISTINCT ingredient_query FROM medicines ORDER BY 1")]
    for ing in ingredients:
        row = db.execute("SELECT review_status FROM drug_food_guidance WHERE active_ingredient=?", (ing,)).fetchone()
        if row and row[0] == "approved" and not a.force:
            print(f"= {ing}: ya aprobado, se omite (usa --force para reextraer)")
            continue
        sections = load_sections(db, ing, a.products)
        if not sections:
            print(f"✗ {ing}: sin textos descargados")
            continue
        try:
            raw = model_fn(SYSTEM_PROMPT, build_user_text(ing, sections))
            g, issues = verify(raw, sections)
        except Exception as e:  # respuesta inválida, error de red, etc.
            print(f"✗ {ing}: error de extracción: {e}")
            continue
        sources = sorted({(s["url"]) for s in sections})
        db.execute(
            """INSERT OR REPLACE INTO drug_food_guidance
               (active_ingredient,take_with,take_with_quote,take_with_source,timing_note,timing_quote,
                avoid_json,separate_json,positive_json,notes_json,sources_json,issues_json,model,extracted_at,
                review_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')""",
            (ing, g["take_with"], g["take_with_quote"], g.get("take_with_source"),
             g["timing_note"], g["timing_quote"],
             json.dumps(g["avoid"], ensure_ascii=False), json.dumps(g["separate_from"], ensure_ascii=False),
             json.dumps(g["positive_pairings"], ensure_ascii=False), json.dumps(g["notes"], ensure_ascii=False),
             json.dumps(sources), json.dumps(issues, ensure_ascii=False), a.model, now))
        db.commit()
        print(f"✓ {ing}: take_with={g['take_with']} avoid={len(g['avoid'])} "
              f"separate={len(g['separate_from'])} positivos={len(g['positive_pairings'])} "
              f"| citas descartadas={len(issues)}")


# ---------------------------------------------------------------- revisión humana
def fmt(items, fields):
    lines = []
    for it in items:
        head = " | ".join(str(it.get(f)) for f in fields if it.get(f) not in (None, ""))
        lines.append(f"{head} — «{it.get('quote')}» [{it.get('source')}]")
    return "\n".join(lines)


def cmd_export_review(a):
    db = sqlite3.connect(a.db)
    db.row_factory = sqlite3.Row
    rows = db.execute("SELECT * FROM drug_food_guidance WHERE review_status='pending' ORDER BY 1").fetchall()
    cols = ["principio_activo", "toma_con", "cita_toma", "momento", "evitar", "separar", "combinar_positivo",
            "notas", "alertas_automaticas", "fuentes", "decision (approved/rejected)", "comentarios", "revisor"]
    with open(a.out, "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.writer(fh)
        w.writerow(cols)
        for r in rows:
            w.writerow([
                r["active_ingredient"], r["take_with"], r["take_with_quote"] or "", r["timing_note"] or "",
                fmt(json.loads(r["avoid_json"]), ["item", "category", "effect"]),
                fmt(json.loads(r["separate_json"]), ["item", "category", "hours"]),
                fmt(json.loads(r["positive_json"]), ["item", "reason"]),
                fmt(json.loads(r["notes_json"]), ["text"]),
                "\n".join(json.loads(r["issues_json"])), "\n".join(json.loads(r["sources_json"])),
                "", "", ""])
    print(f"{len(rows)} filas para revisión -> {a.out}")


def cmd_import_review(a):
    db = sqlite3.connect(a.db)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    n = 0
    with open(a.csv, newline="", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            dec = (r.get("decision (approved/rejected)") or "").strip().lower()
            if dec not in ("approved", "rejected"):
                continue
            who = (r.get("revisor") or a.reviewer or "").strip()
            if not who:
                sys.exit("Falta el nombre del revisor (columna 'revisor' o --reviewer).")
            db.execute("UPDATE drug_food_guidance SET review_status=?, reviewed_by=?, reviewed_at=?, "
                       "review_comment=? WHERE active_ingredient=?",
                       (dec, who, now, r.get("comentarios") or "", r["principio_activo"]))
            n += 1
    db.commit()
    print(f"{n} registros actualizados")


def cmd_export_approved(a):
    db = sqlite3.connect(a.db)
    db.row_factory = sqlite3.Row
    out = []
    for r in db.execute("SELECT * FROM drug_food_guidance WHERE review_status='approved' ORDER BY 1"):
        out.append({
            "active_ingredient": r["active_ingredient"], "take_with": r["take_with"],
            "take_with_quote": r["take_with_quote"], "timing_note": r["timing_note"],
            "avoid": json.loads(r["avoid_json"]), "separate_from": json.loads(r["separate_json"]),
            "positive_pairings": json.loads(r["positive_json"]), "notes": json.loads(r["notes_json"]),
            "sources": json.loads(r["sources_json"]), "source_name": "AEMPS - CIMA",
            "reviewed_by": r["reviewed_by"], "reviewed_at": r["reviewed_at"], "extracted_at": r["extracted_at"],
        })
    with open(a.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    print(f"{len(out)} registros aprobados -> {a.out}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("extract"); e.add_argument("--db", default="drugfood.db")
    e.add_argument("--model", default="gemini-2.5-flash"); e.add_argument("--products", type=int, default=1)
    e.add_argument("--force", action="store_true"); e.set_defaults(fn=cmd_extract)
    x = sub.add_parser("export-review"); x.add_argument("--db", default="drugfood.db")
    x.add_argument("--out", default="revision.csv"); x.set_defaults(fn=cmd_export_review)
    i = sub.add_parser("import-review"); i.add_argument("--db", default="drugfood.db")
    i.add_argument("--csv", required=True); i.add_argument("--reviewer", default="")
    i.set_defaults(fn=cmd_import_review)
    p = sub.add_parser("export-approved"); p.add_argument("--db", default="drugfood.db")
    p.add_argument("--out", default="drug_food_approved.json"); p.set_defaults(fn=cmd_export_approved)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
