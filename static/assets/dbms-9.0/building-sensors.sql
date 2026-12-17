-- Machbase 9.0 Standard. Run in an empty test schema. The last step drops the five example tables.

CREATE TRANSACTION TABLE BIM_NODE (
    node_id LONG PRIMARY KEY, parent_id LONG, tag_name VARCHAR(80)
);
INSERT INTO BIM_NODE VALUES (4, 0, NULL);
INSERT INTO BIM_NODE VALUES (40, 4, NULL);
INSERT INTO BIM_NODE VALUES (5, 40, 'M5');
INSERT INTO BIM_NODE VALUES (6, 40, 'M6');
INSERT INTO BIM_NODE VALUES (7, 4, 'M5');

CREATE TAG TABLE BIM_USAGE (
    name VARCHAR(80) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 01:00:00'), 2);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 02:00:00'), 9);
INSERT INTO BIM_USAGE VALUES ('M9', TO_DATE('2026-01-01 01:00:00'), 100);
EXEC TABLE_FLUSH(BIM_USAGE);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, t.sensor, COUNT(*) AS samples, SUM(d.value) AS total_value
FROM tree t JOIN BIM_USAGE d ON t.sensor = d.name
GROUP BY t.id, t.sensor ORDER BY t.id;

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
)
SELECT s.sensor, COUNT(d.name) AS samples, SUM(d.value) AS total_value
FROM sensors s LEFT JOIN BIM_USAGE d
    ON d.name = s.sensor
   AND d.time >= TO_DATE('2026-01-01')
   AND d.time < TO_DATE('2026-01-02')
GROUP BY s.sensor ORDER BY s.sensor;

CREATE LOG TABLE BIM_ALARM (sensor VARCHAR(80), code INTEGER);
INSERT INTO BIM_ALARM VALUES ('M5', 101);
INSERT INTO BIM_ALARM VALUES ('M5', 102);
INSERT INTO BIM_ALARM VALUES ('M5', 103);
EXEC TABLE_FLUSH(BIM_ALARM);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
),
usage_by_name AS (
    SELECT s.sensor, SUM(d.value) AS total_value
    FROM sensors s JOIN BIM_USAGE d ON d.name = s.sensor
    WHERE d.time >= TO_DATE('2026-01-01') AND d.time < TO_DATE('2026-01-02')
    GROUP BY s.sensor
),
alarms AS (
    SELECT s.sensor, COUNT(*) AS alarm_count
    FROM sensors s JOIN BIM_ALARM a ON a.sensor = s.sensor
    GROUP BY s.sensor
)
SELECT u.sensor, u.total_value, a.alarm_count
FROM usage_by_name u LEFT JOIN alarms a ON u.sensor = a.sensor
ORDER BY u.sensor;

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT t.sensor
FROM tree t
WHERE t.sensor IS NOT NULL
  AND EXISTS (SELECT 1 FROM BIM_ALARM a WHERE a.sensor = t.sensor)
ORDER BY t.sensor;

CREATE LOOKUP TABLE BIM_ASSET (node_id LONG PRIMARY KEY, model VARCHAR(16));
CREATE VOLATILE TABLE BIM_STATE (node_id LONG PRIMARY KEY, is_online INTEGER);
INSERT INTO BIM_ASSET VALUES (5, 'PUMP');
INSERT INTO BIM_ASSET VALUES (6, 'FAN');
INSERT INTO BIM_STATE VALUES (5, 1);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, a.model, t.sensor, s.is_online, m.name AS registered_name
FROM tree t JOIN BIM_ASSET a ON t.id = a.node_id
LEFT JOIN BIM_STATE s ON t.id = s.node_id
LEFT JOIN BIM_USAGE METADATA m ON t.sensor = m.name
ORDER BY t.id;

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL ORDER BY sensor;

SELECT COUNT(*), SUM(value) FROM BIM_USAGE
WHERE name IN ('M5', 'M6')
  AND time >= TO_DATE('2026-01-01')
  AND time < TO_DATE('2026-01-02');

DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
