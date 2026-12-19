-- Read CSV over HTTP
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Read Parquet over HTTPS
SELECT id, v
FROM READ(
    'source=${DFQ_HTTPS}/measurements.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Return one row from a Parquet file over HTTP
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.parquet',
    'format=parquet'
)
LIMIT 1;

-- Compare reference values in local and remote Parquet files
SELECT COUNT(*) AS N, SUM(v) AS TOTAL
FROM READ(
    'source=${DFQ_HTTP}/measurements.parquet',
    'format=parquet'
);

-- Verify an HTTP source with SHA-256
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.parquet',
    'format=parquet',
    'source.consistency=strong',
    'source.expected_revision=sha256:${DFQ_PARQUET_SHA}'
)
ORDER BY id;

-- Read a remote JSONL file as rows
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.jsonl',
    'format=jsonl',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Generate column names for blank CSV headers
SELECT id, c2, unit, c4
FROM READ('source=${DFQ_HTTP}/blank-header.csv',
          'format=csv', 'header=true', 'type.id=LONG', 'type.c2=LONG');

-- Resolve a generated TSV header that conflicts with an existing name
SELECT id, c2_2, c2
FROM READ('source=${DFQ_HTTP}/colliding-header.tsv', 'format=tsv',
          'header=true', 'type.id=LONG', 'type.c2_2=LONG', 'type.c2=LONG');

-- Follow an HTTP redirect to another permitted address
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/redirect.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Check the original Parquet size in RAW mode
SELECT _TOTAL_SIZE AS TOTAL_BYTES
FROM READ('source=${DFQ_HTTP}/measurements.parquet', 'mode=raw')
LIMIT 1;
