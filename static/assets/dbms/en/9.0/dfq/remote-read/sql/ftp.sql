-- Read CSV using anonymous FTP
SELECT id, v
FROM READ(
    'source=${DFQ_FTP_ANON}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- Use a .netrc account with FTP
SELECT id, v
FROM READ(
    'source=${DFQ_FTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read CSV with explicit FTP TLS
SELECT id, v
FROM READ(
    'source=${DFQ_EXPLICIT}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.ftp.tls=required',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Use FTPS with TLS from the start of the connection
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read Parquet over FTPS
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- Read a small CSV file over TFTP
SELECT id, v
FROM READ(
    'source=${DFQ_TFTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
