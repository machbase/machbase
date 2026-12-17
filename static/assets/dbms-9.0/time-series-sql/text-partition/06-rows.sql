CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       SUM(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_sum,
       AVG(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM DOC_MQTT
ORDER BY seq;

DROP TABLE DOC_MQTT;
