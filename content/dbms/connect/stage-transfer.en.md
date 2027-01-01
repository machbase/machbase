---
type: dbms
title: "STAGE file and stream transfers"
weight: 35
toc: true
description: "Pick a native API and verify file and memory round trips."
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Sending `execute("PUT ...")` as SQL causes a syntax error. Use [machsql](/dbms/stage/transfer/) or a transfer API on an SDK connection.

| SDK | Files | Streams or chunks |
|---|---|---|
| [C SQLCLI / ODBC](/dbms/connect/cli-odbc/#stage-transfer) | SQLStagePutFile / SQLStageGetFile | Open → Data → Close |
| [JDBC](/dbms/connect/jdbc/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Python DB-API](/dbms/connect/python/#stage-transfer) | put_file / get_file | put_stream / get_stream |
| [Python machbase](/dbms/connect/python/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Node.js / TypeScript](/dbms/connect/node-js-typescript/#stage-transfer) | putFile / getFile | putStream / getStream |
| [.NET / Universal](/dbms/connect/net-connector/#stage-transfer) | PutFile / GetFile | PutStream / GetStream |
| [Go](/dbms/connect/go/#stage-transfer) | client.PutFile / GetFile | client.PutStream / GetStream |

## Check both paths {#run}

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip) · [sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

1. Extract the ZIP into an empty folder. Run from the directory containing sensor.csv. SDKs are separate. Use a [transfer-capable build](/dbms/stage/transfer-errors/#support).
2. Set [connection settings](/dbms/connect/#sdk) in your shell. Pick the language above and follow its run instructions.

```bash
export MACH_HOST=127.0.0.1 MACH_PORT=5656 MACH_USER=USER1
read -rs -p "Password " MACHBASE_PASSWORD
export MACHBASE_PASSWORD
```

3. Expect **OK 38 7** after the CSV and seven bytes including NUL round-trip. Each language uses distinct names. Keep existing files and change target names before repeating.

Short examples assume an open connection and caller-supplied binary input and output streams. They share names with the downloads, so run just one version. [Connection rules](/dbms/stage/sdk/#connection) · [Cancellation and recovery](/dbms/stage/transfer-errors/)

## Before running {#setup}

- For C and Java set MACHBASE_HOME to the installed SDK root. Scope the C connection string to the command. Exporting `MACHBASE_CONNECTION_STRING` globally also affects later machsql sessions.
- Use transfer-capable builds of machbaseAPI for Python and @machbase/ts-client for Node.js. TypeScript also needs typescript and @types/node. Keep the original file name of the .NET 8 UniMachNetConnector assembly. For Go use [neo-client/v2](https://github.com/machbase/neo-client).
- After testing, run `unset MACHBASE_PASSWORD`. Each program leaves a CSV and a binary copy in personal storage. [List files](/dbms/stage/listing/) and remove only the copies you created.
