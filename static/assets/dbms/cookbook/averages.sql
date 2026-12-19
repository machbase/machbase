SELECT name, time, value,
       AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM EDGE_MOTOR
WHERE name = 'M1' ORDER BY time;
