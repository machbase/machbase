-- 匿名 FTP で CSV を読む
SELECT id, v
FROM READ(
    'source=${DFQ_FTP_ANON}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- FTP で .netrc のアカウントを使う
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

-- 明示的な FTP TLS で CSV を読む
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

-- 接続開始時から TLS を使用する FTPS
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

-- FTPS で Parquet を読む
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- TFTP で小さい CSV を読む
SELECT id, v
FROM READ(
    'source=${DFQ_TFTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
