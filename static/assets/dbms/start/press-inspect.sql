-- 1. 정지 당시 현장 앱이 수신한 측정에서 선택
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN (
    SELECT * FROM ED9_READING
    WHERE received_at <= TO_DATE('2026-03-01 10:00:00')
) r TIMESTAMP(ts)
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;

-- 2. 뒤늦게 수신한 기록까지 모아 정지 직전의 측정을 다시 선택
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN ED9_READING r
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;

-- 3. 같은 설비에서 정지 전에 끝난 마지막 작업
SELECT e.code, m.model, m.cell, w.job_id, w.part, w.closed_at
FROM ED9_EVENT e
JOIN ED9_MACHINE m ON e.code = m.code
JOIN ED9_WORK w ON w.code = e.code AND w.closed_at <= e.occurred_at
WHERE e.event_id = 701
ORDER BY w.closed_at DESC, w.job_id DESC
LIMIT 1;

-- 4. 설비 대장에서 확인한 모델의 참고 문서
SELECT r.doc_id, r.revision, r.body, r.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE ED9_NOTES, VECTOR embedding, QUERY_VECTOR TO_VECTOR('[1,0,0]', 3),
    SPACE 'press-demo', METRIC COSINE, MODE EXACT, FILTER(model='MX7'), TOP_K 2
) r ORDER BY r.__SEARCH_VECTOR_DISTANCE, r.doc_id;
