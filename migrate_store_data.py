"""
Migrate data from store.sqlite3 → db.sqlite3 (shop_id=4, "effi store").

Tables migrated:
  produits_categorie      → catalog_category
  produits_souscategorie  → catalog_brand
  produits_modele         → catalog_productmodel
  produits_produit + produits_smartphone → catalog_product
"""

import sqlite3
from datetime import datetime

STORE_DB = "store.sqlite3"
TARGET_DB = "db.sqlite3"
SHOP_ID = 4

# Categories whose products are tracked by IMEI/serial (serialized).
# Old category names that imply serialized tracking.
SERIALIZED_CATEGORY_NAMES = {"Téléphone", "Smartphone", "Tablette"}


def now_str() -> str:
    return datetime.now().isoformat()


def migrate():
    src = sqlite3.connect(STORE_DB)
    src.row_factory = sqlite3.Row
    dst = sqlite3.connect(TARGET_DB)
    dst.execute("PRAGMA foreign_keys = ON")

    # ------------------------------------------------------------------
    # 1. Categories  (produits_categorie → catalog_category)
    # ------------------------------------------------------------------
    cat_map: dict[int, int] = {}  # old_id → new_id
    rows = src.execute("SELECT * FROM produits_categorie ORDER BY id").fetchall()
    print(f"\n=== Categories: {len(rows)} to import ===")
    for r in rows:
        product_type = "serialized" if r["nom"] in SERIALIZED_CATEGORY_NAMES else "standard"
        cur = dst.execute(
            """INSERT INTO catalog_category (name, description, product_type, created_at, updated_at, shop_id)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (r["nom"], r["description"] or "", product_type, r["created_at"], r["updated_at"], SHOP_ID),
        )
        cat_map[r["id"]] = cur.lastrowid
        print(f"  ✓ Category '{r['nom']}' (type={product_type}) → id {cur.lastrowid}")

    # ------------------------------------------------------------------
    # 2. Brands  (produits_souscategorie → catalog_brand)
    # ------------------------------------------------------------------
    brand_map: dict[int, int] = {}  # old_id → new_id
    rows = src.execute("SELECT * FROM produits_souscategorie ORDER BY id").fetchall()
    print(f"\n=== Brands: {len(rows)} to import ===")
    for r in rows:
        cur = dst.execute(
            """INSERT INTO catalog_brand (name, created_at, updated_at, shop_id)
               VALUES (?, ?, ?, ?)""",
            (r["nom"], r["created_at"], r["updated_at"], SHOP_ID),
        )
        brand_map[r["id"]] = cur.lastrowid
        print(f"  ✓ Brand '{r['nom']}' → id {cur.lastrowid}")

    # ------------------------------------------------------------------
    # 3. Models  (produits_modele → catalog_productmodel)
    # ------------------------------------------------------------------
    model_map: dict[int, int] = {}  # old_id → new_id
    rows = src.execute("SELECT * FROM produits_modele ORDER BY id").fetchall()
    print(f"\n=== Models: {len(rows)} to import ===")
    for r in rows:
        new_brand_id = brand_map.get(r["marque_id"])
        if new_brand_id is None:
            print(f"  ⚠ Skipping model '{r['nom']}': brand {r['marque_id']} not found")
            continue
        cur = dst.execute(
            """INSERT INTO catalog_productmodel (name, description, brand_id, created_at, updated_at, shop_id)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (r["nom"], r["description"] or "", new_brand_id, r["created_at"], r["updated_at"], SHOP_ID),
        )
        model_map[r["id"]] = cur.lastrowid
        print(f"  ✓ Model '{r['nom']}' (brand={new_brand_id}) → id {cur.lastrowid}")

    # ------------------------------------------------------------------
    # 4. Products  (produits_produit + produits_smartphone → catalog_product)
    # ------------------------------------------------------------------
    # Build smartphone lookup  (produit_ptr_id → {ram, rom})
    smartphone_data: dict[int, dict] = {}
    for s in src.execute("SELECT * FROM produits_smartphone").fetchall():
        smartphone_data[s["produit_ptr_id"]] = {
            "ram": s["ram"] or "",
            "storage": s["rom"] or "",
        }

    rows = src.execute("SELECT * FROM produits_produit ORDER BY id").fetchall()
    print(f"\n=== Products: {len(rows)} to import ===")
    imported = 0
    skipped = 0
    for r in rows:
        # Map foreign keys
        new_cat_id = cat_map.get(r["categorie_selectionnee_id"]) if r["categorie_selectionnee_id"] else None
        new_model_id = model_map.get(r["modele_id"]) if r["modele_id"] else None

        # Determine product_type
        is_smartphone = r["id"] in smartphone_data
        old_cat_name = ""
        if r["categorie_selectionnee_id"]:
            cat_row = src.execute(
                "SELECT nom FROM produits_categorie WHERE id=?", (r["categorie_selectionnee_id"],)
            ).fetchone()
            if cat_row:
                old_cat_name = cat_row["nom"]

        if is_smartphone or old_cat_name in SERIALIZED_CATEGORY_NAMES:
            product_type = "serialized"
        else:
            product_type = "standard"

        # Smartphone extras
        sm = smartphone_data.get(r["id"], {})
        ram = sm.get("ram", "")
        storage = sm.get("storage", "")

        # Trashed
        trashed_at = r["date_archivage"] if r["est_archive"] else None

        # Cost price
        cost_price = r["prix_achat"] if r["prix_achat"] is not None else 0

        # Barcode — must be present
        barcode = r["code_barre"] or ""

        try:
            cur = dst.execute(
                """INSERT INTO catalog_product
                   (barcode, name, product_type, price, cost_price, color, ram, storage,
                    image, category_id, product_model_id, shop_id,
                    created_at, updated_at, trashed_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    barcode,
                    r["nom"] or "",
                    product_type,
                    r["prix"] or 0,
                    cost_price,
                    r["couleur"] or "",
                    ram,
                    storage,
                    r["image"] or "",
                    new_cat_id,
                    new_model_id,
                    SHOP_ID,
                    r["created_at"],
                    r["updated_at"],
                    trashed_at,
                ),
            )
            imported += 1
        except sqlite3.IntegrityError as e:
            print(f"  ⚠ Skipping product '{r['nom']}' (barcode={barcode}): {e}")
            skipped += 1
            continue

    print(f"\n  ✓ Imported {imported} products, skipped {skipped}")

    # ------------------------------------------------------------------
    # Commit
    # ------------------------------------------------------------------
    dst.commit()
    print(f"\n{'='*50}")
    print(f"Migration complete!")
    print(f"  Categories : {len(cat_map)}")
    print(f"  Brands     : {len(brand_map)}")
    print(f"  Models     : {len(model_map)}")
    print(f"  Products   : {imported}")
    print(f"{'='*50}")

    src.close()
    dst.close()


if __name__ == "__main__":
    migrate()
