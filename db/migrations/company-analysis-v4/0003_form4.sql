CREATE TABLE IF NOT EXISTS company_form4_v4 (
 cik TEXT NOT NULL CHECK(length(cik)=10 AND cik NOT GLOB '*[^0-9]*' AND cik<>'0000000000'),
 as_of_date TEXT NOT NULL CHECK(length(as_of_date)=10 AND date(as_of_date,'+0 days') IS NOT NULL AND date(as_of_date,'+0 days')=as_of_date),
 status TEXT NOT NULL CHECK(status IN ('READY','MISSING')),
 buy_count INTEGER,
 sell_count INTEGER,
 buy_shares REAL,
 sell_shares REAL,
 PRIMARY KEY(cik,as_of_date),
 CHECK((status='MISSING' AND buy_count IS NULL AND sell_count IS NULL AND buy_shares IS NULL AND sell_shares IS NULL)
 OR (status='READY' AND buy_count IS NOT NULL AND sell_count IS NOT NULL AND buy_shares IS NOT NULL AND sell_shares IS NOT NULL AND typeof(buy_count)='integer' AND typeof(sell_count)='integer' AND buy_count>=0 AND sell_count>=0 AND buy_shares>=0 AND sell_shares>=0 AND buy_shares<1e308 AND sell_shares<1e308))
);
