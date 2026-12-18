---
type: dbms-v2
title: Embedded API で時刻をバインドして読み取る
weight: 10
toc: true
original: /ja/dbms/development-tools-integration/concepts-common/embedded/
description: アプリ内で動作する MachEngine の起動から終了までの流れとハンドルの扱いを確認し、TIME のナノ秒部分を検証します。
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}}

アプリケーションのプロセス内で MachEngine を起動する C 開発者向けの例です。ネットワーク上で稼働中の DBMS に接続するには[C・C++ の SQLCLI による最初のクエリ](/ja/dbms-v2/connect/cli-odbc/#first-query)を参照してください。

{{< v2-path "組み込みエンジンのライフサイクル" "環境を初期化" "DB を起動" "接続とステートメントを利用" "ステートメントと接続を解放" "DB を停止して環境を解放" >}}

## 実行環境を準備する {#prepare-the-runtime-environment}

- 同じ配布版の `machEngine.h` と MachEngine ライブラリを用意してください。通常の SQLCLI のインストール先には、組み込みエンジン用のヘッダーが含まれない場合があります。
- 組み込みエンジン専用のホームに `share/zoneinfo` をインストールします。本番サーバーが使用中のホームやデータファイルを同時に開かないでください。
- `MachInitialize(home, port, options, &env)` が成功したら `MachIsDBCreated(env)` でデータベースの有無を確認します。戻り値が `1` なら作成済みです。新しい実習用ホームを初めて準備したときだけ `MachCreateDB(env)` を使います。
- `MachStartupDB(env)` の成功後に接続します。以下の関数は、すでに起動した環境のステートメントハンドルを受け取ります。

## 接続とリソースの解放 {#connect-and-release-resources}

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

各呼び出しの戻り値を確認し、失敗した場合は割り当て済みのリソースだけを逆順に解放します。`database` と `timezone` に `NULL` を渡すと既定値が使われます。認証なしの接続 API を使用している既存の組み込みアプリでは、`MachConnectNoAuthWithTimezone(env, user, database, timezone, &conn)` も使えます。開いているセッションのタイムゾーンは `ALTER SESSION` で変更できます。

すべてのセッションが終了したら、`MachShutdownDB(env)` でこのプロセスが起動した DB を停止します。最後に `MachFinalize(env)` で環境を解放します。この手順は行を読み取るたびには行いません。

## 入力型とナノ秒の確認 {#check-the-parameter-type-and-nanoseconds}

`08:30:00.123456789` をバインドし、読み戻してナノ秒の精度が保たれているか確認します。SQLCLI の `SQLGetData` では列番号を 1 から、MachEngine ではパラメーター番号と列番号を 0 から数えます。出力される 3 つの値は、準備時の入力型番号、実行後の結果型番号、実際のナノ秒部分です。`MachFetch` の戻り値は呼び出しの成否を示し、`end` は次の行があるかを示します。戻り値が 0 でも `end=1` なら行がないため、列を読み取らないでください。`is_null` は行を取得してから確認します。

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
になります。引数と列は 0 から数えます。

| SQL | C | Bind | Fetch |
|---|---|---|---|
| BOOLEAN | int (0, 1) | MachBindBoolean | MachColumnDataBoolean |
| DATE | MachEngineDate | MachBindDate | MachColumnDataDate |
| TIME | MachEngineTime | MachBindTime | MachColumnDataTime |
| TIMESTAMP WITHOUT TIME ZONE | MachEngineLocalTimestamp | MachBindLocalTimestamp | MachColumnDataLocalTimestamp |

型付き NULL を渡すには `MachEngineBindParam` の `mType` に実際の型を入れ、`mIsNull=1` として `MachBindParam` に渡します。APPEND の `mDateDays` は 2000-01-01 を基準にした日数、`mTimeNanos` は午前 0 時からのナノ秒数、`mBoolean` は 0 または 1 です。

## エラー診断 {#diagnostics}

`read_time` が 1 を返した場合は、呼び出しの失敗、結果の終端、NULL を区別します。API の失敗時はステートメントを解放する前に `MachErrorSQLState(stmt)`、`MachErrorCode(stmt)`、`MachErrorMsg(stmt)` を読み取ります。情報がない場合、`MachErrorPosition`、`MachErrorColumn`、`MachErrorParameter` は 0 を返します。エラーがなければ SQLSTATE は `00000` です。

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `MachErrorCode(stmt)`, `MachErrorSQLState(stmt)` を確認します。エラー番号 2391
で同順位を判別します。SQLSTATE `21000` は他のエラーにも使われます。
[旧サーバーとの互換性](/ja/dbms-v2/reference/error-codes/#tie-conflict)
