-- Add a per-document delivery method and expose the client's address on the document view.

ALTER TABLE documents ADD COLUMN IF NOT EXISTS delivery_type text;

DROP VIEW IF EXISTS document_views;

CREATE VIEW document_views AS
SELECT d.id,
       d.kind::text AS kind,
       d.number,
       d.client_id,
       c.name AS client_name,
       c.address AS client_address,
       d.quotation_id,
       q.number AS quotation_number,
       d.invoice_id,
       i.number AS invoice_number,
       d.issue_date,
       d.due_date,
       d.status,
       d.currency::text AS currency,
       d.delivery_type,
       d.subtotal_cents,
       d.total_cents,
       d.notes,
       d.terms,
       d.created_at,
       d.updated_at,
       EXISTS (
           SELECT 1 FROM documents child
           WHERE child.quotation_id = d.id OR child.invoice_id = d.id
       ) AS has_children,
       CASE
           WHEN d.kind = 'receipt' THEN 'final'
           WHEN EXISTS (
               SELECT 1 FROM documents child
               WHERE child.quotation_id = d.id OR child.invoice_id = d.id
           ) THEN
               CASE
                   WHEN d.kind = 'quotation' AND NOT EXISTS (
                       SELECT 1 FROM documents r
                       WHERE r.invoice_id IN (
                           SELECT id FROM documents WHERE quotation_id = d.id
                       )
                   ) THEN 'partial'
                   ELSE 'complete'
               END
           WHEN d.status = 'converted' THEN 'broken'
           ELSE 'pending'
       END AS link_state
FROM documents d
JOIN clients c ON c.id = d.client_id
LEFT JOIN documents q ON q.id = d.quotation_id
LEFT JOIN documents i ON i.id = d.invoice_id;