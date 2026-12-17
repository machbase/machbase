CREATE LOG TABLE DOC_CAMERA (image BINARY);

INSERT INTO DOC_CAMERA
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);

SELECT COUNT(*) AS cnt, MIN(LENGTH(image)) AS smallest,
       MAX(LENGTH(image)) AS largest
FROM DOC_CAMERA;

DROP TABLE DOC_CAMERA;
