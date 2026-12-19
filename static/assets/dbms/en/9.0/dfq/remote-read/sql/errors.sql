-- Missing HTTP file
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/missing.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- TLS file option with plain HTTP
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Missing CA file
SELECT id, v
FROM READ(
    'source=${DFQ_HTTPS}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}.missing'
)
ORDER BY id;

-- Source differs from the expected SHA-256 digest
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.parquet',
    'format=parquet',
    'source.expected_revision=sha256:0000000000000000000000000000000000000000000000000000000000000000'
)
ORDER BY id;

-- Plaintext option with implicit FTPS
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.tls=none'
)
ORDER BY id;

-- FTP option with TFTP
SELECT id, v
FROM READ(
    'source=${DFQ_TFTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.tls=required'
)
ORDER BY id;

-- Explicit S3 profile that does not exist
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-missing',
    'source.s3.endpoint=${DFQ_S3}',
    'source.s3.region=us-east-1',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Addressing style with a complete S3 HTTPS URL
SELECT id, v
FROM READ(
    'source=${DFQ_S3}/dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.s3.addressing_style=path',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Separate profile with a presigned URL
SELECT id, v
FROM READ(
    'source=${DFQ_SIGNED}',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;
