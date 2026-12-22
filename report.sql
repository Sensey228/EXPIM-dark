-- Aggregate batches first so a split sale is counted once.
WITH costs AS (
 SELECT a.sale, SUM(a.units*b.price) AS cost
 FROM allocation a JOIN movement b ON b.id=a.batch GROUP BY a.sale
)
SELECT m.*, p.name, m.price*m.qty AS revenue, c.cost,
 m.fee+m.shipping+m.ads AS expense,
 m.price*m.qty-c.cost-m.fee-m.shipping-m.ads AS profit
FROM movement m JOIN costs c ON c.sale=m.id JOIN product p ON p.id=m.product_id
WHERE m.day BETWEEN ? AND ? ORDER BY m.day,m.id;

