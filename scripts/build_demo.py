"""Crea datos públicos de demostración desde la base oficial MediSur."""

import csv
import json
import sqlite3
import sys
from pathlib import Path

database = Path(sys.argv[1])
dictionary = Path(sys.argv[2])
with sqlite3.connect(f"file:{database.resolve()}?mode=ro", uri=True) as conn:
    conn.row_factory = sqlite3.Row
    assert conn.execute("pragma quick_check").fetchone()[0] == "ok"
    products = [
        {
            "id": r["id_producto"],
            "code": r["codigo_producto"],
            "name": r["nombre_producto"],
            "category": r["categoria"],
            "price": r["precio_base"],
            "active": bool(r["activo"]),
        }
        for r in conn.execute("select * from productos_servicios")
    ]
    n_clients, mail_clients = conn.execute(
        "select count(*), sum(correo is not null and trim(correo)<>'') from clientes"
    ).fetchone()
    n_docs = conn.execute("select count(distinct num_documento) from clientes").fetchone()[0]
    n_sales, nonnegative, iso = conn.execute(
        "select count(*), sum(monto_total >= 0), sum(fecha_operacion glob '????-??-??') from operaciones"
    ).fetchone()
    valid_client = conn.execute(
        "select count(*) from operaciones o join clientes c on c.id_cliente=o.id_cliente"
    ).fetchone()[0]

with dictionary.open(encoding="utf-8-sig", newline="") as handle:
    metadata = [
        {
            "table_name": r["tabla"],
            "column_name": r["columna"],
            "description": r["descripcion_tabla"],
            "sensitivity": r["sensibilidad"],
            "source": "Diccionario oficial MediSur",
        }
        for r in csv.DictReader(handle)
    ]

quality = [
    {"dimension": "Completitud", "metric": "Clientes con correo", "value": round(100 * mail_clients / n_clients, 1), "target": 98, "owner": "Data steward"},
    {"dimension": "Unicidad", "metric": "Documentos únicos", "value": round(100 * n_docs / n_clients, 1), "target": 100, "owner": "Data steward"},
    {"dimension": "Exactitud", "metric": "Montos no negativos", "value": round(100 * nonnegative / n_sales, 1), "target": 100, "owner": "Data owner"},
    {"dimension": "Consistencia", "metric": "Fechas en ISO", "value": round(100 * iso / n_sales, 1), "target": 100, "owner": "Data engineer"},
    {"dimension": "Integridad", "metric": "Ventas con cliente existente", "value": round(100 * valid_client / n_sales, 1), "target": 100, "owner": "Data engineer"},
]

data = {
    "products": products,
    "customers": [
        {"id": 1, "code": "C-DEMO-01", "name": "Ana Ejemplo", "district": "Cercado de Lima"},
        {"id": 2, "code": "C-DEMO-02", "name": "Luis Demostración", "district": "Miraflores"},
        {"id": 3, "code": "C-DEMO-03", "name": "María Prueba", "district": "Surco"},
        {"id": 4, "code": "C-DEMO-04", "name": "José Referencia", "district": "San Miguel"},
    ],
    "metadata": metadata,
    "quality": quality,
    "governance": [
        {"dataset": "Productos", "owner_role": "Data owner", "steward_role": "Administrador", "access_rule": "Lectura para todos los roles"},
        {"dataset": "Clientes ficticios", "owner_role": "Data owner", "steward_role": "Administrador", "access_rule": "Directorio mínimo para cada rol"},
        {"dataset": "Ventas locales", "owner_role": "Data owner", "steward_role": "Vendedor", "access_rule": "Vendedor registra; cajero cobra"},
        {"dataset": "Bitácora local", "owner_role": "Data owner", "steward_role": "Auditor", "access_rule": "Auditor y responsables consultan"},
    ],
}
target = Path(__file__).resolve().parents[1] / "src" / "demo-data.json"
target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"{len(products)} productos, {len(metadata)} campos y {len(quality)} indicadores: {target}")
