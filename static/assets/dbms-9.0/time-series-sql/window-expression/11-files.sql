SELECT id, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS diff
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;

SELECT topic, CAST(log_time AS LONG) AS ts,
       CAST(log_time AS LONG) - LAG(CAST(log_time AS LONG), 1) OVER (
           PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
       ) AS gap_ns
FROM READ('/srv/dfq/text-partition/topics.mcap',
          'format=mcap', 'target=messages')
ORDER BY ts;
