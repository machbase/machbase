---
type: dbms
title: Export to a server path or file URI
weight: 30
toc: true
description: Compare local absolute paths and file URIs and export the two highest readings to TSV.
nextstep: files/export/formats/tsv
aliases:
  - /dbms/dfe/local/
  - /dbms-9.0/dfe/local/
---

{{< dbms_since "v9.0.0" >}}

The server resolves relative paths against its working directory. For predictable results, create
the parent directory first and use an absolute path. The server account needs write access.

```text
/srv/export/top2.tsv
file:///srv/export/top2.tsv
file:///C:/export/top2.tsv
file:///C:/daily%20reports/top2.tsv
```

The first two paths identify the same Unix file. Encode a space as %20 in a URI. The last two examples
are Windows paths.

If you export to the same file once by path and once by URI, the second request conflicts with
the existing file. Check the [write mode](/dbms/files/export/syntax/#create-or-replace) and
choose a new path for each test.

## Save the two highest readings {#save-the-two-highest-readings}

[Getting started](/dbms/files/export/getting-started/) · [02-local.sql](/assets/dbms-9.0/dfe/sql/02-local.sql)

`mixed.csv` contains readings of 10, NULL, 20, and 0. Exclude NULL and select the two highest readings
in descending order. The output header is `reading`, so specify `type.reading=LONG` when reading it back.

```sql
COPY (
    SELECT id, v AS reading FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    WHERE v IS NOT NULL
    ORDER BY v DESC, id LIMIT 2
)
TO FILE 'file:///srv/export/top2.tsv'
FORMAT TSV;

SELECT id, reading FROM READ('/srv/export/top2.tsv', 'format=tsv',
    'header=true', 'type.id=LONG', 'type.reading=LONG') ORDER BY reading DESC;
```

| id | reading |
|---:|---:|
| 3 | 20 |
| 1 | 10 |

COPY writes a temporary file in the parent directory and then gives it the final name. If two requests
try to create the same name concurrently, only one succeeds. Existing files are preserved.
