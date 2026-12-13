---
type: docs
title: '13.3 Local files and file URIs'
weight: 30
toc: true
aliases:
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

The first two paths refer to the same file on Unix. Encode spaces as %20 in a URI. The last two
examples use Windows drives.

## Save the two largest values

[13.1 Getting started](../getting-started/) · [02-local.sql](/assets/dbms-9.0/dfe/sql/02-local.sql)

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

Expect (3, 20) and (1, 10). The alias reading becomes the header. COPY finishes a temporary file
in the parent directory before publishing it. When two commands create the same name, only one
succeeds and existing files stay intact.
