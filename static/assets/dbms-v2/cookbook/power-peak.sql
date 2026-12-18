SELECT name, ARG_MAX(time, value) AS peak_time, MAX(value) AS peak_kw
FROM EDGE_POWER WHERE name = 'LINE1'
GROUP BY name;
