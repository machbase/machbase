-- ローカル file URI とディレクトリ権限
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- サーバー認証情報を使用しないリクエスト
SELECT id, v
FROM READ(
    'source=${DFQ_HTTP}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- プロファイル権限で S3 を読む
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG',
    'source.s3.profile=dfq-lab'
)
ORDER BY id;

-- 環境変数の権限で S3 を読む
SELECT id, v
FROM READ(
    'source=s3://dfq-lab-data/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- NETRC 権限で FTPS を読む
SELECT id, v
FROM READ(
    'source=${DFQ_FTPS}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- VIEW の実行ユーザーのアドレス権限
SELECT id, v FROM SYS.DFQ_REMOTE_LAB_VIEW ORDER BY id;
