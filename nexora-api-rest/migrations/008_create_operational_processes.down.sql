-- Down migration: Drop Class Table Inheritance schema for hotel operational processes

DROP TABLE IF EXISTS laundry_damage_details;
DROP TABLE IF EXISTS room_damage_details;
DROP TABLE IF EXISTS maintenance_details;
DROP TABLE IF EXISTS laundry_details;
DROP TABLE IF EXISTS cleaning_checklist_items;
DROP TABLE IF EXISTS cleaning_details;
DROP INDEX IF EXISTS idx_operational_processes_type_created_at;
DROP INDEX IF EXISTS idx_operational_processes_responsible_id;
DROP INDEX IF EXISTS idx_operational_processes_room_id;
DROP TABLE IF EXISTS operational_processes;
