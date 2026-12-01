-- Dashboard conversion views: counts are derived from links, so they cannot drift.

CREATE VIEW quotation_conversion AS
SELECT q.id, q.number, q.client_id, q.issue_date, q.status, q.total_cents,
       i.id AS invoice_id, i.number AS invoice_number
FROM documents q
LEFT JOIN documents i ON i.quotation_id = q.id AND i.status <> 'void'
WHERE q.kind = 'quotation';

CREATE VIEW invoice_receipt_status AS
SELECT i.id, i.number, i.client_id, i.issue_date, i.due_date, i.status, i.total_cents,
       r.id AS receipt_id, r.number AS receipt_number
FROM documents i
LEFT JOIN documents r ON r.invoice_id = i.id AND r.status <> 'void'
WHERE i.kind = 'invoice';
