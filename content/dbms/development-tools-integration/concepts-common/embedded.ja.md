---
type: docs
title: '15.2.1 Embedded API の使い方'
weight: 10
toc: true
---

{{< dbms_since "v9.0.0" >}}

`machEngine.h` と MachEngine ライブラリを使用します。専用ホームに `share/zoneinfo` を配置し、DB を起動してから接続します。

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

各戻り値を確認します。database と timezone の NULL は既定値です。認証なしの接続では `MachConnectNoAuthWithTimezone(env, user,
database, timezone, &conn)` を使います。既存接続は ALTER SESSION で地域を変更できます。

## 入力型とナノ秒の確認

```c
#include <stdio.h>
#include <machEngine.h>

int read_time(void *stmt)
{
    MachEngineTime input = {8, 30, 0, 123456789}, result = {0};
    MachEngineParamInfo info = {0};
    int end = 0, type = 0, size = 0;
    char is_null = 0;
    if (MachPrepare(stmt, "SELECT ? AS start_time") ||
        MachParamInfo(stmt, 0, &info) ||
        MachBindTime(stmt, 0, &input) || MachExecute(stmt) ||
        MachColumnType(stmt, 0, &type, &size) ||
        MachFetch(stmt, &end) || end ||
        MachColumnDataTime(stmt, 0, &result, &is_null) || is_null)
        return 1;
    printf("%d %d %09d\n", info.mType, type, result.mNanosecond);
    return 0;
}
```

出力は `-1 19 123456789` です。準備時の `MACH_DATA_TYPE_UNKNOWN` が実行後に `MACH_DATA_TYPE_TIME`
になります。引数と列は0から数えます。

| SQL | C | Bind | Fetch |
|---|---|---|---|
| BOOLEAN | int (0, 1) | MachBindBoolean | MachColumnDataBoolean |
| DATE | MachEngineDate | MachBindDate | MachColumnDataDate |
| TIME | MachEngineTime | MachBindTime | MachColumnDataTime |
| TIMESTAMP WITHOUT TIME ZONE | MachEngineLocalTimestamp | MachBindLocalTimestamp | MachColumnDataLocalTimestamp |

型付き NULL は `MachEngineBindParam.mType` に実際の型、`mIsNull=1` を設定し `MachBindParam` に渡します。APPEND は
`mDateDays` が2000-01-01からの日数、`mTimeNanos` が午前0時からのナノ秒、`mBoolean` が 0 または 1 です。

## エラー診断

次の呼び出し前に `MachErrorSQLState(stmt)` と `MachErrorCode(stmt)`
を読みます。`MachErrorPosition`、`MachErrorColumn`、`MachErrorParameter` は情報がなければ 0、成功時の SQLSTATE は `00000`
です。

同順位エラーは実行中にも行の取得中にも発生します。次の要求前に `MachErrorCode(stmt)`, `MachErrorSQLState(stmt)` を確認します。エラー番号 2391
で同順位を判別します。SQLSTATE `21000` は他のエラーにも使われます。
[旧サーバーとの互換性](../../../reference/error-codes/#tie-conflict)
