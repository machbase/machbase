-- Mix HTTP and HTTPS
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTPS}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Mix plain paths and file URIs
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Repeat the same URL
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- Duplicate source options
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/multi-1.csv',
    'source=${DFQ_HTTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Incompatible schemas
SELECT *
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-mismatch.csv',
    'format=csv',
    'header=true',
    'union_by_name=false'
);

-- Missing second file
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/missing.csv',
    'header=true'
)
ORDER BY id;

-- Mixed file formats
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- Format detection fails
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- Corrupt Parquet file
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);
