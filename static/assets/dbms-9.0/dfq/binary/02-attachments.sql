SELECT NAME, MEDIA_TYPE, SIZE, LOG_TIME, CREATE_TIME
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments'
)
ORDER BY LOG_TIME;

SELECT DATA
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments',
    'type.DATA=BINARY'
)
WHERE NAME = 'front.jpg'
LIMIT 1;
