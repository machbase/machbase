SELECT name, time, delta
FROM (
    SELECT name, time,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM EDGE_MOTOR
) D
WHERE ABS(delta) >= 5
ORDER BY time;
