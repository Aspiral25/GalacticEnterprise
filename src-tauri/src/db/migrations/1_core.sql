-- Core tables: business profile, clients, items and auto-generated part numbers.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE business_profile (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text NOT NULL,
    address_line1   text,
    address_line2   text,
    city            text,
    region          text,
    postal_code     text,
    country         text,
    phone           text,
    email           text,
    website         text,
    logo_png        bytea,
    default_terms   text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE clients (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL,
    company     text,
    email       text,
    phone       text,
    address     text,
    notes       text,
    archived    boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clients_name_idx ON clients (name);

-- Every catalogue item has a unique, auto-generated part number.
CREATE TABLE items (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    part_number      text NOT NULL UNIQUE,
    name             text NOT NULL,
    description      text,
    unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
    unit             text NOT NULL DEFAULT 'pcs',
    active           boolean NOT NULL DEFAULT true,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE part_number_sequences (
    scope       text PRIMARY KEY DEFAULT 'default',
    prefix      text NOT NULL DEFAULT 'MNY',
    last_number integer NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION next_part_number()
RETURNS text AS $$
DECLARE
    v_prefix  text;
    v_number  integer;
BEGIN
    INSERT INTO part_number_sequences (scope, prefix, last_number)
    VALUES ('default', 'MNY', 1)
    ON CONFLICT (scope)
    DO UPDATE SET last_number = part_number_sequences.last_number + 1
    RETURNING prefix, last_number INTO v_prefix, v_number;

    RETURN format('%s-%s', v_prefix, lpad(v_number::text, 5, '0'));
END;
$$ LANGUAGE plpgsql;

-- Auto-generation is enforced by triggers: users never supply or edit part numbers.
CREATE OR REPLACE FUNCTION assign_part_number() RETURNS trigger AS $$
BEGIN
    NEW.part_number := next_part_number();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER items_assign_part_number
BEFORE INSERT ON items FOR EACH ROW EXECUTE FUNCTION assign_part_number();

CREATE OR REPLACE FUNCTION lock_part_number() RETURNS trigger AS $$
BEGIN
    IF NEW.part_number IS DISTINCT FROM OLD.part_number THEN
        RAISE EXCEPTION 'part_number is auto-generated and cannot be changed';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER items_lock_part_number
BEFORE UPDATE ON items FOR EACH ROW EXECUTE FUNCTION lock_part_number();
