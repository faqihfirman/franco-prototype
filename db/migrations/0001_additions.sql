-- 0001_additions.sql
-- Tambahan prototipe di luar ERD Tugas 4. HANYA DITULIS, JANGAN DIJALANKAN pada fase setup.
-- Dijalankan di M0 setelah db/schema.sql tersedia dan diverifikasi.
-- Nama tipe enum, nama PK, dan nama tabel mengikuti ERD. Periksa ulang terhadap schema.sql sebelum menjalankan.

BEGIN;

-- 1. Tabel audit_log (FR-12)
CREATE TABLE IF NOT EXISTS audit_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type varchar     NOT NULL,
  entity_id   uuid        NOT NULL,
  from_status varchar,
  to_status   varchar     NOT NULL,
  actor_id    uuid        NOT NULL REFERENCES app_user (id),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log (entity_type, entity_id, created_at);

-- 2. Kolom tambahan ocr_result (FR-07)
ALTER TABLE ocr_result ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0;
ALTER TABLE ocr_result ADD COLUMN IF NOT EXISTS last_error    text;
ALTER TABLE ocr_result ADD CONSTRAINT chk_ocr_attempt_count CHECK (attempt_count >= 0 AND attempt_count <= 3);

-- 3. Integritas stok (driver integritas data)
ALTER TABLE stock_balance ADD CONSTRAINT chk_stock_balance_qty_nonneg CHECK (quantity >= 0);
-- Satu baris saldo per site dan SKU
CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_balance_site_sku ON stock_balance (site_id, sku_id);
-- Riwayat mutasi per saldo, urut waktu, untuk rekonsiliasi
CREATE INDEX IF NOT EXISTS idx_stock_movement_balance ON stock_movement (stock_balance_id, created_at);

-- Satu BAST hanya boleh memicu satu mutasi OUT (idempotensi)
CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_movement_bast_out ON stock_movement (bast_document_id) WHERE movement_type = 'OUT';

-- 4. Keamanan dan akuntabilitas: tanda tangan SIGNED wajib punya provider_ref (FR-06)
-- Nama nilai enum 'SIGNED' perlu dicocokkan dengan DDL.
ALTER TABLE signature ADD CONSTRAINT chk_signature_signed_has_ref
  CHECK (status <> 'SIGNED' OR provider_ref IS NOT NULL);

-- 5. Index pencarian PO (FR-09)
-- po_number sudah UK di ERD, tidak ditambah lagi.
CREATE INDEX IF NOT EXISTS idx_po_po_date   ON purchase_order (po_date);
CREATE INDEX IF NOT EXISTS idx_po_client_id ON purchase_order (client_id);
CREATE INDEX IF NOT EXISTS idx_po_status    ON purchase_order (status);

-- 6. Idempotensi invoice (FR-08): satu SO tidak ditagih dua kali pada tipe invoice yang sama.
-- Constraint unik lintas tabel tidak bisa langsung; ditegakkan di service billing dalam transaksi
-- dan dicek oleh query verifikasi di .agent/04-database.md. Lihat [ASUMSI] di sana.

COMMIT;
