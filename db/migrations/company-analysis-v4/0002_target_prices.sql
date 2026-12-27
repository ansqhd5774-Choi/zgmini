-- #2782 A-3: independent SEC-based target price publication.
-- No current price, upside, valuation inputs or private calculation fields.
CREATE TABLE IF NOT EXISTS company_target_prices_v4 (
  cik TEXT NOT NULL CHECK(length(cik)=10 AND cik NOT GLOB '*[^0-9]*' AND cik <> '0000000000'),
  as_of_date TEXT NOT NULL CHECK(length(as_of_date)=10 AND date(as_of_date,'+0 days') IS NOT NULL AND date(as_of_date,'+0 days')=as_of_date),
  engine_version TEXT NOT NULL CHECK(engine_version='v4.0.0'),
  currency TEXT NOT NULL CHECK(currency='USD'),
  status TEXT NOT NULL CHECK(status IN ('READY','MISSING')),
  target_price REAL,
  CHECK((status='READY' AND target_price IS NOT NULL AND typeof(target_price) IN ('real','integer') AND target_price>0 AND target_price<=1.7976931348623157e308)
     OR (status='MISSING' AND target_price IS NULL)),
  PRIMARY KEY(cik, as_of_date, engine_version)
);
