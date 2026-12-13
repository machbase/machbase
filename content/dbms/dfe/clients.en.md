---
type: docs
title: '13.10 Running COPY in applications'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfe/clients/
---

{{< dbms_since "v9.0.0" >}}

Execute COPY as a statement and check the affected row count. The embedded API reports zero result
columns. Do not fetch from COPY. To inspect the data, run a separate SELECT with READ.

machsql prints `N row(s) saved.` or `No row saved.` for zero rows. A successful empty export still
creates a file.

## Python DB-API

Install the Python driver and set DFE_HOST, DFE_PORT, DFE_USER and DFE_PASSWORD for the test
database. The path is on the server. Choose a fresh path for each run.

```python
import os
from machbaseAPI import connect

conn = connect(host=os.environ['DFE_HOST'], port=int(os.environ['DFE_PORT']),
               user=os.environ['DFE_USER'], password=os.environ['DFE_PASSWORD'])
try:
    cur = conn.cursor()
    try:
        cur.execute("COPY (SELECT CAST(4659 AS LONG) AS id) "
                    "TO FILE '/srv/export/client.csv' FORMAT CSV")
        print(cur.rowcount)
    finally:
        cur.close()
finally:
    conn.close()
```

Expect one saved row. If a remote completion response is lost, check the destination before retrying.

[Python](/dbms/development-tools-integration/python/) · [13.12 Troubleshooting and limits](../troubleshooting/)
