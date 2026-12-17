SELECT name, time, value,
       value - prev_value AS delta, ABS(value - prev_value) AS distance
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
