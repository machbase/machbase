SELECT topic, COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/topics.mcap', 'format=mcap', 'target=messages'
)
GROUP BY topic
ORDER BY topic;
