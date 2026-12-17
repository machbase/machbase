---
type: docs
title: '12.8 Analysis and Loading into Tables'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfq/analysis-load/
---

{{< dbms_since "v9.0.0" >}}

Apply WHERE, aggregates, JOINs, and sorting to a READ result. Inspect the file contents and store
them in a table only when you need to. Querying a file creates no DB table by itself.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG') WHERE id>=3;
SELECT A.id,A.v,B.label FROM READ('/srv/dfq/sensor.csv') A
 JOIN READ('/srv/dfq/sensor.json') B ON A.id=B.id ORDER BY A.id;
```

The first aggregate is N=3 and TOTAL=120. The JOIN gives 5 rows linked by id. A JOIN of two large
files does not mean all the data of each file is processed without memory. Narrow the range first
and check the plan and the resources.

## Joining File Observations with a Stored Table {#read-storage-join}

Using the file's observation time as the reference, query the most recent stored value per device.
Download [the full exercise material](/assets/dbms-9.0/array-read/samples.zip). Use a dedicated
exercise DB and place [anchors.csv](/assets/dbms-9.0/array-read/anchors.csv) and
[payload.jsonl](/assets/dbms-9.0/array-read/payload.jsonl) in `/srv/dfq/array-read/` on the server.
The executing account must be able to read that path.
If you placed them elsewhere, change the paths in the SQL.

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

| File observation ID | Stored row ID | Length N |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 2 | 0 |
| 3 | NULL | NULL |

Both the LEFT and the ASOF example return the three rows above. In the second row the matched stored
value is an empty array, and in the third there is no matching device. ASOF selects the most recent
stored row at or before the file's reference time for the same device. Candidates at the same time
are settled with `TIE LAST BY R.ID`.
The JSONL query returns lengths of 3, 0, and SQL NULL, and the first mask is the hexadecimal `05`.
Use [the deliberate error SQL](/assets/dbms-9.0/array-read/array-errors.sql) and
[the JSONL with a bad element](/assets/dbms-9.0/array-read/bad-payload.jsonl) to check the list
bound and the conversion diagnostics.

When reading relative ticks, keep the integer values with CSV's `type.tick=LONG`. In a VIEW, apply
the origin and the 4 ns unit with
`FROM_TIMESTAMP(1699999999999999997 + tick * 4) AS TM`, then designate `TIMESTAMP(TM)` on the JOIN
input. Put the device and the session together in the join condition so that data from different
runs does not mix. Use the same way of designating a time axis for READ with READ and for READ with
LOG or TAG. Check the selection rules in [the time-series JOINs](../../time-series-sql/joins/).

### Aligning Relative Ticks to a TAG Time Axis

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

The TARGET_NS of both file rows is 1700000000000000001. The first row selects stored ID 101, exactly
4 ns away. The second row's session differs, so its HISTORY_ID is NULL.
TAG's BASETIME is used as the default time axis.

## Storing Only the Data You Need

Run this in a dedicated exercise DB that holds no object of the same name.

```sql
CREATE TRANSACTION TABLE DFQ_SENSOR(ID LONG PRIMARY KEY,V LONG);
INSERT INTO DFQ_SENSOR SELECT id,v FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG');
SELECT COUNT(*),SUM(v) FROM DFQ_SENSOR;
DROP TABLE DFQ_SENSOR;
```

The aggregates are 5 and 150. The target table's types, keys, DML, and transaction rules apply, and
reading a file is separate from committing to the target DB. Do not load repeatedly into an existing
business table without validation.

## Analyzing Long TEXT

```sql
SELECT id,LENGTH(label),SUBSTR(label,1,6),UPPER(label)
FROM READ('/srv/dfq/sensor.csv','type.label=TEXT') ORDER BY id;
```

The supported TEXT string operations are LENGTH, LOWER/UPPER, SUBSTR, SUBSTRING_INDEX, INSTR,
TRIM/LTRIM/RTRIM, REPLACE, LPAD/RPAD, and concatenation. Sorting, grouping, and DISTINCT over a whole
TEXT value are supported, but that does not extend to every function nor to Cluster support. The
existing byte positions and NULL rules are kept. A genuinely empty TEXT and SQL NULL are
distinguished in COUNT and LENGTH as well.
The TEXT result limit is 64 MiB, and CSV's whole-record budget applies separately.

A TEXT Top-N keeps LIMIT+OFFSET candidates, but the comparison cost over the whole input remains. It
uses temporary disk depending on the memory budget, and a small LIMIT does not remove the cost of
reading the file, inferring the schema, and sorting it all.

## Partition rows by TEXT read from files {#topic-files}

[Download all examples](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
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

[Message intervals by MCAP topic](../formats/mcap/#topic-gap) ·
[TEXT partition rules](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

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

[Window expressions and compatibility examples](../../reference/sql/syntax/window-function-over-syntax/#window-expressions)

## Count MCAP messages by topic {#mcap-topic-counts}

The [counting lab](../formats/mcap/#count-messages) file `topics.mcap` interleaves messages from two
motors. Use `target=messages` to select message rows and group them by `topic`.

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
[intervals per topic](../formats/mcap/#topic-gap) using the same file.

[05-topic.sql](/assets/dbms-9.0/dfq/mcap-count/05-topic.sql)

## Store camera images in a BINARY column {#camera-binary}

Store both images from the [lab camera topic](../formats/mcap/#mcap-images) in a LOG table, one per
row. Choose an unused table name in a lab database.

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

Use the [SDK](../clients/#save-images) to fetch each row with `SELECT image FROM DOC_CAMERA` and
compare SHA-256 hashes with the originals. Drop only the table created for the exercise.

```sql
DROP TABLE DOC_CAMERA;
```

## DFE · COPY

Use COPY to save a SELECT result as one local file, S3 object or HTTPS upload.

[13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Choose a load method {#load-method}

Use [COPY FROM FILE](../../reference/sql/syntax/copy-syntax/#copy-from) for direct imports or [INSERT SELECT](../../reference/sql/syntax/dml-syntax/#insert-select) to transform, join or aggregate rows.
Both support [validation and retries](../validate-load/).
