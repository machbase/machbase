-- サーバー上のパスで CSV を読む
SELECT id, v
FROM READ(
    'source=${DFQ_FILES}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- 同じ CSV を file URI で読む
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- URI の空白を %20 で表す
SELECT id, v
FROM READ(
    'source=${DFQ_FILE_URI}/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;

-- ファイルパスで %20 をそのまま使う
SELECT id, v
FROM READ(
    'source=${DFQ_FILES}/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
