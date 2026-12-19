-- 存在しない HTTP ファイル
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/missing.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- 平文 HTTP に TLS ファイルオプションを指定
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

-- 存在しない CA ファイル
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

-- 元ファイルの SHA-256 が期待値と異なる
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.parquet',
    'format=parquet',
    'source.expected_revision=sha256:0000000000000000000000000000000000000000000000000000000000000000'
)
ORDER BY id;

-- 暗黙的な FTPS に平文オプションを指定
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

-- TFTP に FTP オプションを指定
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

-- 存在しない S3 プロファイルを明示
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

-- 完全な S3 HTTPS URL にアドレス形式を指定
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

-- 署名付き URL に別のプロファイルを指定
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
