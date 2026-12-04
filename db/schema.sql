-- schema.sql: DDL 30 tabel Franco, ditulis dari ERD Tugas 4 (.agent/ref/erd-full.drawio.png).
-- Nilai enum ditentukan di .agent/04-database.md bagian 3. Bila DDL asli kelompok berbeda, DDL asli menang.
-- Tambahan prototipe (audit_log, CHECK, index) ada di db/migrations/0001_additions.sql.

BEGIN;

-- Enum
CREATE TYPE site_type_enum         AS ENUM ('DEPOT', 'TERMINAL', 'AIRPORT_DEPOT');
CREATE TYPE product_category_enum  AS ENUM ('BBM', 'AVTUR', 'PELUMAS');
CREATE TYPE order_channel_enum     AS ENUM ('DIGITAL', 'MANUAL');
CREATE TYPE po_status_enum         AS ENUM ('SUBMITTED', 'VERIFIED', 'PROCESSING', 'COMPLETED', 'CANCELLED');
CREATE TYPE so_status_enum         AS ENUM ('CREATED', 'LOADED', 'COMPLETED', 'CANCELLED');
CREATE TYPE shipment_status_enum   AS ENUM ('ASSIGNED', 'ACCEPTED', 'STARTED', 'COMPLETED');
CREATE TYPE doc_type_enum          AS ENUM ('LO', 'SPP', 'DO', 'BAST');
CREATE TYPE doc_status_enum        AS ENUM ('DRAFT', 'ISSUED', 'CANCELLED');
CREATE TYPE file_source_enum       AS ENUM ('DRIVER_UPLOAD', 'FOREMAN_UPLOAD', 'SYSTEM_GENERATED');
CREATE TYPE signature_status_enum  AS ENUM ('PENDING', 'SIGNED', 'FAILED');
CREATE TYPE ocr_status_enum        AS ENUM ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'REVIEWED');
CREATE TYPE movement_type_enum     AS ENUM ('IN', 'OUT');
CREATE TYPE invoice_type_enum      AS ENUM ('CLIENT', 'TRANSPORTER');
CREATE TYPE invoice_status_enum    AS ENUM ('DRAFT', 'ISSUED', 'PAID');

-- Master
CREATE TABLE region (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar NOT NULL UNIQUE
);

CREATE TABLE client (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar NOT NULL
);

CREATE TABLE client_branch (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      uuid    NOT NULL REFERENCES client (id),
  region_id      uuid    NOT NULL REFERENCES region (id),
  name           varchar NOT NULL,
  business_model varchar,
  address        text,
  email          varchar,
  phone          varchar,
  latitude       numeric,
  longitude      numeric
);

CREATE TABLE site (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id uuid           NOT NULL REFERENCES region (id),
  code      varchar        NOT NULL UNIQUE,
  name      varchar        NOT NULL,
  site_type site_type_enum NOT NULL,
  address   text,
  latitude  numeric,
  longitude numeric
);

CREATE TABLE sku (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code     varchar               NOT NULL UNIQUE,
  name     varchar               NOT NULL,
  category product_category_enum NOT NULL,
  unit     varchar               NOT NULL
);

CREATE TABLE price (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku_id      uuid    NOT NULL REFERENCES sku (id),
  price       numeric NOT NULL CHECK (price >= 0),
  valid_from  date    NOT NULL,
  valid_until date,
  CHECK (valid_until IS NULL OR valid_until >= valid_from)
);

CREATE TABLE role (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar NOT NULL UNIQUE,
  name varchar NOT NULL
);

CREATE TABLE transporter (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name     varchar NOT NULL,
  address  text,
  email    varchar,
  phone    varchar,
  fax      varchar,
  logo_url text
);

CREATE TABLE oat_price (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id        uuid    NOT NULL REFERENCES site (id),
  sku_id         uuid    NOT NULL REFERENCES sku (id),
  transporter_id uuid    NOT NULL REFERENCES transporter (id),
  price          numeric NOT NULL CHECK (price >= 0),
  valid_from     date    NOT NULL,
  valid_until    date,
  CHECK (valid_until IS NULL OR valid_until >= valid_from)
);

CREATE TABLE app_user (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id        uuid    NOT NULL REFERENCES role (id),
  client_id      uuid    REFERENCES client (id),
  site_id        uuid    REFERENCES site (id),
  transporter_id uuid    REFERENCES transporter (id),
  name           varchar NOT NULL,
  username       varchar NOT NULL UNIQUE,
  password_hash  varchar NOT NULL,
  is_active      boolean NOT NULL DEFAULT true,
  -- paling banyak satu penanda cakupan data
  CHECK (num_nonnulls(client_id, site_id, transporter_id) <= 1)
);

CREATE TABLE vehicle (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transporter_id uuid    NOT NULL REFERENCES transporter (id),
  plate_number   varchar NOT NULL UNIQUE,
  vehicle_type   varchar,
  capacity_liter numeric CHECK (capacity_liter > 0)
);

CREATE TABLE driver (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transporter_id uuid    NOT NULL REFERENCES transporter (id),
  user_id        uuid    UNIQUE REFERENCES app_user (id),
  name           varchar NOT NULL,
  phone          varchar
);

-- Pesanan
CREATE TABLE purchase_order (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number         varchar              NOT NULL UNIQUE,
  po_date           date                 NOT NULL,
  order_channel     order_channel_enum   NOT NULL,
  transaction_type  varchar,
  client_id         uuid                 NOT NULL REFERENCES client (id),
  client_branch_id  uuid                 NOT NULL REFERENCES client_branch (id),
  site_id           uuid                 NOT NULL REFERENCES site (id),
  recipient_name    varchar,
  recipient_phone   varchar,
  recipient_address text,
  status            po_status_enum       NOT NULL DEFAULT 'SUBMITTED',
  notes             text,
  verified_by       uuid                 REFERENCES app_user (id),
  verified_at       timestamptz,
  created_by        uuid                 NOT NULL REFERENCES app_user (id)
);

CREATE TABLE po_item (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id      uuid    NOT NULL REFERENCES purchase_order (id),
  sku_id     uuid    NOT NULL REFERENCES sku (id),
  price_id   uuid    REFERENCES price (id),
  quantity   numeric NOT NULL CHECK (quantity > 0),
  unit       varchar NOT NULL,
  unit_price numeric CHECK (unit_price >= 0)
);

CREATE TABLE sales_order (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  so_number      varchar        NOT NULL UNIQUE,
  po_id          uuid           NOT NULL REFERENCES purchase_order (id),
  site_id        uuid           NOT NULL REFERENCES site (id),
  transporter_id uuid           NOT NULL REFERENCES transporter (id),
  status         so_status_enum NOT NULL DEFAULT 'CREATED',
  created_by     uuid           NOT NULL REFERENCES app_user (id)
);

CREATE TABLE so_item (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid    NOT NULL REFERENCES sales_order (id),
  po_item_id     uuid    NOT NULL REFERENCES po_item (id),
  quantity       numeric NOT NULL CHECK (quantity > 0),
  unit           varchar NOT NULL,
  unit_price     numeric NOT NULL CHECK (unit_price >= 0),
  oat_price      numeric NOT NULL CHECK (oat_price >= 0),
  verified_by    uuid    REFERENCES app_user (id)
);

-- Pengiriman
CREATE TABLE shipment (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid                 NOT NULL UNIQUE REFERENCES sales_order (id),
  driver_id      uuid                 NOT NULL REFERENCES driver (id),
  vehicle_id     uuid                 NOT NULL REFERENCES vehicle (id),
  status         shipment_status_enum NOT NULL DEFAULT 'ASSIGNED',
  accepted_at    timestamptz,
  started_at     timestamptz,
  ended_at       timestamptz
);

CREATE TABLE tracking_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid        NOT NULL REFERENCES shipment (id),
  latitude    numeric     NOT NULL,
  longitude   numeric     NOT NULL,
  speed_kmh   numeric,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- Dokumen (supertipe document, subtipe LO, SPP, DO, BAST)
CREATE TABLE document (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type       doc_type_enum   NOT NULL,
  doc_number     varchar         NOT NULL,
  doc_date       date            NOT NULL,
  sales_order_id uuid            NOT NULL REFERENCES sales_order (id),
  status         doc_status_enum NOT NULL DEFAULT 'DRAFT',
  notes          text,
  created_by     uuid            NOT NULL REFERENCES app_user (id),
  UNIQUE (id, doc_type),
  UNIQUE (doc_type, doc_number)
);

CREATE TABLE delivery_order (
  document_id uuid          PRIMARY KEY,
  doc_type    doc_type_enum NOT NULL DEFAULT 'DO' CHECK (doc_type = 'DO'),
  issued_by   uuid          NOT NULL REFERENCES app_user (id),
  quantity    numeric       NOT NULL CHECK (quantity > 0),
  unit        varchar       NOT NULL,
  FOREIGN KEY (document_id, doc_type) REFERENCES document (id, doc_type)
);

CREATE TABLE loading_order (
  document_id      uuid          PRIMARY KEY,
  doc_type         doc_type_enum NOT NULL DEFAULT 'LO' CHECK (doc_type = 'LO'),
  issued_by        uuid          NOT NULL REFERENCES app_user (id),
  stock_checked_at timestamptz,
  quantity         numeric       NOT NULL CHECK (quantity > 0),
  unit             varchar       NOT NULL,
  FOREIGN KEY (document_id, doc_type) REFERENCES document (id, doc_type)
);

CREATE TABLE spp (
  document_id uuid          PRIMARY KEY,
  doc_type    doc_type_enum NOT NULL DEFAULT 'SPP' CHECK (doc_type = 'SPP'),
  quantity    numeric       NOT NULL CHECK (quantity > 0),
  unit        varchar       NOT NULL,
  FOREIGN KEY (document_id, doc_type) REFERENCES document (id, doc_type)
);

CREATE TABLE bast (
  document_id       uuid          PRIMARY KEY,
  doc_type          doc_type_enum NOT NULL DEFAULT 'BAST' CHECK (doc_type = 'BAST'),
  bast_date         date          NOT NULL,
  recipient_address text,
  receiver_name     varchar,
  amount_shipped    numeric       NOT NULL CHECK (amount_shipped >= 0),
  amount_received   numeric       CHECK (amount_received >= 0),
  amount_loss       numeric GENERATED ALWAYS AS (amount_shipped - amount_received) STORED,
  unit              varchar       NOT NULL,
  verified_by       uuid          REFERENCES app_user (id),
  verified_at       timestamptz,
  FOREIGN KEY (document_id, doc_type) REFERENCES document (id, doc_type)
);

CREATE TABLE document_file (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id     uuid             NOT NULL REFERENCES document (id),
  file_name       varchar          NOT NULL,
  file_url        text             NOT NULL,
  mime_type       varchar,
  file_size_bytes bigint,
  source          file_source_enum NOT NULL,
  uploaded_by     uuid             REFERENCES app_user (id),
  uploaded_at     timestamptz      NOT NULL DEFAULT now()
);

CREATE TABLE signature (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid                  NOT NULL REFERENCES document (id),
  signer_id    uuid                  NOT NULL REFERENCES app_user (id),
  provider     varchar               NOT NULL,
  provider_ref varchar,
  status       signature_status_enum NOT NULL DEFAULT 'PENDING',
  signed_at    timestamptz
);

CREATE TABLE ocr_result (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_file_id uuid            NOT NULL REFERENCES document_file (id),
  status           ocr_status_enum NOT NULL DEFAULT 'PENDING',
  raw_text         text,
  extracted_data   jsonb,
  confidence       numeric CHECK (confidence >= 0 AND confidence <= 1),
  reviewed_by      uuid            REFERENCES app_user (id),
  reviewed_at      timestamptz,
  processed_at     timestamptz
);

-- Stok
CREATE TABLE stock_balance (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id      uuid        NOT NULL REFERENCES site (id),
  sku_id       uuid        NOT NULL REFERENCES sku (id),
  quantity     numeric     NOT NULL DEFAULT 0,
  min_quantity numeric     NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
  capacity     numeric     CHECK (capacity >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE stock_movement (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_balance_id  uuid               NOT NULL REFERENCES stock_balance (id),
  movement_type     movement_type_enum NOT NULL,
  quantity          numeric            NOT NULL CHECK (quantity > 0),
  balance_after     numeric            NOT NULL,
  bast_document_id  uuid               REFERENCES bast (document_id),
  notes             text,
  created_by        uuid               REFERENCES app_user (id),
  created_at        timestamptz        NOT NULL DEFAULT now()
);

-- Invoice
CREATE TABLE invoice (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number varchar             NOT NULL UNIQUE,
  invoice_type   invoice_type_enum   NOT NULL,
  client_id      uuid                REFERENCES client (id),
  transporter_id uuid                REFERENCES transporter (id),
  period_start   date                NOT NULL,
  period_end     date                NOT NULL,
  issued_at      timestamptz,
  total_amount   numeric             NOT NULL DEFAULT 0,
  status         invoice_status_enum NOT NULL DEFAULT 'DRAFT',
  CHECK (period_end >= period_start),
  -- tipe CLIENT wajib client_id, tipe TRANSPORTER wajib transporter_id
  CHECK ((invoice_type = 'CLIENT' AND client_id IS NOT NULL AND transporter_id IS NULL)
      OR (invoice_type = 'TRANSPORTER' AND transporter_id IS NOT NULL AND client_id IS NULL))
);

CREATE TABLE invoice_item (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id     uuid    NOT NULL REFERENCES invoice (id),
  sales_order_id uuid    NOT NULL REFERENCES sales_order (id),
  description    varchar,
  quantity       numeric NOT NULL CHECK (quantity > 0),
  unit_price     numeric NOT NULL CHECK (unit_price >= 0),
  amount         numeric GENERATED ALWAYS AS (quantity * unit_price) STORED
);

-- Index kunci asing yang sering dipakai (selain yang ada di 0001_additions.sql)
CREATE INDEX idx_tracking_log_shipment ON tracking_log (shipment_id, recorded_at);
CREATE INDEX idx_po_item_po ON po_item (po_id);
CREATE INDEX idx_so_item_so ON so_item (sales_order_id);
CREATE INDEX idx_sales_order_po ON sales_order (po_id);
CREATE INDEX idx_document_so ON document (sales_order_id);
CREATE INDEX idx_document_file_doc ON document_file (document_id);
CREATE INDEX idx_signature_doc ON signature (document_id);
CREATE INDEX idx_invoice_item_invoice ON invoice_item (invoice_id);
CREATE INDEX idx_invoice_item_so ON invoice_item (sales_order_id);

COMMIT;
