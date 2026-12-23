CREATE TABLE IF NOT EXISTS cafe_orders (
 id bigserial PRIMARY KEY, uid bigint NOT NULL, request_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), details jsonb NOT NULL,
 total integer NOT NULL CHECK(total>0), status text NOT NULL DEFAULT 'Yangi',
 UNIQUE(uid,request_id)
);
CREATE INDEX IF NOT EXISTS cafe_by_user ON cafe_orders(uid,id DESC);
CREATE TABLE IF NOT EXISTS cafe_menu (
 id serial PRIMARY KEY,
 name varchar(70) NOT NULL CHECK(length(trim(name))>0),
 category varchar(35) NOT NULL CHECK(length(trim(category))>0),
 portion varchar(40) NOT NULL DEFAULT '',
 price integer NOT NULL CHECK(price BETWEEN 1 AND 100000000),
 active boolean NOT NULL DEFAULT true,
 icon smallint NOT NULL DEFAULT 0 CHECK(icon BETWEEN 0 AND 7),
 revision integer NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS cafe_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 fee integer NOT NULL CHECK(fee BETWEEN 0 AND 1000000),
 paused boolean NOT NULL DEFAULT false,
 hours varchar(80) NOT NULL DEFAULT '',
 address varchar(180) NOT NULL DEFAULT '',
 contact varchar(40) NOT NULL DEFAULT '',
 revision int NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS cafe_service (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 plan jsonb NOT NULL,
 revision integer NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS cafe_reservations (
 id serial PRIMARY KEY, uid bigint NOT NULL, desk integer NOT NULL,
 guests integer NOT NULL, customer text NOT NULL, phone text NOT NULL,
 slot bigint NOT NULL, until_slot bigint NOT NULL CHECK(until_slot>slot),
 status text NOT NULL DEFAULT 'Kutilmoqda', created_at timestamptz NOT NULL DEFAULT now(),
 EXCLUDE USING gist (int4range(desk,desk,'[]') WITH &&, int8range(slot,until_slot) WITH &&)
 WHERE (status IN ('Kutilmoqda','Tasdiqlandi','Keldi'))
);
CREATE INDEX IF NOT EXISTS cafe_res_owner ON cafe_reservations(uid,slot DESC);
ALTER TABLE cafe_menu ADD COLUMN IF NOT EXISTS photo bytea;
ALTER TABLE cafe_menu ADD COLUMN IF NOT EXISTS description varchar(360) NOT NULL DEFAULT '';
ALTER TABLE cafe_menu ADD COLUMN IF NOT EXISTS prep_minutes integer NOT NULL DEFAULT 0 CHECK(prep_minutes BETWEEN 0 AND 240);
