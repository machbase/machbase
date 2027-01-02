---
type: dbms
title: Machbase SQLCLI と ODBC
weight: 40
toc: true
description: C や C++ で使う SQLCLI と ODBC を比較し、接続文字列、ハンドル、取得結果、NULL を示す長さ指示子、エラー診断を確認します。
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/cli-odbc/
  - /dbms/reference/sdk-api/cli-odbc/
  - /dbms-9.0/development-tools-integration/cli-odbc/
  - /dbms-9.0/reference/sdk-api/cli-odbc/
---

{{< dbms_since >}}

**SQLCLI** は C・C++ から関数を呼んで DB に接続し SQL を実行するインターフェースです。**ODBC** は複数の DB に共通の呼び出し規約を提供し、ドライバーマネージャーが要求を各ドライバーに渡します。独自の拡張を使う場合は実行時のドライバーを確認します。

装置で収集した値を直接送る C・C++ アプリには[SQLCLI](#first-query)から始めてください。すでに ODBC ドライバーマネージャーを使っているツールなら、[登録済みデータソース名](#connection-strings)で接続します。同じ SQL を実行しても、使うライブラリと利用できる拡張関数が異なります。

{{< dbms-path "1 回の検索で使うリソース" "環境を割り当てる" "サーバーに接続" "文を実行" "行を取得" "逆順に解放" >}}

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルに[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。Linux の[SQLCLI ヘッダーとライブラリ](#headers-and-libraries)を用意してください。この実習では接続情報の各値にセミコロンが含まれないことを前提とします。SQL 実行後、`SQLFetch` で 1 行を取得し、`SQLGetData` で最初の列を読み取ります。

**check_server.c**

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void) {
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    SQLLEN size = 0;
    SQLCHAR result[64] = {0};
    char dsn[1024];
    int connected = 0, status = 1;
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 2;
    int n = snprintf(dsn, sizeof dsn,
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (n < 0 || n >= (int) sizeof dsn) return 2;
    if (!SQL_SUCCEEDED(SQLAllocEnv(&env))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLAllocConnect(env, &dbc))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLDriverConnect(dbc, NULL, (SQLCHAR *) dsn,
            SQL_NTS, NULL, 0, NULL, SQL_DRIVER_NOPROMPT))) goto cleanup;
    connected = 1;
    if (!SQL_SUCCEEDED(SQLAllocStmt(dbc, &stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt,
            (SQLCHAR *) "SELECT EDITION FROM V$VERSION", SQL_NTS))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLFetch(stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            result, sizeof result, &size)) || size == SQL_NULL_DATA) goto cleanup;
    puts((char *) result);
    status = 0;
cleanup:
    if (stmt) SQLFreeStmt(stmt, SQL_DROP);
    if (connected) SQLDisconnect(dbc);
    if (dbc) SQLFreeConnect(dbc);
    if (env) SQLFreeEnv(env);
    return status;
}
```

```bash
gcc check_server.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o check_server
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./check_server
```

Standard サーバーに接続すると `STANDARD` が 1 行表示されます。C++ でも同じヘッダーと呼び出し順序を使います。

| 結果 | 確認事項 |
|---|---|
| コンパイル時にヘッダーが見つからない | `MACHBASE_HOME/include` と `-I` オプション |
| リンク時に `-lmachbasecli_dll` が見つからない | `MACHBASE_HOME/lib` と `-L` オプション |
| 実行時に共有ライブラリが見つからない | 実行中のシェルの `LD_LIBRARY_PATH` と不足している依存ライブラリ |
| 終了コード 2 | 環境変数が未設定、または接続文字列が 1,024 バイトのバッファーを超過 |
| 終了コード 1 | [2 番目の例](#quick-start)で失敗した段階を特定し、ハンドルを解放する前に診断情報を取得 |

`SQLGetData` の列番号は 1 から始まります。最後の引数 `size` で結果列の長さと NULL かどうかを確認します。

<a id="machbase-sqlcli"></a>
<a id="odbc"></a>

Machbase SQLCLI は C/C++ アプリケーションで使用する呼び出しレベルインターフェース（Call-Level
Interface）です。ODBC ドライバーは標準 ODBC アプリケーションで使用します。両者は環境・接続・文のハンドルを使用する実行フローを共有し、SQLCLI には高速 Append 用の拡張関数が追加されています。

## 選択基準 {#how-to-choose}

| 要件 | インターフェース |
|----------|------------|
| Machbase インストールパッケージとともに C/C++ アプリケーションを開発 | SQLCLI |
| 汎用 ODBC ツールまたはドライバーマネージャーを使用 | ODBC |
| Append 拡張 API による大量入力 | SQLCLI |
| 標準 SQL の実行と結果の取得 | SQLCLI または ODBC |

## ヘッダーとライブラリ {#headers-and-libraries}

インストールディレクトリで次のファイルを確認します。

```bash
test -f "$MACHBASE_HOME/include/machbase_sqlcli.h"
test -f "$MACHBASE_HOME/lib/libmachbasecli_dll.so"
```

両方のファイルがあれば、2 つの `test` コマンドは何も出力せずに成功します。[最初の接続例](#first-query)を `check_server.c` として保存した場合は、その節のコマンドを使います。[2 番目の例](#quick-start)を `cli_quickstart.c` として保存した場合は次のように実行します。

```bash
gcc cli_quickstart.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o cli_quickstart
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./cli_quickstart
```

本番ビルドは、インストールパッケージの `install/machbase_env.mk` とプラットフォーム別のリンカー設定に基づいて構成します。

## 接続文字列 {#connection-strings}

SQLCLI の基本的な接続文字列は次のキーを使用します。

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_USER;PWD=secret;CONNTYPE=1
```

ODBC を使う場合は、アプリを実行するマシンのドライバーマネージャーに Machbase ドライバーとデータソース名（DSN）を登録します。以下の `MACHBASE` は登録した名前です。サーバーのデータベース名やホストとは別なので、実際の DSN に置き換えてください。

```text
DSN=MACHBASE;UID=APP_USER;PWD=secret
```

マルチデータベースの初期値をサポートするドライバーでは `DATABASE` または `DBNAME` を使用できます。実際に配布されたドライバーのサポート状況を確認し、接続後に `SELECT CURRENT_DATABASE()` で選択結果を検証します。

## クイックスタート {#quick-start}

次のコードを `cli_quickstart.c` として保存し、[コンパイルと実行のコマンド](#headers-and-libraries)を使います。この例は失敗した段階を終了コードで区別します。本番では SQLSTATE とネイティブエラー番号も記録してください。

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    char conn[512];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *password = getenv("MACHBASE_PASSWORD");
    SQLCHAR count[64] = {0};
    SQLLEN length = 0;
    if (!host || !port || !user || !password) {
        fputs("Missing connection settings\n", stderr);
        return 2;
    }
    int n = snprintf(conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1",
        host, port, user, password);
    if (n < 0 || n >= (int)sizeof(conn)) return 2;

    if (SQLAllocEnv(&env) != SQL_SUCCESS) {
        return 3;
    }
    if (SQLAllocConnect(env, &dbc) != SQL_SUCCESS) {
        SQLFreeEnv(env);
        return 4;
    }
    if (SQLDriverConnect(
            dbc, NULL, (SQLCHAR *)conn, SQL_NTS,
            NULL, 0, NULL, SQL_DRIVER_NOPROMPT) != SQL_SUCCESS) {
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 5;
    }
    if (SQLAllocStmt(dbc, &stmt) != SQL_SUCCESS) {
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 6;
    }
    if (!SQL_SUCCEEDED(SQLExecDirect(
            stmt, (SQLCHAR *)"SELECT COUNT(*) FROM V$TABLES", SQL_NTS)) ||
        !SQL_SUCCEEDED(SQLFetch(stmt)) ||
        !SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            count, sizeof(count), &length)) || length == SQL_NULL_DATA) {
        SQLCHAR state[6] = {0}, message[512] = {0};
        SQLINTEGER code = 0;
        SQLSMALLINT used = 0;
        if (SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state,
                &code, message, sizeof(message), &used))) {
            fprintf(stderr, "%s %d %s\n", (char *)state, (int)code, (char *)message);
        }
        SQLFreeStmt(stmt, SQL_DROP);
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 7;
    }

    printf("query succeeded: %s\n", (char *)count);
    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return 0;
}
```

成功すると `query succeeded: ` の後に現在の `V$TABLES` の行数が表示されます。終了コード 2 は接続設定、3 は環境の割り当て、4 は接続ハンドルの割り当て、5 は認証・接続、6 は文ハンドルの割り当て、7 は SQL 実行または結果受信の失敗を示します。接続失敗時は `SQL_HANDLE_DBC` と `dbc` で、実行失敗時は `SQL_HANDLE_STMT` と `stmt` で診断情報を取得します。

失敗原因を出力する必要があるアプリケーションは、`SQLGetDiagRec()` または既存コードの
`SQLError()` で SQLSTATE、ネイティブエラーコード、メッセージを読み取ります。

## 標準的な実行フロー {#standard-execution-flow}

1. 環境ハンドルと接続ハンドルを割り当てます。
2. `SQLDriverConnect()` または `SQLConnect()` で接続します。
3. 文ハンドルを割り当てます。
4. `SQLPrepare()` と `SQLExecute()`、または `SQLExecDirect()` で SQL を実行します。
5. `SQLBindCol()` で結果列を指定して `SQLFetch()` を呼び出すか、先に `SQLFetch()` で行を取得し、`SQLGetData()` で列を読み取ります。
6. 文、接続、環境の順にリソースを解放します。

入力値は文字列として連結せず、`SQLBindParameter()` でバインドします。NULL 許容性は
`SQLDescribeCol()` の最後の引数、または `SQLColAttribute(..., SQL_DESC_NULLABLE, ...)` で確認します。

## Named Bind Parameter {#named-bind-parameter}

サーバーとドライバーが名前付きパラメーターに対応していれば、`:name` のプレースホルダーを `SQLBindParameterByName()` でバインドできます。同じ名前が複数回現れる場合は、すべての位置に 1 つの値が適用されます。共通の制約と例は[名前付きパラメーター](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

サポートを確認できない環境では、標準の `?` プレースホルダーと `SQLBindParameter()` を使用します。

## INSERT 結果の ROWID {#rowid-from-an-insert}

Standard Edition で単一の `INSERT ... VALUES` が成功した後、生成された ROWID が必要な場合は次の方法を使用します。

- SQLCLI 拡張では `SQLGetGeneratedRowID()` を使います。
- 標準 ODBC には生成された ROWID を取得する専用 API がありません。

バッチ、Append、`INSERT ... SELECT`、UPSERT で同じ戻り値を想定しないでください。詳細な範囲は
[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

## Append 拡張 API {#append-extension-apis}

高速入力は通常の文と分けた Append フローを使用します。

| 段階 | 主な関数 |
|------|-----------|
| オープン | 全列には `SQLAppendOpen()` を使います。対象列を選択するには `SQLAppendOpenColumns()` または `SQLAppendOpenColumnsW()` を使います。|
| 1 行の入力 | `SQLAppendDataV2()` または使用中のバージョンが対応する Append 関数 |
| バッチ入力 | `SQLAppendBatch()` |
| サーバーへの反映 | `SQLAppendFlush()` |
| エラーコールバック | `SQLAppendSetErrorCallback()` |
| クローズ | `SQLAppendClose()` |

Append 行の列順序と型は、対象テーブルのスキーマと完全に一致する必要があります。文字列、バイナリ、
IP、DATETIME、NULL の表現は、インストール済み `machbase_sqlcli.h` の `SQL_APPEND_PARAM` 定義に基づいて記述します。エラーコールバックでは失敗行とサーバーエラーを記録しますが、パスワードや機密の生データはログに残しません。

有効な Append ハンドルがある接続は通常のクエリと共有せず、close 結果の成功・失敗件数を確認します。

## マルチスレッドとリソース管理 {#threads-and-resource-management}

- スレッドごとに接続と文を分けます。
- 複数のスレッドから同じ文ハンドルや Append ハンドルを同時に使わないでください。
- すべてのエラー経路でもハンドルを逆順に解放するよう、後処理関数を用意します。
- 再試行前に、前の接続と Append の状態が完全に閉じているか確認します。
- 大量入力では成功件数と失敗件数の両方を記録します。

## API 詳細の確認 {#check-api-details}

関数プロトタイプ、定数、構造体は、ライブラリと同じバージョンの `$MACHBASE_HOME/include/machbase_sqlcli.h` を基準にします。サンプルを別バージョンのヘッダーと混在させず、コンパイル、リンク、設定したポートへの接続テストをデプロイ手順に組み込みます。

## DECIMAL Append {#decimal-append}

`SQLAppendDataV2()` と `SQLAppendBatch()` で `DECIMAL` または `NUMERIC` 値を入力する際は、
32 バイトの不透明型 `SQL_APPEND_NUMERIC` と公開生成関数を使用します。アプリケーションで内部バイトを直接作成・変更しません。

| 入力 | 関数 |
|---|---|
| UTF-8 の数値文字列 | `SQLAppendNumericFromString()` |
| 符号付き・符号なし整数 | `SQLAppendNumericFromInt64()`, `SQLAppendNumericFromUInt64()` |
| `SQL_NUMERIC_STRUCT` | `SQLAppendNumericFromSQLNumeric()` |
| NULL | `SQLAppendNumericSetNull()` |

正確な値を保持するには、文字列または `SQL_NUMERIC_STRUCT` を優先します。型配列には
`SQL_APPEND_TYPE_NUMERIC` または `SQL_APPEND_TYPE_DECIMAL` を指定し、対象列の精度とスケールに基づいてオーバーフローと丸めを確認してください。

## ARRAY と選択列 Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 は、`SQL_MACHBASE_ARRAY_DESC` による型付き ARRAY の検索・バインドと、
`SQL_MACHBASE_SPARSE_ARRAY_DESC` によるスパース入力をサポートします。通常の Open でも ARRAY 列にスパース配列の記述子を渡せます。

```c
SQLAppendOpen(statement, (SQLCHAR *)"ARRAY_APPEND_FULL_EXAMPLE", 0);
row[0].mLong = 1;
row[1].mVar.mData = &sparse;
row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
SQLAppendDataV3(statement, row, 2);
SQLAppendClose(statement, &success, &failure);
```

上記コードは `ID LONG, A INT32[4]` テーブルの入力順序に従います。接続・ディスクリプター・バッファーの準備とエラー処理を含む[通常 Open の全体例](/ja/dbms/connect/data-input-load-export/array-append/#c-full-open)を先に確認してください。旧式の `SQLAppendData(void *[])` にディスクリプターを渡す方式とは異なります。

一部の列または固定 ARRAY 要素だけを選択する場合は、`SQLAppendOpenColumns()` または
`SQLAppendOpenColumnsW()` を使用します。

```c
SQLCHAR *targets[] = {
    (SQLCHAR *)"ID",
    (SQLCHAR *)"CHANNELS[0]",
    (SQLCHAR *)"CHANNELS[3]",
    NULL
};

SQLAppendOpenColumns(statement, (SQLCHAR *)"SENSOR_ARRAY", targets, 0);
```

ARRAY 要素の対象とスパース配列の記述子の位置は 0 始まりのインデックスです。列名リストの最後の要素は
`NULL` である必要があります。`SQLAppendBatch()` は ARRAY をサポートしません。ディスクリプター定義、配列全体の NULL と要素 NULL の処理、直接 ODBC ハンドルの制約は
[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

## 実際の空値と NULL のバインド {#bind-empty-values-and-null-separately}

{{< dbms_since "v9.0.0" >}}

サーバーとドライバーがプロトコル 4.0.5 に対応している場合、可変長入力で長さの指示子に 0 を明示すると、NULL とは異なる空の値を表します。SQL_NULL_DATA は SQL NULL です。SQL_NTS で渡した空文字列には従来の NULL の扱いが適用されます。長さ 0 の値にも有効なバッファーと指示子を指定します。SQL リテラル `''` では実際の空の値をバインドできません。

バイナリは SQL_C_BINARY で受け取ります。SQL_C_CHAR や CLI での 16 進表示と、SQL で BLOB から文字列に CAST する処理の違いに注意してください。結果のインジケーターが 0 の場合と SQL_NULL_DATA の場合も区別します。BLOB は SQLDescribeCol では SQL_BINARY、SQLColAttribute の型属性では SQL_BLOB と表示される場合があります。どちらの API の長さも同じ結果ペイロードの上限を示します。

BLOB_TO_TEXT は TEXT を、TEXT_TO_BLOB は BLOB を返します。非定数の結果の宣言長は 64 MiB です。定数畳み込みで実際の長さまで短くなることがあります。保存するときはテーブルの形式も確認します。

| バインドした値 | 保存・取得時の扱い |
|---|---|
| 長さ 0 と有効なバッファー | 実際の空の値。9.0 Standard で新規作成した TRANSACTION の VARCHAR、TEXT、CLOB、BINARY、BLOB 列で保持 |
| `SQL_NULL_DATA` | SQL NULL |
| `SQL_NTS` と空文字列 | 従来の NULL の扱いを維持 |

長さ 0 を保存できないテーブルでは `INSERT` がエラーになります。サーバーだけを更新して旧形式が残っているテーブルは、[空の値と SQL NULL](/ja/dbms/tables/transaction/table-structure-schema/#empty-values)の移行手順を確認してください。

[文字セット変換関数](/ja/dbms/sql/functions/functions-full/#blob_to_text)と[サーバーとドライバーの互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#transmitting-genuinely-empty-values)を参照してください。

## 可変長 ARRAY のバッファーサイズ {#checking-buffer-size-for-a-variable-length-array}

{{< dbms_since "v9.0.0" >}}

Machbase SQLCLI で型を指定してバインドするには、`SQL_C_MACHBASE_ARRAY` と `SQL_MACHBASE_ARRAY` を使います。`SQL_MACHBASE_ARRAY_DESC` の count は実際の長さ、capacity はバッファーに収容できる要素数です。NULL 要素は element_indicators に SQL_NULL_DATA を指定します。配列全体の NULL はパラメーターのインジケーターで、空の配列は count=0 で渡します。

SQLGetData は count に実際の長さ、indicator にペイロードのバイト数を返します。capacity が足りないときは SQL_SUCCESS_WITH_INFO を返し、同じ行を大きなバッファーで再取得できます。SQLDescribeCol の列サイズは宣言上限です。SQL_DESC_OCTET_LENGTH はペイロードのバイト数の上限、SQL_DESC_TYPE_NAME は `DECIMAL(12,4)[7]` などの宣言型です。文字出力バッファーが不足すると 01004 を返します。Windows の SQLColAttributeW と SQLGetDescFieldW は UTF-16 のバイト数を返します。終端 NUL の領域は別に確保してください。

unixODBC で標準の文字列バインドを使う場合は `CAST(TO_VECTOR(?,65536) AS FLOAT[65536])` を指定できます。TO_VECTOR は NULL 要素を 0 に変換するため、NULL 要素を保持するには型を指定する ARRAY バインドを使います。SQLGetData(SQL_C_CHAR) で文字列の結果を分割して取得できます。

## MachCLI {#machcli}

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 のアプリでは `machcli.h` をインクルードし、`MachCLI*()` を呼び出していました。該当する呼び出しを Machbase SQLCLI（`machbase_sqlcli.h`）または ODBC に移行し、アプリを再ビルドしてください。

[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 型、取り消しと診断 {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

左から BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE の順です。

| 操作 | API と値 |
|---|---|
| 型 | `SQL_BIT, SQL_TYPE_DATE, SQL_TYPE_TIME, SQL_TYPE_TIMESTAMP` |
| ナノ秒の取得 | `SQL_C_MACHBASE_TIME_NS, SQL_TIMESTAMP_STRUCT.fraction` |
| 入力型と NULL | `SQLDescribeParam, SQL_NULL_DATA` |
| 取り消し | `SQLCancel(hstmt)` |
| 診断 | `SQLGetDiagRec, SQLGetDiagField, HY008` |

[取り消し結果と接続の再利用](/ja/dbms/connect/concepts-common/#cancel90) · [エラー位置](/ja/dbms/reference/error-codes/#sqlstate)

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `SQLGetDiagRec` (`NativeError`, `SQLState`) を確認します。エラー番号 2391
で同順位を判別します。SQLSTATE `21000` は他のエラーにも使われます。[旧サーバーとの互換性](/ja/dbms/reference/error-codes/#tie-conflict)

## C でエラー位置を取得する {#read-an-error-position-in-c}

{{< dbms_since "v9.0.0" >}}

専用接続で確保した文ハンドルを渡します。存在しない列を準備すると `42703 2056 8` と表示します。再利用前に診断を読み実習接続を閉じます。

```c
#include <stdio.h>
#include <machbase_sqlcli.h>

int diagnose(SQLHSTMT stmt)
{
    SQLCHAR state[6] = {0}, message[1024];
    SQLINTEGER code = 0, position = 0;
    SQLSMALLINT length = 0;
    SQLRETURN rc;
    rc = SQLExecDirect(stmt, (SQLCHAR *)"ALTER SESSION SET DETAILED_ERRORS=ON", SQL_NTS);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLPrepare(stmt, (SQLCHAR *)"SELECT wrong_column", SQL_NTS);
    if (rc != SQL_ERROR) return 1;
    rc = SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state, &code, message,
                       sizeof(message), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLGetDiagField(SQL_HANDLE_STMT, stmt, 1, SQL_DIAG_MACHBASE_POSITION,
                         &position, sizeof(position), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    printf("%s %d %d\n", state, (int)code, (int)position);
    return 0;
}
```

`SQLError` と `SQLGetDiagRec` で SQLSTATE と番号を取得します。`SQLGetDiagField` で `SQL_DIAG_MACHBASE_COLUMN` と `SQL_DIAG_MACHBASE_PARAMETER` も SQLINTEGER として読みます。値がなければ SQL_NO_DATA です。

## 実行中の検索の取り消し {#cancel-example}

{{< dbms_since "v9.0.0" >}}

実習専用接続で時間のかかる検索文を sql として渡します。200 ミリ秒後に取り消しを要求し、元の実行結果で完了と取り消しを区別します。3027 を確認後に同じ接続で SELECT 1 を実行します。専用の文ハンドルと POSIX スレッドを使います。戻り値 0 は再利用成功です。

```c
#include <stdio.h>
#include <pthread.h>
#include <unistd.h>
#include <machbase_sqlcli.h>

static void *cancel_later(void *stmt)
{
    usleep(200000);
    SQLCancel((SQLHSTMT)stmt);
    return NULL;
}

int run(SQLHSTMT stmt, SQLCHAR *sql)
{
    pthread_t worker;
    SQLINTEGER code = 0;
    SQLSMALLINT len;
    SQLCHAR state[6], message[1024];
    if (pthread_create(&worker, NULL, cancel_later, stmt)) return 1;
    SQLRETURN rc = SQLExecDirect(stmt, sql, SQL_NTS);
    pthread_join(worker, NULL);
    if (rc == SQL_ERROR) {
        if (!SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1,
                state, &code, message, sizeof(message), &len))) return 1;
        printf("%s %d\n", state, (int)code);
        if (code != 3027) return 1;
    } else if (!SQL_SUCCEEDED(rc)) return 1;
    SQLFreeStmt(stmt, SQL_CLOSE);
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt, (SQLCHAR *)"SELECT 1", SQL_NTS))) return 1;
    return !SQL_SUCCEEDED(SQLFetch(stmt));
}
```

## STAGE · PREPARE / EXECDIRECT {#stage-types}

{{< dbms_since "v9.0.0" >}} Standard Edition

| SQL | 文の種類 |
|---|---:|
| CREATE STAGE | 31 |
| DROP STAGE | 32 |
| ALTER STAGE SET / RENAME TO | 33 |
| GRANT ON STAGE | 34 |
| REVOKE ON STAGE | 35 |
| SHOW STAGES, DESC STAGE, ALTER STAGE … FILE / DIRECTORY | 512 (SELECT) |

旧番号 30 は未使用です。[ファイル操作](/ja/dbms/sql/syntax/stage-syntax/#file-actions)では結果行の STATUS と MESSAGE を確認します。[JDBC ページ移動](/ja/dbms/stage/listing/#jdbc-pages)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [c/transfer.c](/assets/dbms/stage/transfer/c/transfer.c)

SQL を準備していないハンドルで使う Machbase 独自の ODBC 拡張です。戻り値と転送量を別々に確認し、失敗時は SQLGetDiagRec を使用します。UTF-16 パスには SQLStagePutFileW / SQLStageGetFileW、SQLStagePutOpenW / SQLStageGetOpenW 版を使います。

- `SQLStagePutOpen` → `SQLStagePutData` → `SQLStagePutClose`。サイズ不明は -1、空ファイルは Data を省略します。
- `SQLStageGetOpen` → `SQLStageGetData` → `SQLStageGetClose`。SQL_NO_DATA まで読み、中断時は同じハンドルで `SQLStageAbort` を呼びます。

```c
SQLBIGINT sent = 0, received = 0;
SQLRETURN rc = SQLStagePutFile(stmt, (SQLCHAR *)"sensor.csv",
                              (SQLCHAR *)"@~/c.csv", &sent);
if (SQL_SUCCEEDED(rc)) {
    rc = SQLStageGetFile(stmt, (SQLCHAR *)"@~/c.csv",
                         (SQLCHAR *)"c-copy.csv", &received);
}
```

展開先のフォルダーで実行します。

```bash
gcc c/transfer.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o stage-c
MACHBASE_CONNECTION_STRING="SERVER=$MACH_HOST;PORT_NO=$MACH_PORT;UID=$MACH_USER;PWD=$MACHBASE_PASSWORD;CONNTYPE=1" \
LD_LIBRARY_PATH="$MACHBASE_HOME/lib" ./stage-c
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
