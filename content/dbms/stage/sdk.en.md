---
type: dbms
title: "Transfer files from an application"
weight: 83
toc: true
description: "Choose a file, stream or chunk API and learn when to reuse a connection."
nextstep: stage/usage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[Runnable SDK examples](/dbms/connect/stage-transfer/) · [machsql tutorial](/dbms/stage/transfer/)

| Situation | API | Reason |
|---|---|---|
| CSV on disk | File | Supply a path without buffering a large file in memory. |
| Binary data produced by the app | Stream | Transfer bytes directly from buffers or pipes. |
| Control buffer size in C | Open → Data → Close | Process chunks on the same statement handle. |

## Python DB-API {#example}

Use an [open connection](/dbms/connect/python/) named conn and a local [sensor.csv](/assets/dbms/stage/transfer/sensor.csv). Pass ordinary OS paths to the SDK.

```python
from pathlib import Path

sent = conn.put_file("sensor.csv", "@~/app.csv")
received = conn.get_file("@~/app.csv", "app-copy.csv")
assert sent == received
assert Path("sensor.csv").read_bytes() == Path("app-copy.csv").read_bytes()
```

Both counts are 38 for the sample. Zero is a successful empty transfer. Compare large files in small blocks too.

## Connection and stream lifetime {#connection}

1. Close APPEND and transfer one file per connection. Use separate connections for parallel transfers.
2. Keep SQL, APPEND and other transfers off that connection until completion. Verify with SELECT and then return it to the pool.
3. Flush and close your own streams. Failed GET streams may contain partial output. Use the file API to publish only a complete file.

[Cancel and recover](/dbms/stage/transfer-errors/#cancel)
