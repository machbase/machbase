-- 1. 停止時点で現場アプリが受信していた測定値から選択します。
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN (
    SELECT * FROM ED9_READING
    WHERE received_at <= TO_DATE('2026-03-01 10:00:00')
) r TIMESTAMP(ts)
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;

-- 2. 遅れて届いた記録も含めて、停止直前の測定値を選び直します。
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN ED9_READING r
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;

-- 3. 同じ設備で停止前に完了した最後の作業を調べます。
SELECT e.code, m.model, m.cell, w.job_id, w.part, w.closed_at
FROM ED9_EVENT e
JOIN ED9_MACHINE m ON e.code = m.code
JOIN ED9_WORK w ON w.code = e.code AND w.closed_at <= e.occurred_at
WHERE e.event_id = 701
ORDER BY w.closed_at DESC, w.job_id DESC
LIMIT 1;

-- 4. 設備台帳で確認した機種の資料を検索します。
SELECT r.doc_id, r.revision, r.body, r.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE ED9_NOTES, VECTOR embedding, QUERY_VECTOR TO_VECTOR('[1,0,0]', 3),
    SPACE 'press-demo', METRIC COSINE, MODE EXACT, FILTER(model='MX7'), TOP_K 2
) r ORDER BY r.__SEARCH_VECTOR_DISTANCE, r.doc_id;
