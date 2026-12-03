-- Default new documents to MYR; the currency is now chosen per document in the editor.
ALTER TABLE documents ALTER COLUMN currency SET DEFAULT 'MYR';