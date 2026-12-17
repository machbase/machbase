SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
