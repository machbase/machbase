---
type: dbms
title: Verify COPY TO FILE in Python
weight: 100
toc: true
description: Run COPY TO FILE from Python and check both the reported row count and the contents of the file.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/clients/
  - /dbms-9.0/dfe/clients/
---

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/) · [Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

A file export and an input validation both use `COPY`, but they return different types of results.

| Command | What to check in the API |
|---|---|
| `COPY (SELECT …) TO FILE` | Rows saved to the file. In Python, check `rowcount`. |
| `SELECT … FROM READ(…)` | Rows returned by reading the file back |
| `VALIDATE COPY … FROM FILE` | [Validation result row and diagnostic views](/dbms/files/read/clients/#validate-client) |

Execute `COPY TO FILE` as a regular statement. Use a separate SELECT to inspect the contents.

machsql displays `N row(s) saved.`. With 0 rows it shows `No row saved.` and still creates the output file.

## Python DB-API {#python-db-api}

Install the [Python driver](/dbms/connect/python/) and set the environment variables `DFE_HOST`, `DFE_PORT`, `DFE_USER`,
and `DFE_PASSWORD` for the exercise database. The host and port identify the database connection.
Replace `/srv/export/client.csv` with an unused path on the DB server.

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

The script prints `1` on success. The file is created at `/srv/export/client.csv` on the DB server,
even when Python runs on another machine. In the [CSV verification example](/dbms/files/export/getting-started/#save-and-read-back-one-row),
replace `hello.csv` with `client.csv` to confirm ID 4659. If the remote upload response is lost,
see [checks before retrying](/dbms/files/export/troubleshooting/#remote-completion).

[Python](/dbms/connect/python/) · [Troubleshooting and supported features](/dbms/files/export/troubleshooting/)
