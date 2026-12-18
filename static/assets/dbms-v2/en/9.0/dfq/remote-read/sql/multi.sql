-- Pass two local CSV files as positional arguments
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Pass a list of local CSV files in sources
SELECT id, v
FROM READ(
    'sources=${DFQ_FILES}/multi-1.csv,${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Use a glob in an ordinary path
SELECT id, v FROM READ('${DFQ_FILES}/multi-[12].csv', 'header=true') ORDER BY id;

-- Query two file URIs
SELECT id, v
FROM READ(
    '${DFQ_FILE_URI}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Aggregate a list of file URIs
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'sources=${DFQ_FILE_URI}/multi-1.csv,${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
);

-- Read two CSV files over HTTP
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-2.csv',
    'format=csv',
    'header=true'
)
ORDER BY id;

-- Detect JSON over HTTP automatically
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-1.json,${DFQ_HTTP}/multi-2.json'
)
ORDER BY id;

-- Pass HTTPS Parquet files as positional arguments and set the format
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    '${DFQ_HTTPS}/multi-1.parquet',
    '${DFQ_HTTPS}/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- Detect a list of HTTPS Parquet files automatically
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=${DFQ_HTTPS}/multi-1.parquet,${DFQ_HTTPS}/multi-2.parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- Compare two READ calls joined with UNION ALL
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
) files;

-- Read CSV and JSON separately and combine the results
SELECT id, v FROM (
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-2.json', 'format=json')
) files ORDER BY id;

-- Read two files using anonymous FTP
SELECT id, v
FROM READ(
    '${DFQ_FTP_ANON}/multi-1.csv',
    '${DFQ_FTP_ANON}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Read two files using an FTP account
SELECT id, v
FROM READ(
    'sources=${DFQ_FTP}/multi-1.csv,${DFQ_FTP}/multi-2.csv',
    'header=true',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read two files with explicit TLS
SELECT id, v
FROM READ(
    '${DFQ_EXPLICIT}/multi-1.csv',
    '${DFQ_EXPLICIT}/multi-2.csv',
    'header=true',
    'source.ftp.tls=required',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read two files over FTPS
SELECT id, v
FROM READ(
    'sources=${DFQ_FTPS}/multi-1.csv,${DFQ_FTPS}/multi-2.csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read two files over TFTP
SELECT id, v
FROM READ(
    '${DFQ_TFTP}/multi-1.csv',
    '${DFQ_TFTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- Pass S3 CSV objects as positional arguments
SELECT id, v
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.csv',
    'format=csv',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Detect a list of S3 CSV objects automatically
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.csv,s3://dfq-lab-data/multi-2.csv',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Detect a list of S3 JSON objects automatically
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.json,s3://dfq-lab-data/multi-2.json',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- Aggregate two S3 Parquet objects
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-2.parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- Keep duplicate rows from different paths
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-repeat.csv',
    'header=true'
);

-- Supply files in reverse order and sort by ID
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-2.csv,${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- Input order and file names
SELECT id, filename
FROM READ(
    '${DFQ_HTTP}/multi-2.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true',
    'filename=true'
);

-- Two presigned HTTPS URLs
SELECT id, v
FROM READ(
    '${DFQ_SIGNED_A}',
    '${DFQ_SIGNED_B}',
    'format=csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;
