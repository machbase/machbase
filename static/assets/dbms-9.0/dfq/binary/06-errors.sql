SELECT items
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.items=BINARY'
);

SELECT d
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]'
)
LIMIT 2;
