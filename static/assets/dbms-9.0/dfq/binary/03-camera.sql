SELECT TOPIC, SCHEMA_NAME, MESSAGE_ENCODING
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=topics'
);

SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;

SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
