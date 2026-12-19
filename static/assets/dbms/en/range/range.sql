-- Run one statement at a time in a dedicated database connected to the local practice service.
-- The first three statements require only the CSV and JSONL samples.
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

-- Run the following statements only after supplying files with --parquet and --mcap.
SELECT id FROM READ(
    'http://127.0.0.1:18126/measurements.parquet',
    'format=parquet', 'validate_columns=projected'
) WHERE v = 20;

SELECT COUNT(*) AS n FROM READ(
    'http://127.0.0.1:18126/frame.mcap',
    'format=mcap', 'topic=/frame', 'remote_range=true'
);
