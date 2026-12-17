SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;

SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.json',
          'format=json', 'type.topic=TEXT')
ORDER BY id;

SELECT id, ROW_NUMBER() OVER (PARTITION BY path ORDER BY id) AS rn
FROM READ('/srv/dfq/text-partition/paths.csv',
          'format=csv', 'header=true', 'type.path=TEXT')
ORDER BY id;

SELECT topic, ts, ts - prev_ts AS gap_ns
FROM (
    SELECT topic, CAST(log_time AS LONG) AS ts,
           LAG(CAST(log_time AS LONG), 1) OVER (
               PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
           ) AS prev_ts
    FROM READ('/srv/dfq/text-partition/topics.mcap',
              'format=mcap', 'target=messages')
) Q
ORDER BY ts;
