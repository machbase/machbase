CREATE LOG TABLE measurements (device_id VARCHAR(16), sample_id INTEGER, value INTEGER);
INSERT INTO measurements VALUES ('A', 99, 10);
INSERT INTO measurements VALUES ('A', 100, 5);

SELECT device_id, sample_id,
       SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
FROM measurements
WHERE sample_id >= 100
ORDER BY device_id, sample_id;

SELECT device_id, sample_id, running_sum
FROM (
    SELECT device_id, sample_id,
           SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
    FROM measurements
) m
WHERE sample_id >= 100
ORDER BY device_id, sample_id;

DROP TABLE measurements;
