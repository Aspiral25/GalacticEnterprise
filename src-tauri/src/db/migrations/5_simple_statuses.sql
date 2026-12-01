-- Simplify document statuses to: created, converted, closed.

DROP VIEW IF EXISTS document_views;
DROP VIEW IF EXISTS invoice_receipt_status;
DROP VIEW IF EXISTS quotation_conversion;

ALTER TABLE documents ALTER COLUMN status DROP DEFAULT;
ALTER TABLE documents ALTER COLUMN status TYPE text USING status::text;

UPDATE documents SET status = CASE status
    WHEN 'converted' THEN 'converted'
    WHEN 'paid' THEN 'closed'
    WHEN 'overdue' THEN 'closed'
    WHEN 'rejected' THEN 'closed'
    WHEN 'expired' THEN 'closed'
    WHEN 'void' THEN 'closed'
    ELSE 'created'
END;

ALTER TABLE documents ALTER COLUMN status SET DEFAULT 'created';
ALTER TABLE documents ADD CONSTRAINT document_status_check
    CHECK (status IN ('created', 'converted', 'closed'));

DROP TYPE IF EXISTS document_status;

CREATE VIEW quotation_conversion AS
SELECT q.id, q.number, q.client_id, q.issue_date, q.status, q.total_cents,
       i.id AS invoice_id, i.number AS invoice_number
FROM documents q
LEFT JOIN documents i ON i.quotation_id = q.id AND i.status <> 'closed'
WHERE q.kind = 'quotation';

CREATE VIEW invoice_receipt_status AS
SELECT i.id, i.number, i.client_id, i.issue_date, i.due_date, i.status, i.total_cents,
       r.id AS receipt_id, r.number AS receipt_number
FROM documents i
LEFT JOIN documents r ON r.invoice_id = i.id AND r.status <> 'closed'
WHERE i.kind = 'invoice';

CREATE VIEW document_views AS
SELECT d.id,
       d.kind::text AS kind,
       d.number,
       d.client_id,
       c.name AS client_name,
       d.quotation_id,
       q.number AS quotation_number,
       d.invoice_id,
       i.number AS invoice_number,
       d.issue_date,
       d.due_date,
       d.status,
       d.currency::text AS currency,
       d.subtotal_cents,
       d.total_cents,
       d.notes,
       d.terms,
       d.created_at,
       d.updated_at
FROM documents d
JOIN clients c ON c.id = d.client_id
LEFT JOIN documents q ON q.id = d.quotation_id
LEFT JOIN documents i ON i.id = d.invoice_id;
