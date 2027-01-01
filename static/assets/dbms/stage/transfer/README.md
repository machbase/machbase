# Machbase Standard · STAGE PUT / GET

[한국어 실습](https://docs.machbase.com/kr/dbms/stage/transfer/) ·
[English tutorial](https://docs.machbase.com/dbms/stage/transfer/) ·
[日本語の実習](https://docs.machbase.com/ja/dbms/stage/transfer/)

## machsql

Use a transfer-capable Standard server and client. Work in a fresh directory beside
`sensor.csv` and use a test account with unused stage names. Check whether
`MACHBASE_CONNECTION_STRING` overrides the intended account. Run each step once.
The .msql files include client commands that cannot be executed as server SQL.

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 01-put-get.msql
cmp sensor.csv sensor-copy.csv
```

* The CSV is 38 bytes with LF endings. Compare pump01 (21.5) and pump02 (23.0).
* Optional table load requires CREATE and INSERT. Run 02-validate.sql, check VALID,
  NOT_APPLIED and LOADED = 0, then run 02-load.sql once. A repeat adds duplicate rows.
* 03-convert.msql independently creates source.csv and result.parquet on the stage
  and downloads result.parquet to the client.
* 04-share.sql requires SYS, an existing ALICE and a fresh SYS.MYSTAGE.
  Run 05-shared.msql as ALICE. Compare shared-copy.csv to sensor.csv.
  As SYS revoke only the new grants with
  `REVOKE READ, WRITE ON STAGE MYSTAGE FROM ALICE;`.
* 06-cleanup.sql is commented out. Review each path before removing any test file.
  Stage files are outside database rollback and backup. After a missing PUT response
  verify the destination and compare contents before retrying.

## Native SDKs

[한국어](https://docs.machbase.com/kr/dbms/connect/stage-transfer/) ·
[English](https://docs.machbase.com/dbms/connect/stage-transfer/) ·
[日本語](https://docs.machbase.com/ja/dbms/connect/stage-transfer/)

Install transfer-capable SDK builds separately. Run all commands from the directory
containing sensor.csv. The examples check a file and seven binary bytes including NUL.
A successful run prints OK 38 7. Each creates @~/<name>.csv, @~/<name>.bin and
<name>-copy.csv locally. Use fresh names on repeat runs.

```bash
export MACH_HOST=127.0.0.1 MACH_PORT=5656 MACH_USER=USER1
read -rs -p "Password " MACHBASE_PASSWORD
export MACHBASE_PASSWORD
```

Choose a sample. Set MACHBASE_HOME to your client installation for C and Java.
Use @machbase/ts-client for Node, typescript and @types/node for TypeScript.
For .NET copy the original .NET 8 UniMachNetConnector*.dll into dotnet/ without
renaming it. For Go set NEO_CLIENT to the absolute source directory of neo-client/v2.

```bash
# C, Linux
gcc c/transfer.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" -lmachbasecli_dll -o stage-c
MACHBASE_CONNECTION_STRING="SERVER=$MACH_HOST;PORT_NO=$MACH_PORT;UID=$MACH_USER;PWD=$MACHBASE_PASSWORD;CONNTYPE=1" \
LD_LIBRARY_PATH="$MACHBASE_HOME/lib" ./stage-c

# Java
javac -cp "$MACHBASE_HOME/lib/machbase.jar" java/StageRoundTrip.java
java -cp "java:$MACHBASE_HOME/lib/machbase.jar" StageRoundTrip

# Python with machbaseAPI
python3 python/transfer.py
python3 python/transfer.py legacy

# Node.js and TypeScript
node node/transfer.js
npx tsc --target ES2020 --module commonjs --strict --skipLibCheck --outDir compiled node/transfer.ts
node compiled/transfer.js

# .NET
dotnet run --project dotnet/Stage.csproj

# Go
(cd go && go mod init stage.demo &&
 go mod edit -replace "github.com/machbase/neo-client/v2=$NEO_CLIENT" &&
 go get github.com/machbase/neo-client/v2 && go build -o stage-go .)
./go/stage-go
unset MACHBASE_PASSWORD
```
