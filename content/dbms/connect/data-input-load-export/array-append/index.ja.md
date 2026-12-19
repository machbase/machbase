---
type: dbms
title: スパース ARRAY と Append の列指定
weight: 10
toc: true
description: 4 チャネルの一部だけを送る場合の入力位置を指定し、要素の欠損と配列全体の NULL を区別します。
nextstep: sql/types/array
aliases:
  - /dbms/development-tools-integration/data-input-load-export/array-append/
  - /dbms-9.0/development-tools-integration/data-input-load-export/array-append/
---

{{< dbms_since "v8.7.0" >}}

4 チャネルの測定値を 1 つの列 `A INT32[4]` に保存するとします。最初の測定ではチャネル 1 と 4 だけから値を受信しました。SQL では配列の位置を**0 から**数えるため、`A[0]` と `A[3]` に値を入れます。

| 受信したチャネル | 渡す位置と値 | 配列の長さ |
|---|---|---:|
| 1 と 4 | `A[0]` に 10、`A[3]` に 40 | 4 |
| 2 と 4 | `A[1]` に 200、`A[3]` に 400 | 4 |
| 測定値なし | 4 要素すべてが NULL の配列 | 4 |
| 配列なし | 配列全体が NULL | NULL |

ある要素に 0 を入れると、その位置には有効な測定値 0 が保存されます。表で省略した位置の値は NULL です。[検索結果](#verify-the-results)の `ARRAY_LENGTH(A)` で、配列自体がない場合と値だけが入っていない場合を区別してください。

位置が毎回変わるときは、**スパース配列（疎な ARRAY）**に位置と値の組を入れます。常に同じ 2 か所だけを送る場合は、セッションを開くときに**対象列**として `ID`、`A[0]`、`A[3]` を一度指定し、各行では値だけを送ります。両方式の併用もできます。例えば `ID` と `A` だけを選び、`A` ごとに異なるスパース配列オブジェクトを渡します。Node.js では全列入力でも列定義が必要です。

## 言語別の例 {#examples-by-language}

最初に[実習の準備](#prepare-and-rerun-the-examples)を読み、言語と方法を 1 つずつ選んで実行し、[4 行の結果を照合](#verify-the-results)してください。同じテーブルに各例を続けて実行すると入力が重複します。

| SDK | 全列入力 | 選択入力 |
|---|---|---|
| [C SQLCLI](/ja/dbms/connect/cli-odbc/) | [通常の Open](#c-full-open) | [列または要素を選択](#c-selected-open) |
| C++ SQLCLI | [通常の Open](#cpp-full-open) | [列または要素を選択](#cpp-selected-open) |
| Machbase ODBC 拡張 | [通常の Open](#odbc-full-open) | [列または要素を選択](#odbc-selected-open) |
| [JDBC](/ja/dbms/connect/jdbc/append-api/) | [通常の Open](#jdbc-full-open) | [列または要素を選択](#jdbc-selected-open) |
| [Python DB-API](/ja/dbms/connect/python/) | [列引数を省略](#python-full-open) | [columns を指定](#python-selected-open) |
| Python 互換 API | [appendOpen](#python-legacy-full-open) | [appendOpenColumns](#python-legacy-selected-open) |
| [Node.js](/ja/dbms/connect/node-js-typescript/) | [全列を定義](#node-full-columns) | [選択した列を定義](#append-with-selected-column-and-element-definitions-ref) |
| [.NET](/ja/dbms/connect/net-connector/) | [通常の Open](#dotnet-full-open) | [列または要素を選択](#dotnet-selected-open) |
| [Go](/ja/dbms/connect/go/) | [列の引数を省略](#go-full-open) | [列または要素を選択](#go-selected-open) |

`ARRAY` 型の宣言、通常の入力、検索、SDK 別の密な ARRAY 処理は
[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

## 入力方式の選択 {#choose-an-input-method}

| 要件 | 推奨方式 |
|---|---|
| SQL で 1 行のうち値がある位置だけを指定 | `ARRAY_SPARSE(position => value, ...)` |
| 複数の Append 行が常に同じ位置を入力 | Append Open の `A[0]`、`A[3]` 対象 |
| 通常の Open で全列を入力し、行ごとに ARRAY の位置が変わる | 各行の ARRAY 値に SDK のスパース配列オブジェクトを渡す |
| 一部の列のみ入力し、ARRAY 位置も変わる | 列選択で配列全体の `A` を指定し、SDK のスパース配列オブジェクトを渡す |
| 配列が存在し、要素がすべて NULL の場合 | 空のスパース配列オブジェクト |
| ARRAY 自体が NULL | SQL の `NULL` または SDK で配列全体の NULL を表す値 |

位置は SQL とすべての Machbase 専用 SDK API で 0 から始まります。

## SQL で異なる位置に値を入力する {#write-values-at-different-positions-with-sql}

SQL の書き方だけを比較する場合は、この節の `ARRAY_INSERT_EXAMPLE` を使用します。ID 2 の入力はどちらの書き方でも同じ行になるため、一方だけを実行します。SDK だけを使うときはこの節を飛ばし、[空のテーブルの準備](#prepare-and-rerun-the-examples)から始めてください。

### ARRAY_SPARSE {#array_sparse}

対象列がある INSERT または UPDATE の文脈では、位置と値だけを指定します。

```sql
CREATE LOG TABLE ARRAY_INSERT_EXAMPLE
(
    ID LONG,
    A  INT32[4]
);

INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));
```

SELECT のように対象型を推論できない文脈では、要素型と要素数を先に指定します。

```sql
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);
SELECT ARRAY_SPARSE(DECIMAL(12,4)[4], 1 => 1.2500);
```

- 位置は `0..cardinality-1` の範囲の整数リテラルである必要があります。
- ペアの順序は任意ですが、同じ位置を重複指定できません。
- 省略した位置と `position => NULL` は要素 NULL になります。
- `ARRAY_SPARSE()` または `ARRAY_SPARSE(INT32[4])` は、全要素が NULL の ARRAY です。
- 配列全体の NULL は `ARRAY_SPARSE()` ではなく SQL の `NULL` で入力します。
- 不正な位置や要素変換は文全体を失敗させます。

### 角括弧内に位置と値を指定する {#direct-sparse-shorthand}

`ARRAY_SPARSE` ラッパーなしで、角括弧内に位置と値のペアを直接記述できます。

```sql
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A)
VALUES (2, [0 => 10, 3 => 40]);

SELECT [1 => 12, 33 => 23];
```

対象の ARRAY があればその型と要素数を使います。単独の式では密な ARRAY と同様に共通の数値型を推論し、要素数を `最大位置 + 1` で決定します。したがって 2 番目の例は `INT32[34]` になります。

単独の式ですべての要素が NULL のスパース ARRAY を指定すると、要素型を推論できずエラーになります。この場合は `ARRAY_SPARSE(TYPE[N], ...)` を使用します。`[]` は従来どおり密な空配列のコンストラクターです。`ARRAY[0 => 1]` は使用できません。

### INSERT の列リストに位置を指定する {#specify-positions-in-the-insert-column-list}

複数行で同じ位置に入力する場合は、列リストに対象要素を直接指定します。前の節で ID 2 を入力済みなら、以下では ID 3 と ID 4 だけを追加してください。

```sql
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A[0], A[3])
VALUES (2, 10, 40);

-- Aは存在しますが全要素がNULLです。
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A[0], A[3])
VALUES (3, NULL, NULL);

-- A自体がNULLです。
INSERT INTO ARRAY_INSERT_EXAMPLE (ID)
VALUES (4);
```

同じ文の入力先リストで `A` と `A[0]` を併記したり、同じ要素を 2 回指定したりはできません。スカラー列や範囲外の位置を要素の入力先にするとエラーになります。

要素位置を指定した対象は `INSERT ... VALUES` と Append の選択対象でサポートします。
`INSERT ... SELECT` と `UPDATE ... SET A[0] = ...` ではサポートしません。

SQL の比較を終えたら、今回作成した `ARRAY_INSERT_EXAMPLE` だけを削除してください。SDK で使う `ARRAY_APPEND_EXAMPLE` とは別の名前です。

## Append の共通規則 {#common-append-rules}

### 全列または選択した列への入力 {#append-full-rows-or-selected-columns}

通常の Open ではテーブルの入力列順、列を指定した Open では指定した対象リストの順序を使います。以下の通常の Open の例では `ID`、`A` の順で値を 2 つ渡し、`_arrival_time` を別に入れません。LOG の自動時刻は各 API が処理します。受信時刻を明示的に入力するには各 SDK の時刻指定 API を使います。

Node.js は通常 Open と選択 Open が別メソッドに分かれていません。全体入力にも `name` と `type` のある列定義が必要で、この実習では `ID` と `A` をテーブル順に列挙します。
`appendOpen(table)` だけを呼び出す方式や、空の列リストを渡す方式はサポートしません。

### 実習の準備と再実行 {#prepare-and-rerun-the-examples}

[共通の接続変数](/ja/dbms/connect/#common-connection-information)を設定したターミナルで、使用する SDK の最初の読み取り専用クエリを実行してください。プログラムと SQL で同じデータベースとアカウントを使います。接続文字列を直接組み立てる例では、値にセミコロンが含まれないことを前提としています。

**通常の Open の例**はファイル名に `full` が付き、次の空のテーブルが必要です。

```sql
CREATE LOG TABLE ARRAY_APPEND_FULL_EXAMPLE (ID LONG, A INT32[4]);
```

**列を選択する Open の例**では次の空のテーブルを使います。ただし[C の列選択例](#c-selected-open)はプログラムがテーブルを作成するので、事前には作成しません。

```sql
CREATE LOG TABLE ARRAY_APPEND_EXAMPLE (ID LONG, A INT32[4]);
```

同名のテーブルがあれば、いったん止めます。以前の SDK 例で自分が作成したものなら、[後片付け](#sparse-append-cleanup)をしてから空のテーブルを用意します。他の人が使っているテーブルなら、新しい実習用 DB を選ぶか、コードと準備用 SQL の両方で名前を変えます。別の言語の SDK を試すときも空のテーブルから始めます。

### 共通の結果 {#common-results}

どちらの入力方式でも次の 4 行を作成します。通常の例では ID 1 もスパース配列オブジェクトで入力し、列選択の例では ID 1 の入力で固定位置の要素を指定します。

```text
ID=1  A=[10,null,null,40]       スパース配列オブジェクトまたは固定位置の要素
ID=2  A=[null,200,null,400]     ARRAY 列にスパース配列オブジェクト
ID=3  A=[null,null,null,null]   空のスパース配列オブジェクト
ID=4  A=NULL                    whole NULL
```

スパース配列オブジェクトで省略した ARRAY 要素は要素 NULL になります。`entry_count == 0` や空のスパース配列オブジェクトは、長さ 0 の配列ではなく、宣言された長さのすべての要素が NULL の配列です。全体 NULL は配列値自体がないことを意味し、`ARRAY_LENGTH` の結果も NULL です。

### 対象列を指定して Open するときの規則 {#open-an-appender-for-selected-columns}

次の規則は**選択 Open の対象リスト**に適用されます。通常 Open で列引数を省略することと
「空の選択リスト」を混同しないでください。

選択リストにない通常の列は既存の Append 規則に従って処理されます。

- NULL 許容列は NULL を使用します。
- DEFAULT がある列は DEFAULT を使用します。
- 値が必須の列が欠けると、Append Open または行入力が失敗します。

選択対象リストは空にできず、大文字・小文字を無視して重複してはいけません。
ARRAY 全体の対象と、同じ ARRAY の要素対象を同時に開くことはできません。
Append Open 後は、各行の値の数と順序が対象リストと完全に一致する必要があります。

行入力中にエラーが発生しても開いた Append ハンドルは閉じる必要があります。
Append Open 自体が失敗した場合は SDK が内部状態を解放するため、同じ接続を再使用できます。

## C SQLCLI {#c-sqlcli}

ARRAY の入力と検索には次の公開型を使用します。

| 型または定数 | 用途 |
|---|---|
| `SQL_MACHBASE_ARRAY` | SQL ARRAY 型の識別 |
| `SQL_C_MACHBASE_ARRAY` | 密な ARRAY の検索・バインド用ディスクリプター |
| `SQL_C_MACHBASE_SPARSE_ARRAY` | プリペアドステートメントでのスパース ARRAY 入力 |
| `SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH` | Append スパース配列の記述子の識別 |

<a id="c-full-open"></a>

### 通常 Open でスパース ARRAY を入力 {#append-a-sparse-array-with-standard-open}

`SQLAppendOpen()` で開き、`SQL_APPEND_PARAM` 配列に `ID` と `A` を渡します。
`A` の `mVar.mData` には `SQL_MACHBASE_SPARSE_ARRAY_DESC` のアドレス、`mVar.mLength` には
`SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH` を指定します。列選択は行わず、値の数を明示する
`SQLAppendDataV3(..., row, 2)` を使用します。旧式の `SQLAppendData(void *[])` にこのディスクリプターをそのまま渡す例ではありません。

前の準備用 SQL で作った空の `ARRAY_APPEND_FULL_EXAMPLE` を使用します。ディスクリプターと位置、値、指示子のバッファーは Append 呼び出しが完了するまで有効な状態にします。同じハンドルを開いたまま 1 行目と 2 行目で入力位置を変え、空の疎配列と配列全体の NULL も入力します。

```c
/* sparse_append_full.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc)
{
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

static void fail(SQLHENV env, SQLHDBC dbc, SQLHSTMT stmt, const char *where)
{
    SQLCHAR state[6] = {0};
    SQLCHAR message[1024] = {0};
    SQLINTEGER native = 0;
    SQLSMALLINT length = 0;
    SQLError(env, dbc, stmt, state, &native, message,
             (SQLSMALLINT)sizeof(message), &length);
    fprintf(stderr, "%s: %s %d %s\n", where, state, (int)native, message);
    exit(EXIT_FAILURE);
}

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT sql = SQL_NULL_HSTMT;
    SQLHSTMT append = SQL_NULL_HSTMT;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    SQL_APPEND_PARAM row[2];
    SQLUSMALLINT positions[2] = {0, 3};
    SQLINTEGER values[2] = {10, 40};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse;
    SQLBIGINT success = 0;
    SQLBIGINT failure = 0;
    SQLINTEGER id;
    SQLLEN idInd;
    SQLLEN textInd;
    SQLCHAR text[128];

    if (!ok(SQLAllocEnv(&env)) || !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, conn, SQL_NTS, NULL, 0, NULL,
                             SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &sql)) || !ok(SQLAllocStmt(dbc, &append)))
        fail(env, dbc, SQL_NULL_HSTMT, "connect");

    memset(&sparse, 0, sizeof(sparse));
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;

    memset(row, 0, sizeof(row));
    if (!ok(SQLAppendOpen(append,
            (SQLCHAR*)"ARRAY_APPEND_FULL_EXAMPLE", 0)))
        fail(env, dbc, append, "sparse open");

    row[0].mLong = 1;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "first sparse row");
    }

    positions[0] = 1;
    values[0] = 200;
    values[1] = 400;
    row[0].mLong = 2;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "sparse row");
    }

    row[0].mLong = 3;
    sparse.entry_count = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "empty sparse row");
    }

    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "whole NULL row");
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 4 || failure != 0)
        fail(env, dbc, append, "sparse close");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID", SQL_NTS)))
        fail(env, dbc, sql, "select");
    if (!ok(SQLBindCol(sql, 1, SQL_C_SLONG, &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(sql, 2, SQL_C_CHAR, text, sizeof(text), &textInd)))
        fail(env, dbc, sql, "bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(sql);
        if (fetch == SQL_NO_DATA)
            break;
        if (!ok(fetch))
            fail(env, dbc, sql, "fetch verify");
        printf("%d %s\n", (int)id,
               textInd == SQL_NULL_DATA ? "NULL" : (char*)text);
    }

    SQLFreeStmt(append, SQL_DROP);
    SQLFreeStmt(sql, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return EXIT_SUCCESS;
}
```

```bash
cc -I"$MACHBASE_HOME/include" sparse_append_full.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_full
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full
```

プログラムは Close の成功 4 件・失敗 0 件を確認し、検索した ID と配列を出力します。詳細な期待値は[結果の確認](#verify-the-results)と比較します。入力エラー時は Append を閉じてからプロセスを終了します。再試行前に、テーブルに実際に反映された行を確認します。

<a id="c-selected-open"></a>

### 選択列 Open で入力 {#append-with-selected-column-open}

`SQLAppendOpenColumns()` とワイド文字版は、最後の要素が `NULL` の列名ポインター配列を受け取ります。列数を指定する別の引数はありません。

```c
SQLRETURN SQL_API SQLAppendOpenColumns(
    SQLHSTMT     aStmtHandle,
    SQLCHAR     *aTableName,
    SQLCHAR    **aColumnNames,
    SQLINTEGER   aErrorCheckCount);

SQLRETURN SQL_API SQLAppendOpenColumnsW(
    SQLHSTMT     aStmtHandle,
    SQLWCHAR    *aTableName,
    SQLWCHAR   **aColumnNames,
    SQLINTEGER   aErrorCheckCount);
```

`aColumnNames == NULL` または最初の要素が `NULL` の場合はエラーです。C ポインターには配列長の情報がないため、呼び出し側は必ず最後の `NULL` まで有効な配列を渡す必要があります。終端の `NULL` を忘れると配列境界外を読み取る可能性があるため、安全に診断されるとは考えないでください。

次の `sparse_append.c` は実行時に `ARRAY_APPEND_EXAMPLE` を作成し、4 行を Append して結果を表示します。同名のテーブルがあれば作成の段階で止まります。

```c
/* sparse_append.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc)
{
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

static void fail(SQLHENV env, SQLHDBC dbc, SQLHSTMT stmt, const char *where)
{
    SQLCHAR state[6] = {0};
    SQLCHAR message[1024] = {0};
    SQLINTEGER native = 0;
    SQLSMALLINT length = 0;
    SQLError(env, dbc, stmt, state, &native, message,
             (SQLSMALLINT)sizeof(message), &length);
    fprintf(stderr, "%s: %s %d %s\n", where, state, (int)native, message);
    exit(EXIT_FAILURE);
}

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT sql = SQL_NULL_HSTMT;
    SQLHSTMT append = SQL_NULL_HSTMT;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", NULL};
    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", NULL};
    SQL_APPEND_PARAM row[3];
    SQLUSMALLINT positions[2] = {1, 3};
    SQLINTEGER values[2] = {200, 400};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse;
    SQLBIGINT success = 0;
    SQLBIGINT failure = 0;
    SQLINTEGER id;
    SQLLEN idInd;
    SQLLEN textInd;
    SQLCHAR text[128];

    if (!ok(SQLAllocEnv(&env)) || !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, conn, SQL_NTS, NULL, 0, NULL,
                             SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &sql)) || !ok(SQLAllocStmt(dbc, &append)))
        fail(env, dbc, SQL_NULL_HSTMT, "connect");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"CREATE LOG TABLE ARRAY_APPEND_EXAMPLE(ID LONG,A INT32[4])",
        SQL_NTS)))
        fail(env, dbc, sql, "create");

    memset(row, 0, sizeof(row));
    row[0].mLong = 1;
    row[1].mInteger = 10;
    row[2].mInteger = 40;
    if (!ok(SQLAppendOpenColumns(append,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", fixed, 0)))
        fail(env, dbc, append, "fixed open");
    if (!ok(SQLAppendDataV3(append, row, 3))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "fixed row");
    }
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 1 || failure != 0)
        fail(env, dbc, append, "fixed close");

    memset(&sparse, 0, sizeof(sparse));
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;

    memset(row, 0, sizeof(row));
    if (!ok(SQLAppendOpenColumns(append,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", whole, 0)))
        fail(env, dbc, append, "sparse open");

    row[0].mLong = 2;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "sparse row");
    }

    row[0].mLong = 3;
    sparse.entry_count = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "empty sparse row");
    }

    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "whole NULL row");
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 3 || failure != 0)
        fail(env, dbc, append, "sparse close");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_EXAMPLE ORDER BY ID", SQL_NTS)))
        fail(env, dbc, sql, "select");
    if (!ok(SQLBindCol(sql, 1, SQL_C_SLONG, &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(sql, 2, SQL_C_CHAR, text, sizeof(text), &textInd)))
        fail(env, dbc, sql, "bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(sql);
        if (fetch == SQL_NO_DATA)
            break;
        if (!ok(fetch))
            fail(env, dbc, sql, "fetch verify");
        printf("%d %s\n", (int)id,
               textInd == SQL_NULL_DATA ? "NULL" : (char*)text);
    }

    SQLFreeStmt(append, SQL_DROP);
    SQLFreeStmt(sql, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return EXIT_SUCCESS;
}
```

次のようにビルドして実行します。

```bash
cc -I"$MACHBASE_HOME/include" sparse_append.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append
```

ディスクリプターの位置は 0 始まりです。ソートは不要ですが重複できません。エントリーのインジケーターが `SQL_NULL_DATA` の場合、その位置は要素 NULL です。
`entry_count == 0` は空のスパース ARRAY で、配列全体の NULL は `mVar.mData = NULL`、
`mVar.mLength = 0` で指定します。

## C++ SQLCLI {#c-sqlcli-1}

<a id="cpp-full-open"></a>

### 通常 Open でスパース ARRAY を入力 {#append-a-sparse-array-with-standard-open-2}

C と同じディスクリプターと `SQLAppendOpen()` を使用します。位置・値バッファーは `std::array` で保持し、成功・例外の両経路で Append を閉じます。通常の実習テーブルを先に準備します。

```cpp
/* sparse_append_full.cpp */
#include <array>
#include <stdio.h>
#include <stdlib.h>
#include <iostream>
#include <stdexcept>
#include <machbase_sqlcli.h>

static bool ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

struct Handles {
    SQLHENV env{SQL_NULL_HENV};
    SQLHDBC dbc{SQL_NULL_HDBC};
    SQLHSTMT stmt{SQL_NULL_HSTMT};
    ~Handles() {
        if (stmt != SQL_NULL_HSTMT) SQLFreeStmt(stmt, SQL_DROP);
        if (dbc != SQL_NULL_HDBC) { SQLDisconnect(dbc); SQLFreeConnect(dbc); }
        if (env != SQL_NULL_HENV) SQLFreeEnv(env);
    }
};

int main() {
    Handles h;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    if (!ok(SQLAllocEnv(&h.env)) || !ok(SQLAllocConnect(h.env, &h.dbc)) ||
        !ok(SQLDriverConnect(h.dbc, nullptr, conn, SQL_NTS, nullptr, 0,
                             nullptr, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(h.dbc, &h.stmt)))
        throw std::runtime_error("connect");

    std::array<SQLUSMALLINT, 2> positions{0, 3};
    std::array<SQLINTEGER, 2> values{10, 40};
    std::array<SQLLEN, 2> indicators{0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse{};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions.data();
    sparse.values = values.data();
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators.data();
    std::array<SQL_APPEND_PARAM, 2> row{};
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;

    SQLBIGINT success = 0, failure = 0;
    if (!ok(SQLAppendOpen(h.stmt, (SQLCHAR*)"ARRAY_APPEND_FULL_EXAMPLE", 0)))
        throw std::runtime_error("SQLAppendOpen");
    try {
        for (int id = 1; id <= 4; ++id) {
            row[0].mLong = id;
            if (id == 2) {
                positions[0] = 1;
                values[0] = 200;
                values[1] = 400;
            } else if (id == 3) {
                sparse.entry_count = 0;
            } else if (id == 4) {
                row[1].mVar.mData = nullptr;
                row[1].mVar.mLength = 0;
            }
            if (!ok(SQLAppendDataV3(h.stmt, row.data(), 2)))
                throw std::runtime_error("SQLAppendDataV3");
        }
    } catch (...) {
        SQLAppendClose(h.stmt, &success, &failure);
        throw;
    }
    if (!ok(SQLAppendClose(h.stmt, &success, &failure)) ||
        success != 4 || failure != 0)
        throw std::runtime_error("SQLAppendClose");

    if (!ok(SQLExecDirect(h.stmt,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID", SQL_NTS)))
        throw std::runtime_error("verify query");
    SQLINTEGER id{}; SQLLEN idInd{}, arrayInd{}; SQLCHAR value[128]{};
    if (!ok(SQLBindCol(h.stmt, 1, SQL_C_SLONG,
                       &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(h.stmt, 2, SQL_C_CHAR,
                       value, sizeof(value), &arrayInd)))
        throw std::runtime_error("bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(h.stmt);
        if (fetch == SQL_NO_DATA) break;
        if (!ok(fetch)) throw std::runtime_error("fetch verify");
        std::cout << id << ' ' <<
            (arrayInd == SQL_NULL_DATA ? "NULL" : (char*)value) << '\n';
    }
}
```

```bash
c++ -std=c++11 -I"$MACHBASE_HOME/include" sparse_append_full.cpp \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_full_cpp
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full_cpp
```

<a id="cpp-selected-open"></a>

### 選択列 Open で入力 {#append-with-selected-column-open-2}

C++ 専用の転送オブジェクトを新設せず、SQLCLI ディスクリプターを使用します。次の例は RAII ラッパーで
close を保証し、C++ コンテナーの存続中にディスクリプターを送信します。

```cpp
/* sparse_append.cpp */
#include <array>
#include <stdio.h>
#include <stdlib.h>
#include <iostream>
#include <stdexcept>
#include <machbase_sqlcli.h>

static bool ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

struct Handles {
    SQLHENV env{SQL_NULL_HENV};
    SQLHDBC dbc{SQL_NULL_HDBC};
    SQLHSTMT stmt{SQL_NULL_HSTMT};
    ~Handles() {
        if (stmt != SQL_NULL_HSTMT) SQLFreeStmt(stmt, SQL_DROP);
        if (dbc != SQL_NULL_HDBC) { SQLDisconnect(dbc); SQLFreeConnect(dbc); }
        if (env != SQL_NULL_HENV) SQLFreeEnv(env);
    }
};

static void append(Handles& h, SQLCHAR **columns,
                   SQL_APPEND_PARAM *row, SQLINTEGER count) {
    SQLBIGINT success = 0, failure = 0;
    if (!ok(SQLAppendOpenColumns(h.stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", columns, 0)))
        throw std::runtime_error("SQLAppendOpenColumns");
    try {
        if (!ok(SQLAppendDataV3(h.stmt, row, count)))
            throw std::runtime_error("SQLAppendDataV3");
    } catch (...) {
        SQLAppendClose(h.stmt, &success, &failure);
        throw;
    }
    if (!ok(SQLAppendClose(h.stmt, &success, &failure)) || failure != 0)
        throw std::runtime_error("SQLAppendClose");
}

int main() {
    Handles h;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    if (!ok(SQLAllocEnv(&h.env)) || !ok(SQLAllocConnect(h.env, &h.dbc)) ||
        !ok(SQLDriverConnect(h.dbc, nullptr, conn, SQL_NTS, nullptr, 0,
                             nullptr, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(h.dbc, &h.stmt)))
        throw std::runtime_error("connect");

    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", nullptr};
    std::array<SQL_APPEND_PARAM, 3> row{};
    row[0].mLong = 1; row[1].mInteger = 10; row[2].mInteger = 40;
    append(h, fixed, row.data(), 3);

    std::array<SQLUSMALLINT, 2> pos{1, 3};
    std::array<SQLINTEGER, 2> val{200, 400};
    std::array<SQLLEN, 2> ind{0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse{};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = pos.data();
    sparse.values = val.data();
    sparse.value_stride = sizeof(val[0]);
    sparse.element_indicators = ind.data();

    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", nullptr};
    std::array<SQL_APPEND_PARAM, 2> sparseRow{};
    sparseRow[0].mLong = 2;
    sparseRow[1].mVar.mData = &sparse;
    sparseRow[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    append(h, whole, sparseRow.data(), 2);

    sparse.entry_count = 0;
    sparseRow[0].mLong = 3;
    append(h, whole, sparseRow.data(), 2);

    sparseRow[0].mLong = 4;
    sparseRow[1].mVar.mData = nullptr;
    sparseRow[1].mVar.mLength = 0;
    append(h, whole, sparseRow.data(), 2);

    if (!ok(SQLExecDirect(h.stmt,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_EXAMPLE ORDER BY ID", SQL_NTS)))
        throw std::runtime_error("verify query");
    SQLINTEGER id{}; SQLLEN idInd{}, arrayInd{}; SQLCHAR value[128]{};
    if (!ok(SQLBindCol(h.stmt, 1, SQL_C_SLONG,
                       &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(h.stmt, 2, SQL_C_CHAR,
                       value, sizeof(value), &arrayInd)))
        throw std::runtime_error("bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(h.stmt);
        if (fetch == SQL_NO_DATA) break;
        if (!ok(fetch)) throw std::runtime_error("fetch verify");
        std::cout << id << ' ' <<
            (arrayInd == SQL_NULL_DATA ? "NULL" : (char*)value) << '\n';
    }
}
```

```bash
c++ -std=c++11 -I"$MACHBASE_HOME/include" sparse_append.cpp \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_cpp
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_cpp
```

## Machbase ODBC extension {#machbase-odbc-extension}

<a id="odbc-full-open"></a>

### 通常 Open でスパース ARRAY を入力 {#append-a-sparse-array-with-standard-open-3}

Machbase ドライバーを直接リンクする C プログラムは、[C の通常 Open 例](#c-full-open)の
`sparse_append_full.c` をそのまま使用します。このソースも `SQLAppendOpen()` の後に
`SQLAppendDataV3()` でスパース配列の記述子を渡し、`OpenColumns` は呼び出しません。同じバージョンのヘッダーと ODBC 拡張ライブラリでビルドします。

```bash
cc -I"$MACHBASE_HOME/include" sparse_append_full.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli_dll -lm -ldl -lrt -pthread \
  -o sparse_append_full_odbc
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full_odbc
```

実行前に通常の実習テーブルを準備します。この例のハンドルは Machbase ドライバーが直接生成するもので、汎用 ODBC Driver Manager のハンドルと混用しません。

<a id="odbc-selected-open"></a>

### 選択列 Open で入力 {#append-with-selected-column-open-3}

Machbase ドライバーのライブラリを直接リンクし `machbase_sqlcli.h` を使う ODBC の C アプリでも、同じ拡張関数を使えます。次の例は Machbase ドライバーの API を直接呼び出して 4 行を入力します。事前に前の節の DDL でテーブルを作成してください。

```c
/* sparse_odbc.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

int main(void) {
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    SQLBIGINT success = 0, failure = 0;
    SQLCHAR connection[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connectionLength = snprintf((char *)connection, sizeof(connection),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connectionLength < 0 || connectionLength >= (int)sizeof(connection)) return 1;

    if (!ok(SQLAllocEnv(&env)) ||
        !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, connection, SQL_NTS,
                             NULL, 0, NULL, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &stmt)))
        return 1;

    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", NULL};
    SQL_APPEND_PARAM row[3] = {0};
    row[0].mLong = 1; row[1].mInteger = 10; row[2].mInteger = 40;
    if (!ok(SQLAppendOpenColumns(stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", fixed, 0))) return 2;
    if (!ok(SQLAppendDataV3(stmt, row, 3))) {
        SQLAppendClose(stmt, &success, &failure);
        return 2;
    }
    if (!ok(SQLAppendClose(stmt, &success, &failure)) ||
        success != 1 || failure != 0) return 2;

    SQLUSMALLINT positions[2] = {1, 3};
    SQLINTEGER values[2] = {200, 400};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse = {0};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;
    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", NULL};
    memset(row, 0, sizeof(row));
    row[0].mLong = 2;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendOpenColumns(stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", whole, 0))) return 3;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    sparse.entry_count = 0;
    row[0].mLong = 3;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(stmt, &success, &failure)) ||
        success != 3 || failure != 0) return 3;

    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    puts("ODBC sparse append OK");
    return 0;
}
```

```bash
cc sparse_odbc.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -lm -ldl -lrt -pthread -o sparse_odbc
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_odbc
```

{{< callout type="warning" >}}
汎用 ODBC Driver Manager が作成した文ハンドルと直接の SQLCLI 拡張ではハンドル ABI が異なるため、混用しないでください。選択列 Append には Machbase ドライバー拡張と直接のドライバーハンドルを使用する必要があります。汎用 ODBC API には Append Open の選択対象はありません。
{{< /callout >}}

## JDBC {#jdbc}

<a id="jdbc-full-open"></a>

### 通常 Open でスパース ARRAY を入力 {#append-a-sparse-array-with-standard-open-4}

`executeAppendOpen(table, errorCheckCount)` オーバーロードを使用します。返されたメタデータに合わせて
`ID` と `MachSparseArray` を渡し、通常の実習テーブルの自動時刻は直接入力しません。
`null` は全体 NULL、空の `MachSparseArray` は全要素が NULL の配列です。

`SparseAppendFull.java` として保存し、ARRAY 機能を含む JDBC JAR で実行します。

```java
import com.machbase.jdbc.MachConnection;
import com.machbase.jdbc.MachSparseArray;
import com.machbase.jdbc.MachStatement;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public class SparseAppendFull {
    public static void main(String[] args) throws Exception {
        try (MachConnection con = (MachConnection)DriverManager.getConnection(
                 "jdbc:machbase://" + System.getenv("MACH_HOST") + ":" +
                 System.getenv("MACH_PORT") + "/machbasedb",
                 System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             MachStatement st = (MachStatement)con.createStatement()) {
            Map<Integer, Object> entries = new HashMap<Integer, Object>();
            entries.put(0, 10);
            entries.put(3, 40);
            MachSparseArray sparse = con.createSparseArrayOf("INT32", 4, entries);

            try (ResultSet opened = st.executeAppendOpen("ARRAY_APPEND_FULL_EXAMPLE", 0)) {
                try {
                    ResultSetMetaData meta = opened.getMetaData();
                    for (int id = 1; id <= 4; id++) {
                        if (id == 2) sparse.clear().set(1, 200).set(3, 400);
                        if (id == 3) sparse.clear();
                        ArrayList<Object> row = new ArrayList<Object>();
                        row.add(Long.valueOf(id));
                        row.add(id == 4 ? null : sparse);
                        st.executeAppendData(meta, row);
                    }
                } finally {
                    st.executeAppendClose();
                }
            }

            try (ResultSet rs = st.executeQuery(
                     "SELECT ID,A,ARRAY_LENGTH(A) " +
                     "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID")) {
                int count = 0;
                while (rs.next()) {
                    System.out.println(rs.getLong(1) + " " + rs.getString(2));
                    count++;
                }
                if (count != 4) throw new IllegalStateException("Expected 4 rows");
            }
        }
    }
}
```

```bash
export MACHBASE_JDBC_JAR="$MACHBASE_HOME/lib/machbase.jar"
javac -cp "$MACHBASE_JDBC_JAR" SparseAppendFull.java
java -cp ".:$MACHBASE_JDBC_JAR" SparseAppendFull
```

`MACHBASE_JDBC_JAR` に実際の JDBC JAR のパスを設定します。上のクラスパス区切り文字は Linux 用です。エラーなく 4 行を取得できることを確認し、[共通の期待値](#verify-the-results)と比較してください。

<a id="jdbc-selected-open"></a>

### 選択列 Open で入力 {#append-with-selected-column-open-4}

既存の `executeAppendOpen(String, int)` は全列を入力する API として維持されます。次のオーバーロードで選択対象を指定します。

```java
ResultSet executeAppendOpen(String tableName,
                            String[] inputColumns,
                            int errorCheckCount)
```

```java
import com.machbase.jdbc.MachConnection;
import com.machbase.jdbc.MachSparseArray;
import com.machbase.jdbc.MachStatement;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public class SparseAppend {
    static void append(MachStatement st, String[] columns, Object[][] values)
        throws Exception {
        try (ResultSet metaResult = st.executeAppendOpen(
                 "ARRAY_APPEND_EXAMPLE", columns, 0)) {
            ResultSetMetaData meta = metaResult.getMetaData();
            try {
                for (Object[] value : values) {
                    ArrayList<Object> row = new ArrayList<Object>();
                    for (Object item : value) row.add(item);
                    st.executeAppendData(meta, row);
                }
            } finally {
                st.executeAppendClose();
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Class.forName("com.machbase.jdbc.MachDriver");
        MachConnection con = (MachConnection)DriverManager.getConnection(
            "jdbc:machbase://" + System.getenv("MACH_HOST") + ":" +
                 System.getenv("MACH_PORT") + "/machbasedb",
                 System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
        try {
            try (MachStatement st = (MachStatement)con.createStatement()) {
                append(st, new String[] {"ID", "A[0]", "A[3]"},
                       new Object[][] {{1L, 10, 40}});

                Map<Integer,Object> entries = new HashMap<Integer,Object>();
                entries.put(1, 200);
                entries.put(3, 400);
                MachSparseArray sparse = con.createSparseArrayOf(
                    "INT32", 4, entries);
                MachSparseArray empty = con.createSparseArrayOf(
                    "INT32", 4, new HashMap<Integer,Object>());
                append(st, new String[] {"ID", "A"}, new Object[][] {
                    {2L, sparse}, {3L, empty}, {4L, null}
                });

                try (ResultSet rs = st.executeQuery(
                    "SELECT ID,A,ARRAY_LENGTH(A) " +
                    "FROM ARRAY_APPEND_EXAMPLE ORDER BY ID")) {
                    while (rs.next())
                        System.out.println(
                            rs.getLong(1) + " " + rs.getString(2));
                }
            }
        } finally {
            con.close();
        }
    }
}
```

`SparseAppend.java` として保存し、実行します。先ほどの通常の例とは別のテーブルに入力します。

```bash
export MACHBASE_JDBC_JAR="$MACHBASE_HOME/lib/machbase.jar"
javac -cp "$MACHBASE_JDBC_JAR" SparseAppend.java
java -cp ".:$MACHBASE_JDBC_JAR" SparseAppend
```

`createSparseArrayOf()` に渡す map のキーは 0 始まりの要素位置です。`MachSparseArray.clear()` と
`set()` で同じオブジェクトを再利用できます。空の map は全要素が NULL の ARRAY、Java の `null` は配列全体の NULL です。

## Python DB-API {#python-db-api}

<a id="python-full-open"></a>

### 列リストなしでスパース ARRAY を入力 {#append-a-sparse-array-without-a-column-list}

DB-API の `append()` は内部で Open・入力・Close を処理します。`columns=` を省略し、各行に `ID` と
`SparseArray` を渡します。通常の実習テーブルを先に準備し、次のコードを `sparse_append_full.py` として保存して実行します。

```python
import os
from machbaseAPI import SparseArray, connect

conn = connect(host=os.environ["MACH_HOST"], port=int(os.environ["MACH_PORT"]),
               user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"])
try:
    first = SparseArray(4).set(0, 10).set(3, 40)
    second = SparseArray(4).set(1, 200).set(3, 400)
    empty = SparseArray(4)
    conn.append("ARRAY_APPEND_FULL_EXAMPLE", [
        [1, first], [2, second], [3, empty], [4, None],
    ])
    rows = conn.cursor(dictionary=False).execute(
        "SELECT ID,A,ARRAY_LENGTH(A) "
        "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID"
    ).fetchall()
    expected = [
        (1, [10, None, None, 40], 4),
        (2, [None, 200, None, 400], 4),
        (3, [None, None, None, None], 4),
        (4, None, None),
    ]
    assert rows == expected, rows
    print("Python full-row sparse append OK")
finally:
    conn.close()
```

```bash
python3 sparse_append_full.py
```

検索結果が期待値と一致すると `Python full-row sparse append OK` を出力します。

<a id="python-selected-open"></a>

### 選択列を指定して入力 {#append-with-selected-columns}

既存の `append(table, rows)` は維持され、`columns=` キーワードで選択対象を指定します。

```python
import os
from machbaseAPI import SparseArray, connect


def main():
    conn = connect(host=os.environ["MACH_HOST"], port=int(os.environ["MACH_PORT"]),
                   user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"],
                   database="MACHBASEDB")
    try:
        conn.append(
            "ARRAY_APPEND_EXAMPLE",
            [[1, 10, 40]],
            columns=["ID", "A[0]", "A[3]"],
        )

        sparse = SparseArray(4).set(1, 200).set(3, 400)
        empty = SparseArray(4)
        conn.append(
            "ARRAY_APPEND_EXAMPLE",
            [[2, sparse], [3, empty], [4, None]],
            columns=["ID", "A"],
        )

        rows = conn.cursor(dictionary=False).execute(
            "SELECT ID,A,ARRAY_LENGTH(A) "
            "FROM ARRAY_APPEND_EXAMPLE ORDER BY ID"
        ).fetchall()
        expected = [
            (1, [10, None, None, 40], 4),
            (2, [None, 200, None, 400], 4),
            (3, [None, None, None, None], 4),
            (4, None, None),
        ]
        assert rows == expected, rows
        print("Python sparse append OK")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
```

`SparseArray.clear()` は要素数を維持したまま全要素を NULL に戻します。

### Python の従来のラッパー {#python-legacy-wrapper}

<a id="python-legacy-full-open"></a>

#### 通常の appendOpen で入力 {#append-with-standard-appendopen}

`appendOpen(table)` で開いて `appendData()` を使用します。スパース配列の作成に
`appendOpenColumns()` の呼び出しは不要です。通常の実習テーブルを準備し、
`sparse_append_full_legacy.py` として保存して実行します。

```python
import os
from machbaseAPI import SparseArray, machbase

db = machbase()
if db.open(os.environ["MACH_HOST"], os.environ["MACH_USER"],
           os.environ["MACHBASE_PASSWORD"], int(os.environ["MACH_PORT"])) != 1:
    raise RuntimeError(db.result())
try:
    if db.appendOpen("ARRAY_APPEND_FULL_EXAMPLE") != 1:
        raise RuntimeError(db.result())
    try:
        sparse = SparseArray(4).set(0, 10).set(3, 40)
        for row_id in range(1, 5):
            if row_id == 2:
                sparse.clear().set(1, 200).set(3, 400)
            if row_id == 3:
                sparse.clear()
            row = [row_id, None if row_id == 4 else sparse]
            if db.appendData("ARRAY_APPEND_FULL_EXAMPLE", None, row) != 1:
                raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())
    if db.select(
        "SELECT ID,A,ARRAY_LENGTH(A) "
        "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID"
    ) != 1:
        raise RuntimeError(db.result())
    print(db.result())
finally:
    db.close()
```

```bash
python3 sparse_append_full_legacy.py
```

`db.result()` の検索結果を[共通の期待値](#verify-the-results)と比較します。

<a id="python-legacy-selected-open"></a>

#### 選択列 Open で入力 {#append-with-selected-column-open-5}

既存の `appendOpen(table, types=None)` は全列を入力する API として維持されます。選択対象には
`appendOpenColumns(table, columns, types=None)` を使用します。

```python
import os
from machbaseAPI import SparseArray, machbase

db = machbase()
if db.open(os.environ["MACH_HOST"], os.environ["MACH_USER"],
           os.environ["MACHBASE_PASSWORD"], int(os.environ["MACH_PORT"])) != 1:
    raise RuntimeError(db.result())
try:
    if db.appendOpenColumns(
        "ARRAY_APPEND_EXAMPLE", ["ID", "A[0]", "A[3]"]
    ) != 1:
        raise RuntimeError(db.result())
    try:
        if db.appendData(
            "ARRAY_APPEND_EXAMPLE", None, [1, 10, 40]
        ) != 1:
            raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())

    sparse = SparseArray(4).set(1, 200).set(3, 400)
    empty = SparseArray(4)
    if db.appendOpenColumns(
        "ARRAY_APPEND_EXAMPLE", ["ID", "A"]
    ) != 1:
        raise RuntimeError(db.result())
    try:
        for row in ([2, sparse], [3, empty], [4, None]):
            if db.appendData("ARRAY_APPEND_EXAMPLE", None, row) != 1:
                raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())
finally:
    db.close()
```

`appendData()` の値の数と順序は、開いた対象リストに従います。新規コードでは、より簡潔な DB-API の `append(..., columns=...)` を推奨します。

## Node.js {#nodejs}

<a id="node-full-columns"></a>

### 全列の定義でスパース ARRAY を入力 {#append-a-sparse-array-with-all-column-definitions}

Node.js も `appendOpen()` でスパース配列を入力します。ただし現在の `@machbase/ts-client` では
`appendOpen(table, columns, options?)` の `columns` は必須です。別の `OpenColumns` メソッドはなく、全体入力と選択入力を同じメソッドで表します。

次の例では通常の実習テーブルの 2 つの入力列 `ID` と `A` を順番に定義します。`A[0]` などの要素を Open で指定せず、各行の `SparseArray` で位置を決めます。`sparse_append_full.js` として保存し、ARRAY 機能を含むパッケージがあるプロジェクトで実行します。

```javascript
'use strict';
const { createConnection, SparseArray } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER, password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const stream = await conn.appendOpen('ARRAY_APPEND_FULL_EXAMPLE', [
      { name: 'ID', type: 'int64' },
      { name: 'A', type: 'int32-array' },
    ]);
    try {
      await stream.append([
        [1n, new SparseArray(4).set(0, 10).set(3, 40)],
        [2n, new SparseArray(4).set(1, 200).set(3, 400)],
        [3n, new SparseArray(4)],
        [4n, null],
      ]);
    } finally {
      await stream.close();
    }
    const [rows] = await conn.query(
      'SELECT ID,A,ARRAY_LENGTH(A) LEN ' +
      'FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID',
    );
    if (rows.length !== 4) throw new Error('Expected 4 rows');
    console.log(rows);
  } finally {
    await conn.end();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
```

```bash
node sparse_append_full.js
```

4 行取得できることを確認し、[共通の期待値](#verify-the-results)と比較します。列定義なしで `appendOpen(table)` を呼んだり、`[]` を渡して自動推論させたりすることはできません。

<a id="append-with-selected-column-and-element-definitions-ref"></a>

### 選択列・要素を定義して入力 {#append-with-selected-column-and-element-definitions}

`AppendColumnDefinition.name` に、列全体または要素位置を指定した対象を設定します。

```javascript
'use strict';
const { createConnection, SparseArray } = require('@machbase/ts-client');

async function appendRows(connection, columns, rows) {
  const appender = await connection.appendOpen('ARRAY_APPEND_EXAMPLE', columns);
  try {
    await appender.append(rows);
  } finally {
    await appender.close();
  }
}

(async () => {
  const connection = createConnection({
    host: process.env.MACH_HOST, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER, password: process.env.MACHBASE_PASSWORD,
  });
  await connection.connect();
  try {
    await appendRows(connection, [
      { name: 'ID', type: 'int64' },
      { name: 'A[0]', type: 'int32' },
      { name: 'A[3]', type: 'int32' },
    ], [[1n, 10, 40]]);

    const sparse = new SparseArray(4).set(1, 200).set(3, 400);
    const empty = new SparseArray(4);
    await appendRows(connection, [
      { name: 'ID', type: 'int64' },
      { name: 'A', type: 'int32-array' },
    ], [[2n, sparse], [3n, empty], [4n, null]]);

    const [rows] = await connection.query(
      'SELECT ID,A,ARRAY_LENGTH(A) LEN ' +
      'FROM ARRAY_APPEND_EXAMPLE ORDER BY ID',
    );
    console.log(rows);
  } finally {
    await connection.end();
  }
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
```

`MACHBASE_NATIVE_APPEND=0` でプリペアドステートメントによる代替処理を選択した場合も、`SparseArray` を ARRAY 互換値として処理します。

## .NET の full/legacy プロバイダー {#net-fulllegacy-provider}

<a id="dotnet-full-open"></a>

### 通常の AppendOpen でスパース ARRAY を入力 {#append-a-sparse-array-with-standard-appendopen}

`AppendOpen(table)` で開き、`AppendData()` に `MachSparseArray` を渡します。通常の実習テーブルを先に準備します。次のコードは、ARRAY 機能を含む full/legacy プロバイダーを参照する
C# プロジェクトの `Program.cs` として使用します。

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

public class SparseAppendFull
{
    public static void Main()
    {
        using var conn = new MachConnection(
            "SERVER=" + Environment.GetEnvironmentVariable("MACH_HOST") +
            ";PORT_NO=" + Environment.GetEnvironmentVariable("MACH_PORT") +
            ";UID=" + Environment.GetEnvironmentVariable("MACH_USER") +
            ";PWD=" + Environment.GetEnvironmentVariable("MACHBASE_PASSWORD"));
        conn.Open();
        using var command = new MachCommand(conn);
        var writer = command.AppendOpen("ARRAY_APPEND_FULL_EXAMPLE");
        try
        {
            var first = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
                .Set(0, 10).Set(3, 40);
            var second = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
                .Set(1, 200).Set(3, 400);
            var empty = new MachSparseArray(MachDBType.INT32_ARRAY, 4);
            var rows = new List<List<object>> {
                new List<object> { 1L, first },
                new List<object> { 2L, second },
                new List<object> { 3L, empty },
                new List<object> { 4L, DBNull.Value },
            };
            foreach (var row in rows) command.AppendData(writer, row);
        }
        finally
        {
            if (command.IsAppendOpened) command.AppendClose(writer);
        }
        if (writer.FailureCount != 0)
            throw new InvalidOperationException("APPEND row failure");

        using var verify = new MachCommand(
            "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID",
            conn);
        using var reader = verify.ExecuteReader();
        int count = 0;
        while (reader.Read())
        {
            Console.WriteLine(reader.IsDBNull(1)
                ? $"{reader.GetInt64(0)} NULL"
                : $"{reader.GetInt64(0)} " +
                  string.Join(",", (object[])reader.GetValue(1)));
            count++;
        }
        if (count != 4) throw new InvalidOperationException("Expected 4 rows");
    }
}
```

次のプロジェクトファイルを `Program.cs` と同じディレクトリに `SparseAppendFull.csproj` として保存します。この例は .NET 8 用プロバイダーを使用します。

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="Program.cs" />
    <Reference Include="MachbaseProvider">
      <HintPath>$(MachbaseProviderDll)</HintPath>
    </Reference>
  </ItemGroup>
</Project>
```

以下のパスを、ARRAY 機能を含む .NET 8 プロバイダー DLL の実際のパスに置き換えます。

```bash
dotnet build SparseAppendFull.csproj -p:MachbaseProviderDll=/absolute/path/to/provider.dll
dotnet bin/Debug/net8.0/SparseAppendFull.dll
```

Close 時の失敗件数が 0 で結果が 4 行であることを確認してから、[共通の期待値](#verify-the-results)と比較します。

<a id="dotnet-selected-open"></a>

### 選択列 Open で入力 {#append-with-selected-column-open-6}

full API と既存互換の MachConnector40 は、選択対象を受け取るオーバーロードを提供します。既存の `AppendOpen(string)` と error-check オーバーロードは維持されます。

```csharp
MachAppendWriter AppendOpen(string tableName,
                            IList<string> inputColumns);
MachAppendWriter AppendOpen(string tableName,
                            IList<string> inputColumns,
                            int errorCheckCount,
                            MachAppendOption option);
```

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

static void Append(MachConnection connection,
                   IList<string> columns,
                   IList<List<object>> rows)
{
    using var command = new MachCommand(connection);
    var writer = command.AppendOpen("ARRAY_APPEND_EXAMPLE", columns);
    try
    {
        foreach (var row in rows)
            command.AppendData(writer, row);
    }
    finally
    {
        if (command.IsAppendOpened)
            command.AppendClose(writer);
    }
    if (writer.FailureCount != 0)
        throw new InvalidOperationException("APPEND row failure");
}

using var connection = new MachConnection(
    "SERVER=" + Environment.GetEnvironmentVariable("MACH_HOST") +
            ";PORT_NO=" + Environment.GetEnvironmentVariable("MACH_PORT") +
            ";UID=" + Environment.GetEnvironmentVariable("MACH_USER") +
            ";PWD=" + Environment.GetEnvironmentVariable("MACHBASE_PASSWORD"));
connection.Open();

Append(connection,
    new List<string> { "ID", "A[0]", "A[3]" },
    new List<List<object>> {
        new List<object> { 1L, 10, 40 }
    });

var sparse = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
    .Set(1, 200).Set(3, 400);
var empty = new MachSparseArray(MachDBType.INT32_ARRAY, 4);
Append(connection,
    new List<string> { "ID", "A" },
    new List<List<object>> {
        new List<object> { 2L, sparse },
        new List<object> { 3L, empty },
        new List<object> { 4L, DBNull.Value },
    });

using var verify = new MachCommand(
    "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_EXAMPLE ORDER BY ID",
    connection);
using var reader = verify.ExecuteReader();
while (reader.Read())
    Console.WriteLine(reader.IsDBNull(1)
        ? $"{reader.GetInt64(0)} NULL"
        : $"{reader.GetInt64(0)} " +
          string.Join(",", (object[])reader.GetValue(1)));
```

`MachSparseArray.Clear()` はオブジェクトを、全要素が NULL で再利用可能な状態に戻します。配列全体の NULL は `DBNull.Value` です。Append Open 成功後にメタデータ処理が失敗した場合は、プロバイダーが開いたハンドルを解放し、接続は再利用できます。

## Go neo-client {#go-neo-client}

<a id="go-full-open"></a>

### 列引数なしの Connect で入力 {#append-with-connect-without-column-arguments}

`Appender.Connect(ctx, dsn, table)` の列引数を省略し、`Append(id, sparse)` で入力します。この例の LOG 入力では `_arrival_time` は直接渡しません。`*api.Array` の nil は全体 NULL であり、空のスパース配列オブジェクトとは区別します。

以下のコードには、要素位置が 0 始まりの ARRAY 機能を含む `neo-client/v2` ソースが必要です。そのソースを `go.work` または `replace` で接続した Go モジュールに `sparse_append_full.go` として保存します。接続するソースは以下の選択例と同じバージョン条件に従います。

```go
package main

import (
    "context"
    "database/sql"
    "errors"
    "fmt"
    "net"
    "net/url"
    "os"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

func appendFull(ctx context.Context, dsn string) error {
    first, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    if err = first.Set(0, int32(10)); err != nil { return err }
    if err = first.Set(3, int32(40)); err != nil { return err }
    second, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    if err = second.Set(1, int32(200)); err != nil { return err }
    if err = second.Set(3, int32(400)); err != nil { return err }
    empty, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    var wholeNull *api.Array

    appender := &client.Appender{}
    if err = appender.Connect(ctx, dsn, "ARRAY_APPEND_FULL_EXAMPLE"); err != nil {
        return err
    }
    for _, row := range [][]any{
        {int64(1), first}, {int64(2), second},
        {int64(3), empty}, {int64(4), wholeNull},
    } {
        if err = appender.Append(row...); err != nil {
            _, _, closeErr := appender.Close()
            return errors.Join(err, closeErr)
        }
    }
    success, failure, err := appender.Close()
    if err != nil { return err }
    if success != 4 || failure != 0 {
        return fmt.Errorf("success=%d failure=%d", success, failure)
    }
    return nil
}

func main() {
    ctx := context.Background()
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    dsn := endpoint.String()
    if err := appendFull(ctx, dsn); err != nil { panic(err) }
    db, err := sql.Open(client.DefaultDriverName, dsn)
    if err != nil { panic(err) }
    defer db.Close()
    rows, err := db.QueryContext(ctx,
        "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID")
    if err != nil { panic(err) }
    defer rows.Close()
    count := 0
    for rows.Next() {
        var id int64
        var value sql.NullString
        var length sql.NullInt64
        if err = rows.Scan(&id, &value, &length); err != nil { panic(err) }
        if value.Valid { fmt.Println(id, value.String, length.Int64) } else {
            fmt.Println(id, "NULL")
        }
        count++
    }
    if err = rows.Err(); err != nil { panic(err) }
    if count != 4 { panic("Expected 4 rows") }
}
```

```bash
go run sparse_append_full.go
```

Close の成功 4 件・失敗 0 件と検索結果を確認します。

<a id="go-selected-open"></a>

### 選択列 Connect で入力 {#append-with-selected-column-connect}

`neo-client/v2` から Machbase DBMS に直接接続します。0 から始まる数値 ARRAY と列を指定する Append にモジュールが対応しているかを確認してください。対応モジュールを用意し、以下のコードを `sparse_append.go` として保存します。

```go
package main

import (
    "context"
    "database/sql"
    "errors"
    "fmt"
    "net"
    "net/url"
    "os"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

func appendRows(ctx context.Context, dsn, table string,
    columns []string, rows [][]any) error {
    appender := &client.Appender{}
    if err := appender.Connect(ctx, dsn, table, columns...); err != nil {
        return err
    }
    for _, row := range rows {
        if err := appender.Append(row...); err != nil {
            _, _, closeErr := appender.Close()
            return errors.Join(err, closeErr)
        }
    }
    success, failure, err := appender.Close()
    if err != nil { return err }
    if failure != 0 {
        return fmt.Errorf("append success=%d failure=%d", success, failure)
    }
    return nil
}

func main() {
    ctx := context.Background()
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    dsn := endpoint.String()
    db, err := sql.Open(client.DefaultDriverName, dsn)
    if err != nil { panic(err) }
    defer db.Close()
    if err := db.PingContext(ctx); err != nil { panic(err) }

    if err := appendRows(ctx, dsn, "ARRAY_APPEND_EXAMPLE",
        []string{"ID", "A[0]", "A[3]"},
        [][]any{{int64(1), int32(10), int32(40)}}); err != nil {
        panic(err)
    }

    sparse, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { panic(err) }
    if err := sparse.Set(1, int32(200)); err != nil { panic(err) }
    if err := sparse.Set(3, int32(400)); err != nil { panic(err) }
    empty, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { panic(err) }
    var wholeNull *api.Array
    if err := appendRows(ctx, dsn, "ARRAY_APPEND_EXAMPLE",
        []string{"ID", "A"}, [][]any{
            {int64(2), sparse}, {int64(3), empty}, {int64(4), wholeNull},
        }); err != nil {
        panic(err)
    }

    rows, err := db.QueryContext(ctx,
        "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_EXAMPLE ORDER BY ID")
    if err != nil { panic(err) }
    defer rows.Close()
    for rows.Next() {
        var id int64
        var value sql.NullString
        var length sql.NullInt64
        if err := rows.Scan(&id, &value, &length); err != nil { panic(err) }
        if !value.Valid { fmt.Println(id, "NULL"); continue }
        fmt.Println(id, value.String, length.Int64)
    }
    if err := rows.Err(); err != nil { panic(err) }
}
```

`Appender.Connect(ctx, dsn, table, columns...)` の可変長引数が入力対象です。選択入力だけを試すには通常の例とは別に次のコマンドを実行してください。

```bash
go run sparse_append.go
```

`WithInputColumns(columns...)` を使うときは `Connect()` より前に適用します。同じ `Appender` で `Append`、`Flush`、`Close` を同時に呼び出さないでください。

## 結果の確認 {#verify-the-results}

通常の例を実行したら、次のクエリで要素を直接読み取ります。`A[0]` から `A[3]` まですべて NULL なら `ARRAY_LENGTH(A)` も確認してください。ID 3 は長さ 4 の配列で、ID 4 は配列自体が NULL です。

```sql
SELECT ID, A, ARRAY_LENGTH(A), A[0], A[1], A[2], A[3]
  FROM ARRAY_APPEND_FULL_EXAMPLE
 ORDER BY ID;
```

選択の例の実行後は次のクエリを使用します。両テーブルの期待値は同じです。

```sql
SELECT ID, A, ARRAY_LENGTH(A), A[0], A[1], A[2], A[3]
  FROM ARRAY_APPEND_EXAMPLE
 ORDER BY ID;
```

| ID | A | `ARRAY_LENGTH(A)` |
|---:|---|---:|
| 1 | `[10,null,null,40]` | 4 |
| 2 | `[null,200,null,400]` | 4 |
| 3 | `[null,null,null,null]` | 4 |
| 4 | `NULL` | `NULL` |

各 SDK の例を同じテーブルに連続して実行すると ID が重複します。実際の検証では例ごとにテーブルを空にするか、異なる ID 範囲を使用します。

<a id="sparse-append-cleanup"></a>

## 実習の後片付け {#clean-up-the-examples}

結果を確認してから、今回作った実習用テーブルだけを削除します。両方の例を実行した場合は次の 2 文を使い、一方だけを実行した場合は該当するテーブルだけを削除します。

```sql
DROP TABLE ARRAY_APPEND_FULL_EXAMPLE;
DROP TABLE ARRAY_APPEND_EXAMPLE;
```

各文はテーブルとデータをまとめて削除します。同名の既存業務テーブルには適用しないでください。再実行時は準備 SQL から進めます。

## バージョンと制限事項 {#versions-and-limitations}

- `ARRAY` と選択列 Append は Machbase DBMS 8.7.0 で導入されました。
- ARRAY の公開要素位置は 0 から始まります。以前の開発バージョンで位置を 1 から指定していたスパース ARRAY と選択対象の呼び出しは、位置を 1 ずつ減らす必要があります。JDBC のパラメーター番号など、別途 1 始まりの標準 API まで変更しないでください。
- 9.0 の可変長配列と大きな配列には、Native 4.0.5 以降に対応したサーバーと SDK を使います。
- 既存の全列を入力する Append Open 関数・メソッドのシグネチャーと意味は維持されます。
- C API の列名リストは NULL 終端配列であり、件数は別途受け取りません。
- 不正な要素数、重複・範囲外の位置、重複対象、全体・要素対象の衝突、値の数の不一致はエラーです。
- 使用中の Go モジュールが対象の ARRAY API に対応することを確認します。
- SDK は失敗行を成功件数に含めてはいけません。

## 9.0 の大きな ARRAY の選択位置 APPEND {#append-to-selected-positions-in-large-arrays-in-9-0}

{{< dbms_since "v9.0.0" >}}

Native 4.0.5 以上の接続では、宣言上限内の `PAYLOAD[65535]` まで指定できます。位置 0～1,023 は従来形式、1,024 からは 32 ビット位置形式です。上の小さい ARRAY の例にも、同じ 0 始まりの規則を適用します。
