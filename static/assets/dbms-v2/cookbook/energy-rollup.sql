CREATE ROLLUP EDGE_RU ON EDGE_POWER(value) INTERVAL 1 MIN;
ALTER ROLLUP EDGE_RU FORCE;
SELECT name, ROLLUP('min', 2, time) AS bucket, COUNT(value) AS n,
       AVG(value) AS mean_kw
FROM EDGE_POWER
GROUP BY name, bucket
ORDER BY name, bucket;
