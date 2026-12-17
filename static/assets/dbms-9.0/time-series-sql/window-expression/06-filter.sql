SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM DOC_LAG_SENSOR
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;

SELECT name, time, value, delta
FROM (
    SELECT name, time, value,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM DOC_LAG_SENSOR
) q
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;

SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM DOC_LAG_SENSOR
ORDER BY delta DESC NULLS LAST, name, time;
