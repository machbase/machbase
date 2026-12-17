-- 로컬 CSV 두 개를 위치 인자로 지정
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 로컬 CSV 목록을 sources로 지정
SELECT id, v
FROM READ(
    'sources=${DFQ_FILES}/multi-1.csv,${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 일반 경로의 glob
SELECT id, v FROM READ('${DFQ_FILES}/multi-[12].csv', 'header=true') ORDER BY id;

-- file URI 두 개 조회
SELECT id, v
FROM READ(
    '${DFQ_FILE_URI}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- file URI 목록의 집계
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'sources=${DFQ_FILE_URI}/multi-1.csv,${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
);

-- HTTP CSV 두 개 조회
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-2.csv',
    'format=csv',
    'header=true'
)
ORDER BY id;

-- HTTP JSON 자동 판별
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-1.json,${DFQ_HTTP}/multi-2.json'
)
ORDER BY id;

-- HTTPS Parquet 위치 인자와 명시한 형식
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    '${DFQ_HTTPS}/multi-1.parquet',
    '${DFQ_HTTPS}/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- HTTPS Parquet 목록 자동 판별
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=${DFQ_HTTPS}/multi-1.parquet,${DFQ_HTTPS}/multi-2.parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 두 개의 READ를 UNION ALL로 비교
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
) files;

-- CSV와 JSON을 각각 읽어 합치기
SELECT id, v FROM (
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-2.json', 'format=json')
) files ORDER BY id;

-- 익명 FTP 파일 두 개 조회
SELECT id, v
FROM READ(
    '${DFQ_FTP_ANON}/multi-1.csv',
    '${DFQ_FTP_ANON}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 계정 FTP 파일 두 개 조회
SELECT id, v
FROM READ(
    'sources=${DFQ_FTP}/multi-1.csv,${DFQ_FTP}/multi-2.csv',
    'header=true',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- 명시적 TLS 파일 두 개 조회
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

-- FTPS 파일 두 개 조회
SELECT id, v
FROM READ(
    'sources=${DFQ_FTPS}/multi-1.csv,${DFQ_FTPS}/multi-2.csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- TFTP 파일 두 개 조회
SELECT id, v
FROM READ(
    '${DFQ_TFTP}/multi-1.csv',
    '${DFQ_TFTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- S3 CSV 위치 인자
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

-- S3 CSV 목록 자동 판별
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.csv,s3://dfq-lab-data/multi-2.csv',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- S3 JSON 목록 자동 판별
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.json,s3://dfq-lab-data/multi-2.json',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- S3 Parquet 두 객체 집계
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-2.parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 다른 경로의 중복 행 유지
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-repeat.csv',
    'header=true'
);

-- 역순 지정 후 ID 정렬
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-2.csv,${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- 입력 순서와 파일명
SELECT id, filename
FROM READ(
    '${DFQ_HTTP}/multi-2.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true',
    'filename=true'
);

-- 사전 서명 HTTPS 두 개
SELECT id, v
FROM READ(
    '${DFQ_SIGNED_A}',
    '${DFQ_SIGNED_B}',
    'format=csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;
