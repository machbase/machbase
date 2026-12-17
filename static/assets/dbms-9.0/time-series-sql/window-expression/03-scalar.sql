SELECT name, time, value,
       ABS(LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS prev_abs,
       ROUND(-LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 1.5, 1) AS scaled,
       CAST(LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS DOUBLE) AS prev_cast
FROM DOC_LAG_SENSOR
ORDER BY name, time;
