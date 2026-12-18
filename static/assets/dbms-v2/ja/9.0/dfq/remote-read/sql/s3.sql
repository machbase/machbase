-- S3 の共有設定ファイルからプロファイルを指定
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- プロファイルを指定せず環境の設定を使用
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

-- 明示したオプションでプロファイルのアドレス形式を上書き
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

-- ホスト名にバケット名を含めて読む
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

-- オブジェクトの直接の HTTPS URL に SigV4 を適用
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

-- 公開 S3 オブジェクトを匿名で読む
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

-- 公開オブジェクトの直接の HTTPS アドレスを使用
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

-- オブジェクトキーの空白をエンコード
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

-- 発行済みの署名付き HTTPS URL で読む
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

-- 署名付き URL の結果表示を確認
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
