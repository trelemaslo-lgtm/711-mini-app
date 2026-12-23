CREATE TABLE IF NOT EXISTS cafe_orders (
 id bigserial PRIMARY KEY, uid bigint NOT NULL, request_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), details jsonb NOT NULL,
 total integer NOT NULL CHECK(total>0), status text NOT NULL DEFAULT 'Yangi',
 UNIQUE(uid,request_id)
);
CREATE INDEX IF NOT EXISTS cafe_by_user ON cafe_orders(uid,id DESC);
