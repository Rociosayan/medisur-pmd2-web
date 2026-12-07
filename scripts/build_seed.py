"""Genera seed.sql desde la base y el diccionario oficiales de MediSur.

Uso: python scripts/build_seed.py RUTA_BASE.db RUTA_DICCIONARIO.csv
El script solo lee el origen; no modifica su SQLite.
"""

import csv
import sqlite3
import sys
from pathlib import Path


def quote(value):
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def insert(table, columns, rows):
    fields = ",".join(columns)
    return "\n".join(
        f"insert into public.{table}({fields}) values ({','.join(quote(value) for value in row)});"
        for row in rows
    )


source = Path(sys.argv[1])
dictionary = Path(sys.argv[2])
target = Path(__file__).resolve().parents[1] / "supabase" / "seed.sql"
with sqlite3.connect(f"file:{source.resolve()}?mode=ro", uri=True) as conn:
    assert conn.execute("pragma quick_check").fetchone()[0] == "ok"
    products = conn.execute(
        "select id_producto,codigo_producto,nombre_producto,categoria,precio_base,activo from productos_servicios"
    ).fetchall()
    customers = conn.execute("select count(*), sum(correo is not null and trim(correo) <> '') from clientes").fetchone()
    distinct_document = conn.execute("select count(distinct num_documento) from clientes").fetchone()[0]
    operations = conn.execute("select count(*),sum(monto_total >= 0),sum(fecha_operacion glob '????-??-??') from operaciones").fetchone()
    linked = conn.execute("select count(*) from operaciones o left join clientes c on c.id_cliente=o.id_cliente where c.id_cliente is not null").fetchone()[0]

with dictionary.open(encoding="utf-8-sig", newline="") as handle:
    metadata = [
        (row["tabla"], row["columna"], row["descripcion_tabla"], row["sensibilidad"], "Diccionario oficial MediSur")
        for row in csv.DictReader(handle)
    ]

metrics = [
    ("Completitud", "Clientes con correo", round(100 * (customers[1] or 0) / customers[0], 1), 98, "Data steward"),
    ("Unicidad", "Documentos únicos", round(100 * distinct_document / customers[0], 1), 100, "Data steward"),
    ("Exactitud", "Montos no negativos", round(100 * (operations[1] or 0) / operations[0], 1), 100, "Data owner"),
    ("Consistencia", "Fechas en ISO", round(100 * (operations[2] or 0) / operations[0], 1), 100, "Data engineer"),
    ("Integridad", "Ventas con cliente existente", round(100 * linked / operations[0], 1), 100, "Data engineer"),
]

sql = "-- Generado desde la base oficial SQLite y su diccionario.\n"
sql += insert("products", ["id", "code", "name", "category", "price", "active"], [(*p[:5], bool(p[5])) for p in products]) + "\n"
sql += insert("metadata_catalog", ["table_name", "column_name", "description", "sensitivity", "source"], metadata) + "\n"
sql += insert("quality_metrics", ["dimension", "metric", "value", "target", "owner"], metrics) + "\n"
target.write_text(sql, encoding="utf-8")
print(f"{len(products)} productos, {len(metadata)} campos y {len(metrics)} indicadores: {target}")
