-- ローカル CSV 2 件を位置引数に指定
SELECT id, v
FROM READ(
    '${DFQ_FILES}/multi-1.csv',
    '${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- ローカル CSV のリストを sources に指定
SELECT id, v
FROM READ(
    'sources=${DFQ_FILES}/multi-1.csv,${DFQ_FILES}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- 通常のパスで glob を使用
SELECT id, v FROM READ('${DFQ_FILES}/multi-[12].csv', 'header=true') ORDER BY id;

-- 2 件の file URI を検索
SELECT id, v
FROM READ(
    '${DFQ_FILE_URI}/multi-1.csv',
    '${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- file URI リストの集計
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'sources=${DFQ_FILE_URI}/multi-1.csv,${DFQ_FILE_URI}/multi-2.csv',
    'header=true'
);

-- HTTP で CSV を 2 件読む
SELECT id, v
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-2.csv',
    'format=csv',
    'header=true'
)
ORDER BY id;

-- HTTP の JSON を自動判別
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-1.json,${DFQ_HTTP}/multi-2.json'
)
ORDER BY id;

-- HTTPS Parquet の位置引数と明示的な形式
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    '${DFQ_HTTPS}/multi-1.parquet',
    '${DFQ_HTTPS}/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- HTTPS Parquet リストの形式を自動判別
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=${DFQ_HTTPS}/multi-1.parquet,${DFQ_HTTPS}/multi-2.parquet',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 2 つの READ を UNION ALL で比較
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=${DFQ_HTTPS}/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=${DFQ_CA}', 'source.consistency=strong')
) files;

-- CSV と JSON を個別に読み、結果を結合
SELECT id, v FROM (
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=${DFQ_HTTP}/multi-2.json', 'format=json')
) files ORDER BY id;

-- 匿名 FTP で 2 ファイルを読む
SELECT id, v
FROM READ(
    '${DFQ_FTP_ANON}/multi-1.csv',
    '${DFQ_FTP_ANON}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- アカウントを使って FTP で 2 ファイルを読む
SELECT id, v
FROM READ(
    'sources=${DFQ_FTP}/multi-1.csv,${DFQ_FTP}/multi-2.csv',
    'header=true',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- 明示的 TLS で 2 ファイルを読む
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

-- FTPS で 2 ファイルを読む
SELECT id, v
FROM READ(
    'sources=${DFQ_FTPS}/multi-1.csv,${DFQ_FTPS}/multi-2.csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}',
    'source.ftp.netrc_file=${DFQ_NETRC}'
)
ORDER BY id;

-- TFTP で 2 ファイルを読む
SELECT id, v
FROM READ(
    '${DFQ_TFTP}/multi-1.csv',
    '${DFQ_TFTP}/multi-2.csv',
    'header=true'
)
ORDER BY id;

-- S3 の CSV を位置引数で指定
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

-- S3 CSV リストを自動判別
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.csv,s3://dfq-lab-data/multi-2.csv',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- S3 JSON リストを自動判別
SELECT id, v
FROM READ(
    'sources=s3://dfq-lab-data/multi-1.json,s3://dfq-lab-data/multi-2.json',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;

-- S3 の Parquet 2 オブジェクトの集計
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-2.parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=${DFQ_CA}'
);

-- 異なるパスの重複行を保持
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    '${DFQ_HTTP}/multi-1.csv',
    '${DFQ_HTTP}/multi-repeat.csv',
    'header=true'
);

-- 逆順で指定してから ID で整列
SELECT id, v
FROM READ(
    'sources=${DFQ_HTTP}/multi-2.csv,${DFQ_HTTP}/multi-1.csv',
    'header=true'
)
ORDER BY id;

-- 入力順とファイル名
SELECT id, filename
FROM READ(
    '${DFQ_HTTP}/multi-2.csv',
    '${DFQ_HTTP}/multi-1.csv',
    'header=true',
    'filename=true'
);

-- 署名付き HTTPS URL 2 件
SELECT id, v
FROM READ(
    '${DFQ_SIGNED_A}',
    '${DFQ_SIGNED_B}',
    'format=csv',
    'header=true',
    'source.tls.ca_file=${DFQ_CA}'
)
ORDER BY id;
