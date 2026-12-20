---
type: dbms
title: "List and combine files"
weight: 40
toc: true
description: "Use a relative path to page through a list, combine two files in one stage or join two stages."
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Add [part-02.csv](/assets/dbms/stage/part-02.csv) to the `PLC_DATA` directory from the
[first exercise](/dbms/files/stage/quick-start/). The first file has three rows and the second has
two. Run the queries as ANALYST against that same directory.

## Page through the listing {#pages}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| Page | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

Sizes assume the original LF line endings. `LIST` returns relative paths in order without reading
file contents. `LAST_MODIFIED` is the modification time. `VERSION` is populated when the storage
provider supplies it.

- `PREFIX` matches the beginning of a path. Do not add `*`.
- Set `AFTER` to the last relative path on the previous page. The next page excludes that entry.
- `LIMIT` defaults to 1,000 and accepts 1 to 10,000.

## Combine rows from one stage {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

You can also specify both paths in `sources=`. For a local directory, a glob selects every matching
file. Each query returns 5 when only the sample files match.

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

If a path contains `=`, use `source=` to distinguish it from an option. This example assumes another
copy of the first file in a `day=2026-12-20` subdirectory.

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

A single input list rejects duplicate files, different stages and a mix of stage and direct paths.
Check [formats, column layouts and compression](/dbms/files/read/multiple-files/) as well.

## Compare values across stages {#join}

Compare the averages in the [first report](/dbms/files/stage/quick-start/#export) with new readings.
You need READ on both stages. Open each file with its own `READ()` and join on the sensor name.

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |
