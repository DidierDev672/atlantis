-- Down migration: Drop inventory module schema

DROP TABLE IF EXISTS inventory_outbox;
DROP TABLE IF EXISTS stock_count_lines;
DROP TABLE IF EXISTS stock_counts;
DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON stock_movements;
DROP FUNCTION IF EXISTS prevent_stock_movements_mutation();
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS inventory_document_lines;
DROP TABLE IF EXISTS inventory_documents;
DROP TABLE IF EXISTS stock_balances;
DROP TABLE IF EXISTS lots;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS units_of_measure;
DROP TABLE IF EXISTS item_categories;
DROP TABLE IF EXISTS storage_locations;
