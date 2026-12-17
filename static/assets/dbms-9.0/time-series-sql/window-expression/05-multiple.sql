SELECT name, time, value,
       LAG(value, 1) OVER (PARTITION BY name ORDER BY time)
       + LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS neighbor_sum
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       ROW_NUMBER() OVER (PARTITION BY name ORDER BY time) - 1 AS row_index,
       value - FIRST_VALUE(value) OVER (PARTITION BY name ORDER BY time) AS since_first
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       value - AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS deviation
FROM DOC_LAG_SENSOR
ORDER BY name, time;
