---
type: dbms-v2
toc: true
title: Read sensor statistics in Python
weight: 33
description: Aggregate the data by sensor in SQL and return just two summary rows to Python for display.
nextstep: connect/python
---

Finish [the two-motor exercise](/dbms-v2/getting-started/first-query/) and reconnect to the same database. The program uses Python 3 and the `connect` interface in the [Machbase Python API](/dbms-v2/connect/python/).

## Prepare the environment {#prepare-the-environment}

On Linux or macOS, create a virtual environment in your practice directory.

```bash
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install machbaseapi
```

In a Windows Command Prompt, run these commands.

```bat
py -m venv .venv
.venv\Scripts\activate.bat
python -m pip install machbaseapi
```

If you use the SDK bundled with the product, see [SDK installation](/dbms-v2/connect/python/) to check compatibility with the server. The practice account needs permission to query `V2_TEMPS`.

## Run the program {#run-the-program}

Save [temperatures.py](/assets/dbms-v2/start/temperatures.py). Enter the password when prompted. This example connects to the default database as the table owner. It defaults to `127.0.0.1`, port `5656`, and user `SYS`. Set `MB_HOST`, `MB_PORT`, or `MB_USER` for any values that differ in your environment.

The program opens a new connection, even if you selected a different logical database with `USE` earlier. [Check the active database](/dbms-v2/operations/admin/multi-database/) and select the one you used for the exercise before querying. If you renamed the table, update both the program and the cleanup file.

```python
from contextlib import closing
from getpass import getpass
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MB_HOST", "127.0.0.1"),
    port=int(os.getenv("MB_PORT", "5656")),
    user=os.getenv("MB_USER", "SYS"),
    password=getpass("Machbase password: "),
)) as con:
    with closing(con.cursor(dictionary=False)) as cur:
        cur.execute("""
            SELECT name, COUNT(*), MIN(value), MAX(value)
            FROM V2_TEMPS
            GROUP BY name ORDER BY name
        """)
        for name, count, low, high in cur.fetchall():
            print(name, count, low, high)
```

Run `python3 temperatures.py` on Linux or macOS. On Windows, run `python temperatures.py` in the Command Prompt with the virtual environment active. After all five inserts, the output contains two rows.

```text
motor-A 3 31.0 35.0
motor-B 2 22.0 28.0
```

The columns are tag name, reading count, minimum temperature, and maximum temperature. If only A appears, check whether you inserted B and whether you connected to the correct server. Use `fetchall()` for small results like this one. For a large history, [fetch in batches](/dbms-v2/files/read/clients/).

## Clean up {#clean-up}

The cursor and connection close when execution leaves the `closing` blocks. After verification, inspect the [cleanup SQL](/assets/dbms-v2/start/finish-sensor.sql) and remove only the table created for this exercise.
