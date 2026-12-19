-- HTTP と HTTPS の混在
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTPS}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 通常のパスと file URI の混在
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 同じ URL の繰り返し
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- source オプションの重複
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/multi-1.csv',
    'source=${DFQ_HTTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- スキーマの不一致
SELECT *
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-mismatch.csv',
    'format=csv',
    'header=true',
    'union_by_name=false'
);

-- 2 番目のファイルがない
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/missing.csv',
    'header=true'
)
ORDER BY id;

-- 異なる形式の混在
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 形式判別の失敗
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 破損した Parquet ファイル
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);
