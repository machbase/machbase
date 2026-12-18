SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM EDGE_MOTOR ORDER BY name, time;
