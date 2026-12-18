-- 任意の手順です。2 か所とも書き込み可能なディレクトリと同じ新規ファイル名を指定します。
COPY (
    SELECT e.event_id, e.code, r.temp, vib[1] AS y_axis
    FROM ED9_EVENT e TIMESTAMP(occurred_at)
    ASOF JOIN ED9_READING r
    ON e.code = r.name TOLERANCE 5m
    WHERE e.event_id = 701
) TO FILE '/srv/export/press-701.csv' FORMAT CSV;

SELECT event_id, code, temp, y_axis
FROM READ('/srv/export/press-701.csv', 'format=csv', 'header=true');
