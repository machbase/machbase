SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
)
WHERE data IS NULL;

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
)
WHERE LENGTH(data) > 100;

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.payload=data', 'type.payload=BINARY'
)
WHERE LENGTH(payload) > 100;

SELECT COUNT(LENGTH(payload)) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.payload=data', 'type.payload=BINARY'
);
