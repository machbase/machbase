-- HTTP와 HTTPS 혼합
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTPS}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 일반 경로와 file URI 혼합
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 동일 URL 반복
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- source 옵션 중복
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/multi-1.csv',
    'source=${DFQ_HTTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 스키마 불일치
SELECT *
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-mismatch.csv',
    'format=csv',
    'header=true',
    'union_by_name=false'
);

-- 두 번째 파일 누락
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/missing.csv',
    'header=true'
)
ORDER BY id;

-- 서로 다른 형식
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 형식 판별 실패
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 손상된 Parquet
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);
