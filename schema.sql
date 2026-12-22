PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS product(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS movement(
 id INTEGER PRIMARY KEY, day TEXT NOT NULL, product_id INTEGER NOT NULL REFERENCES product,
 market TEXT CHECK(market IN ('Ozon','WB')), -- NULL means receipt
 qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>0),
 fee INTEGER NOT NULL DEFAULT 0 CHECK(fee>=0),
 shipping INTEGER NOT NULL DEFAULT 0 CHECK(shipping>=0),
 ads INTEGER NOT NULL DEFAULT 0 CHECK(ads>=0),
 CHECK(market IS NOT NULL OR fee+shipping+ads=0)
);
CREATE INDEX IF NOT EXISTS timeline ON movement(day,id);
CREATE TEMP TABLE allocation(
 sale INTEGER NOT NULL, batch INTEGER NOT NULL,
 units INTEGER NOT NULL CHECK(units>0), PRIMARY KEY(sale,batch)
);

