-- Documents, lines, payments, numbering and audit log.

CREATE TYPE document_kind AS ENUM ('quotation', 'invoice', 'receipt');

CREATE TYPE document_status AS ENUM
    ('draft', 'sent', 'accepted', 'rejected', 'expired', 'converted',
     'paid', 'overdue', 'void');

CREATE TYPE payment_method AS ENUM ('cash', 'bank_transfer', 'card', 'other');

CREATE TABLE documents (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            document_kind NOT NULL,
    number          text NOT NULL,
    client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    quotation_id    uuid REFERENCES documents(id),
    invoice_id      uuid REFERENCES documents(id),
    issue_date      date NOT NULL DEFAULT CURRENT_DATE,
    due_date        date,
    status          document_status NOT NULL DEFAULT 'draft',
    currency        char(3) NOT NULL DEFAULT 'USD',
    subtotal_cents  bigint NOT NULL DEFAULT 0,
    total_cents     bigint NOT NULL DEFAULT 0,
    notes           text,
    terms           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (kind, number),
    CONSTRAINT document_links_valid CHECK (
        (quotation_id IS NULL OR kind = 'invoice') AND
        (invoice_id IS NULL OR kind = 'receipt')
    ),
    CONSTRAINT document_no_self_link CHECK (
        id <> quotation_id AND id <> invoice_id
    )
);

CREATE UNIQUE INDEX documents_one_invoice_per_quotation
    ON documents (quotation_id) WHERE quotation_id IS NOT NULL;
CREATE UNIQUE INDEX documents_one_receipt_per_invoice
    ON documents (invoice_id) WHERE invoice_id IS NOT NULL;
CREATE INDEX documents_list_idx ON documents (kind, issue_date DESC);
CREATE INDEX documents_client_idx ON documents (client_id);
CREATE INDEX documents_status_idx ON documents (status);

CREATE TABLE document_lines (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id      uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    position         integer NOT NULL,
    item_id          uuid REFERENCES items(id) ON DELETE SET NULL,
    part_number      text,
    description      text NOT NULL,
    quantity         numeric(12,3) NOT NULL CHECK (quantity > 0),
    unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
    line_total_cents bigint NOT NULL,
    UNIQUE (document_id, position)
);

CREATE TABLE payments (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    method          payment_method NOT NULL,
    reference       text,
    amount_cents    bigint NOT NULL CHECK (amount_cents > 0),
    paid_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE document_sequences (
    kind        document_kind NOT NULL,
    year        integer NOT NULL,
    prefix      text NOT NULL,
    last_number integer NOT NULL DEFAULT 0,
    PRIMARY KEY (kind, year)
);

CREATE OR REPLACE FUNCTION next_document_number(p_kind document_kind, p_year integer)
RETURNS text AS $$
DECLARE
    v_prefix  text;
    v_number  integer;
BEGIN
    INSERT INTO document_sequences (kind, year, prefix, last_number)
    VALUES (p_kind, p_year,
            CASE p_kind WHEN 'quotation' THEN 'QUO'
                        WHEN 'invoice' THEN 'INV' ELSE 'RCP' END, 1)
    ON CONFLICT (kind, year)
    DO UPDATE SET last_number = document_sequences.last_number + 1
    RETURNING prefix, last_number INTO v_prefix, v_number;

    RETURN format('%s-%s-%s', v_prefix, p_year, lpad(v_number::text, 4, '0'));
END;
$$ LANGUAGE plpgsql;

CREATE TABLE audit_log (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id  uuid REFERENCES documents(id) ON DELETE CASCADE,
    action       text NOT NULL,
    detail       jsonb,
    created_at   timestamptz NOT NULL DEFAULT now()
);
