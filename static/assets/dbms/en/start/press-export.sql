-- Optional. Set both paths to the same new file in a writable directory.
COPY (
    SELECT e.event_id, e.code, r.temp, vib[1] AS y_axis
    FROM ED9_EVENT e TIMESTAMP(occurred_at)
    ASOF JOIN ED9_READING r
    ON e.code = r.name TOLERANCE 5m
    WHERE e.event_id = 701
) TO FILE '/srv/export/press-701.csv' FORMAT CSV;

SELECT event_id, code, temp, y_axis
FROM READ('/srv/export/press-701.csv', 'format=csv', 'header=true');
