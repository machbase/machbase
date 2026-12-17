SELECT name, time, value,
       value / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS ratio,
       ROUND((value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time))
             / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 100, 2) AS change_pct
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       CASE WHEN prev_value IS NULL OR prev_value = 0 THEN NULL
            ELSE ROUND((value - prev_value) / prev_value * 100, 2)
       END AS change_pct
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
