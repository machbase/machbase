INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:00'), 22);
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:15'), 28);
EXEC TABLE_FLUSH(V2_TEMPS);

SELECT name, time, value
FROM V2_TEMPS
LATEST ON time PARTITION BY name
ORDER BY name;

SELECT name, time, value,
       value - LAG(value, 1) OVER (
           PARTITION BY name ORDER BY time
       ) AS delta
FROM V2_TEMPS
ORDER BY name, time;
