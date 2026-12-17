SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(data) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS messages, COUNT(reading) AS non_null
FROM READ(
    '/srv/dfq/mcap-count/nullable.mcap', 'format=mcap', 'topic=/sensor'
);
