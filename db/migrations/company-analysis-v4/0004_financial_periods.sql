CREATE TABLE IF NOT EXISTS company_financial_periods_v4 (
 cik TEXT NOT NULL, period_kind TEXT NOT NULL CHECK(period_kind IN ('Q','Y')),
 period_start TEXT NOT NULL, period_end TEXT NOT NULL, filed_date TEXT NOT NULL,
 accession TEXT NOT NULL, sec_public_facts_json TEXT NOT NULL,
 PRIMARY KEY(cik,period_kind,period_end,filed_date,accession),
 CHECK(period_start<=period_end AND period_end<=filed_date)
);
CREATE TABLE IF NOT EXISTS company_peer_axes_v4 (
 cik TEXT NOT NULL, as_of_date TEXT NOT NULL, engine_version TEXT NOT NULL,
 axis_g REAL, axis_p REAL, axis_c REAL, axis_q REAL, axis_s REAL, axis_v REAL, axis_r REAL,
 PRIMARY KEY(cik,as_of_date,engine_version)
);
