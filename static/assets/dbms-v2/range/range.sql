-- 로컬 실습 서비스에 연결한 전용 DB에서 한 문장씩 실행합니다.
-- 처음 세 문장에는 CSV와 JSONL 표본만 필요합니다.
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG'
) LIMIT 3;

SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.jsonl', 'format=jsonl',
    'sample_size=100'
) LIMIT 3;

SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG', 'source.consistency=strong'
) LIMIT 3;

-- 아래 문장은 --parquet와 --mcap으로 파일을 지정했을 때만 실행합니다.
SELECT id FROM READ(
    'http://127.0.0.1:18126/measurements.parquet',
    'format=parquet', 'validate_columns=projected'
) WHERE v = 20;

SELECT COUNT(*) AS n FROM READ(
    'http://127.0.0.1:18126/frame.mcap',
    'format=mcap', 'topic=/frame', 'remote_range=true'
);
