---
type: dbms
title: Analyze files and load tables
weight: 80
toc: true
description: Aggregate readings and align them with historical data by time, then store the selected columns and images.
nextstep: ingestion/validate-load
aliases:
  - /dbms/dfq/analysis-load/
  - /dbms-9.0/dfq/analysis-load/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-figure "file" >}}

Inspect the readings first. Save them only after checking the keys, timestamps, and counts. In
particular, **all history for the same device** and **the latest reading as of a given time** require
different queries.

| Task | Exercise files |
|---|---|
| Join sensor CSV and JSON data by ID | [Basic sample files](/assets/dbms/en/9.0/dfq/samples.zip) |
| Find a DB reading at the reference time in a file | [Arrays and time joins](#read-storage-join) |
| Validate and load data | [Check the target](/dbms/ingestion/validate-load/) and [load the data](#store-selected) |
| Calculate the change from the previous reading on each line | [CSV by topic](#topic-files) |
| Save camera images | [MCAP file with actual images](#camera-binary) |

## Query just the range you need {#read-analysis}

Put `sensor.csv` and `sensor.json` under `/srv/dfq` on the DB server. Neither query creates a table.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG') WHERE id>=3;
SELECT A.id,A.v,B.label FROM READ('/srv/dfq/sensor.csv') A
 JOIN READ('/srv/dfq/sensor.json') B ON A.id=B.id ORDER BY A.id;
```

The first query sums the readings 30, 40, and 50 for IDs 3, 4, and 5, yielding `N=3` and `TOTAL=120`.
The JOIN matches 5 rows by id. Joining two large files can require significant memory. Narrow the
range first and check the execution plan and available resources.

## Join file observations with a stored table {#read-storage-join}

If a device has several historical readings, `LEFT JOIN` returns all matches for the key. `ASOF JOIN`
chooses the latest row at or before the file’s observation time. This example has one historical
row per device, so the results agree. Download the [complete exercise](/assets/dbms/en/9.0/array-read/samples.zip).
Use a dedicated database and put [anchors.csv](/assets/dbms-9.0/array-read/anchors.csv) and [payload.jsonl](/assets/dbms-9.0/array-read/payload.jsonl)
under `/srv/dfq/array-read/` on the server. The server account needs read access. Adjust the paths
in the SQL if necessary.

<figure class="dbms-figure">
<figcaption>Find each robot’s latest waveform at the file timestamp</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Match the waveforms for devices A and B at second 1 to file observations at second 2. Device C has no earlier record." viewBox="0 0 760 232" xmlns="http://www.w3.org/2000/svg">
<title>File timestamps and stored readings for three robots</title>
<text x="219" y="29" class="flow-label">DB · 00:00:01</text>
<text x="485" y="29" class="flow-label">File · 00:00:02</text>
<text x="655" y="29" class="flow-label">Result</text>
<g stroke="var(--chart)" stroke-width="2" stroke-dasharray="4 5" fill="none"><path d="M219 43 V211 M485 43 V211"/></g>
<g fill="var(--wash)"><rect x="99" y="51" width="240" height="37" rx="6"/><rect x="99" y="108" width="240" height="37" rx="6"/><rect x="99" y="165" width="240" height="37" rx="6"/></g>
<g stroke="var(--a)" fill="none" stroke-width="2"><path d="M485 70 H341 m7 -6 -7 6 7 6 M485 127 H341 m7 -6 -7 6 7 6"/></g>
<path d="M485 184 H341" stroke="var(--dim)" fill="none" stroke-width="2" stroke-dasharray="5 5"/>
<g fill="var(--b)"><circle cx="485" cy="70" r="6"/><circle cx="485" cy="127" r="6"/><circle cx="485" cy="184" r="6"/></g>
<text x="53" y="76">robot-a</text><text x="53" y="133">robot-b</text><text x="53" y="190">robot-c</text>
<text x="219" y="76">ID 1 · [10, NULL, 30]</text><text x="219" y="133">ID 2 · []</text><text x="219" y="190" class="flow-detail">No record</text>
<text x="655" y="76">3 elements</text><text x="655" y="133">Empty · length 0</text><text x="655" y="190">No match · NULL</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>robot-a</strong><br>Previous waveform [10, NULL, 30] · length 3</div>
<div><strong>robot-b</strong><br>Previous waveform [] · length 0</div>
<div><strong>robot-c</strong><br>No history · NULL</div>
</div>
<p>Times are in UTC on January 1, 2024. Look back from the reference time for a reading with the same key. An empty array and no matching history produce different results.</p>
</figure>

Run [the full SQL](/assets/dbms-9.0/array-read/read-join.sql) with `machsql -f read-join.sql`.

```sql
CREATE LOG TABLE M89_READ_HISTORY(ID LONG, DEVICE VARCHAR(32), TM DATETIME, A DOUBLE[65536]);
INSERT INTO M89_READ_HISTORY VALUES(1,'robot-a',FROM_TIMESTAMP(1704067201000000000),[10.0,NULL,30.0]);
INSERT INTO M89_READ_HISTORY VALUES(2,'robot-b',FROM_TIMESTAMP(1704067201000000000),[]);
EXEC TABLE_FLUSH(M89_READ_HISTORY);
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC') L
LEFT JOIN M89_READ_HISTORY R ON L.DEVICE=R.DEVICE
ORDER BY L.ID;
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC','source.consistency=strong') L TIMESTAMP(TM)
ASOF JOIN M89_READ_HISTORY R TIMESTAMP(TM)
ON L.DEVICE=R.DEVICE TIE LAST BY R.ID
WITH PROVENANCE AS P ORDER BY L.ID;
SELECT ID, ARRAY_LENGTH(PAYLOAD) AS N, ARRAY_VALID_MASK(PAYLOAD) AS MASK
FROM READ('/srv/dfq/array-read/payload.jsonl','format=jsonl','project.id=id','type.id=LONG',
          'project.payload=payload','type.payload=DOUBLE[65536]') ORDER BY ID;
DROP TABLE M89_READ_HISTORY;
```

| Observation ID in the file | Stored row ID | Length N |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 2 | 0 |
| 3 | NULL | NULL |

LEFT and ASOF both return the three rows above. The second row matched an empty array. The third
has no matching device. ASOF selects the latest stored observation for that device at or before
the reference time and breaks ties with `TIE LAST BY R.ID`. The JSONL query returns lengths of
3, 0, and SQL NULL. The first mask is hexadecimal `05`. Use the [expected-error SQL](/assets/dbms-9.0/array-read/array-errors.sql)
and [JSONL with invalid elements](/assets/dbms-9.0/array-read/bad-payload.jsonl) to check the list
limit and conversion diagnostics.

For relative ticks, preserve integers with the CSV option `type.tick=LONG`. In a VIEW, apply the
origin and the 4 ns unit with `FROM_TIMESTAMP(1699999999999999997 + tick * 4) AS TM`, then select `TIMESTAMP(TM)`
on the JOIN input. Include both device and session in the join to prevent mixing data from different
runs. Use the same way to specify a time axis when joining READ with another READ, LOG or TAG.
See [Time-series JOINs](/dbms/query/joins/) for selection rules.

### Align relative ticks with the TAG time axis {#align-relative-ticks-with-the-tag-time-axis}

Place [ticks.csv](/assets/dbms-9.0/array-read/ticks.csv) in the same server path and run
[the full SQL](/assets/dbms-9.0/array-read/relative-join.sql).

```sql
CREATE TAG TABLE M89_READ_TAG(DEVICE VARCHAR(32) PRIMARY KEY, TM DATETIME BASETIME,
                             ID LONG, SESSION_ID VARCHAR(32));
INSERT INTO M89_READ_TAG VALUES('robot-a',FROM_TIMESTAMP(1699999999999999997),101,'run1');
EXEC TABLE_FLUSH(M89_READ_TAG);
CREATE VIEW M89_READ_TICKS AS
SELECT ID,DEVICE,SESSION_ID,FROM_TIMESTAMP(1699999999999999997+TICK*4) AS TM
FROM READ('/srv/dfq/array-read/ticks.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tick=LONG');
SELECT L.ID, TO_TIMESTAMP(L.TM) AS TARGET_NS, R.ID AS HISTORY_ID
FROM M89_READ_TICKS L TIMESTAMP(TM)
ASOF JOIN M89_READ_TAG R ON L.DEVICE=R.DEVICE AND L.SESSION_ID=R.SESSION_ID
TOLERANCE 4ns ORDER BY L.ID;
DROP VIEW M89_READ_TICKS;
DROP TABLE M89_READ_TAG;
```

Both file rows have TARGET_NS 1700000000000000001. The first matches stored ID 101 exactly 4 ns
away. The second has a different session, so HISTORY_ID is NULL. The default time axis is the TAG’s BASETIME.

<a id="store-selected"></a>

## Store only the data you need {#store-only-the-data-you-need}

Select just `id` and `v` from the four columns and insert them into a TRANSACTION table. Check
the count and sum, then drop the exercise table. Use an isolated database where the name is free.
For files received from elsewhere, [validate before loading](/dbms/sql/syntax/validate/).

```sql
CREATE TRANSACTION TABLE DFQ_SENSOR(ID LONG PRIMARY KEY,V LONG);
INSERT INTO DFQ_SENSOR SELECT id,v FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG');
SELECT COUNT(*),SUM(v) FROM DFQ_SENSOR;
DROP TABLE DFQ_SENSOR;
```

The count is 5 and the sum is 150. File reads and commits to the target database are separate steps.
The target table’s types, keys, DML, and transaction rules apply. Check existing tables before
reloading. Inspect [rejected rows](/dbms/files/read/troubleshooting/#load-errors) on the
same database connection.

## Analyze long TEXT values {#analyze-long-text-values}

```sql
SELECT id,LENGTH(label),SUBSTR(label,1,6),UPPER(label)
FROM READ('/srv/dfq/sensor.csv','type.label=TEXT') ORDER BY id;
```

TEXT supports LENGTH, LOWER/UPPER, SUBSTR, SUBSTRING_INDEX, INSTR, TRIM/LTRIM/RTRIM, REPLACE, LPAD/RPAD
and concatenation. You can sort, group and use DISTINCT on entire TEXT values. This does not extend
to all functions or to Cluster Edition. The existing byte position and NULL rules apply. COUNT
and LENGTH distinguish empty TEXT from SQL NULL. TEXT results have a 64 MiB limit. CSV also has
a separate limit for an entire record.

A TEXT Top-N query keeps LIMIT+OFFSET candidates and still compares values across the entire input.
It may use temporary disk when memory is limited. Even a small LIMIT can entail file reads, schema
inference and sorting over the full input.

## Partition rows by TEXT read from files {#topic-files}

[Download all examples](/assets/dbms/en/9.0/time-series-sql/text-partition/samples.zip) ·
[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

Extract the archive to an empty `/srv/dfq/text-partition` on the DB server. Both CSV and JSON
contain the same measurements. The topics share a long path ending in either `left` or `right`. Read
each with `type.topic=TEXT` and partition by the complete value.

```sql
SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;

SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.json',
          'format=json', 'type.topic=TEXT')
ORDER BY id;
```

| id | reading | prev_value |
|---:|---:|---:|
| 1 | 25 | NULL |
| 2 | 80 | NULL |
| 3 | 27 | 25 |
| 4 | 85 | 80 |

Use `ROW_NUMBER` to number rows within each path. Both paths start at 1, producing 1, 1, 2, 2 in ID
order.

```sql
SELECT id, ROW_NUMBER() OVER (PARTITION BY path ORDER BY id) AS rn
FROM READ('/srv/dfq/text-partition/paths.csv',
          'format=csv', 'header=true', 'type.path=TEXT')
ORDER BY id;
```

[Message intervals by MCAP topic](/dbms/files/read/formats/mcap/#topic-gap) ·
[TEXT partition rules](/dbms/sql/syntax/window-function-over-syntax/#text-partition)

### Calculate changes by topic from a file {#file-lag-delta}

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

Subtract each topic’s previous reading directly in `topics.csv` above. In ID order, `diff` is NULL,
NULL, 2 and 5.

```sql
SELECT id, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS diff
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;
```

[Window expressions and compatibility examples](/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

## Count MCAP messages by topic {#mcap-topic-counts}

The `topics.mcap` file in the [aggregation exercise](/dbms/files/read/formats/mcap/#count-messages)
contains messages from two motors. Choose message rows with `target=messages` and group by `topic`.

```sql
SELECT topic, COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/topics.mcap', 'format=mcap', 'target=messages'
)
GROUP BY topic
ORDER BY topic;
```

| topic | n |
|---|---:|
| /motor/left | 2 |
| /motor/right | 2 |

`target=topics` lists channels. Count message rows as shown above. You can also calculate
[intervals per topic](/dbms/files/read/formats/mcap/#topic-gap) using the same file.

[05-topic.sql](/assets/dbms-9.0/dfq/mcap-count/05-topic.sql)

## Store camera images in a BINARY column {#camera-binary}

Save two images from the camera topic in the [sample MCAP](/dbms/files/read/formats/mcap/#mcap-images)
to a LOG table, one row per image. Pick an unused table name in the exercise database.

```sql
CREATE LOG TABLE DOC_CAMERA (image BINARY);

INSERT INTO DOC_CAMERA
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);

SELECT COUNT(*) AS cnt, MIN(LENGTH(image)) AS smallest,
       MAX(LENGTH(image)) AS largest
FROM DOC_CAMERA;
```

| cnt | smallest | largest |
|---:|---:|---:|
| 2 | 2672 | 10016 |

Use the [SDK](/dbms/files/read/clients/#save-images) to fetch each row with `SELECT image FROM DOC_CAMERA` and
compare SHA-256 hashes with the originals. Drop only the table created for the exercise.

```sql
DROP TABLE DOC_CAMERA;
```

## DFE · COPY {#dfe--copy}

Use COPY to save a SELECT result to a local file or S3 object, or to send it in one HTTPS upload.

[Convert files with DFQ and DFE](/dbms/files/export/conversion/)

## Choose a load method {#load-method}

Use [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) for direct imports or [INSERT SELECT](/dbms/sql/syntax/dml-syntax/#insert-select) to transform, join or aggregate rows.
Both support [validation and retries](/dbms/ingestion/validate-load/).
