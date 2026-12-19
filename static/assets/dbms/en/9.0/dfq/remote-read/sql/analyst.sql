-- Local file URI and directory privileges
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Request without server credentials
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Read S3 with profile privileges
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab'
)
ORDER BY id;

-- Read S3 with environment variable privileges
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Read FTPS with NETRC privileges
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Check the view caller's endpoint privileges
SELECT id, v FROM SYS.DFQ_REMOTE_LAB_VIEW ORDER BY id;
