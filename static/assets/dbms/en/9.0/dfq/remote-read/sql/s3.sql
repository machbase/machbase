-- Select a profile from the shared S3 configuration
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Use environment settings without naming a profile
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Override the profile's addressing style with an explicit option
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.s3.endpoint=${DFQ_S3}',
    'source.s3.region=us-east-1',
    'source.s3.addressing_style=path',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Use the bucket name in the host name
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.s3.addressing_style=virtual',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Apply SigV4 to a direct HTTPS object URL
SELECT id, v
FROM READ(
    'source=${DFQ_S3}/dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.s3.auth=sigv4',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Read a public S3 object anonymously
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-public/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.endpoint=${DFQ_S3}',
    'source.s3.region=us-east-1',
    'source.s3.auth=anonymous',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Use the direct HTTPS address of a public object
SELECT id, v
FROM READ(
    'source=${DFQ_S3}/dfq-lab-public/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Encode a space in an object key
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Read with a presigned HTTPS URL
SELECT id, v
FROM READ(
    'source=${DFQ_SIGNED}',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Inspect the displayed result for a presigned URL
SELECT CASE WHEN _SOURCE LIKE '%X-Amz-Signature%' THEN 0 ELSE 1 END AS MASKED
FROM READ(
    'source=${DFQ_SIGNED}',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}',
    'columns=envelope'
)
LIMIT 1;
