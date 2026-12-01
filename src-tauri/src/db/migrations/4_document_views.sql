-- Joined document projection used by lists, detail pages and the dashboard.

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
       d.status::text AS status,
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
