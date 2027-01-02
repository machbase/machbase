---
type: dbms
title: Python DB-API と machbase 互換 API
weight: 60
toc: true
description: Python でエディションを確認し、測定値を繰り返し読み書きしてから、トランザクションと Append セッションを安全に終了します。
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/python/
  - /dbms/reference/sdk-api/python/
  - /dbms-9.0/development-tools-integration/python/
  - /dbms-9.0/reference/sdk-api/python/
---

{{< dbms_since >}}

**Python DB-API** は複数のドライバーで共通の接続や SQL 実行の規約です。接続オブジェクトがセッションを維持し、カーソルが文を実行して結果を読みます。既存の `machbase` クラスを使う場合は互換 API の対応メソッドを確認します。

分析アプリは `connect()` とカーソルから始めます。Python が初めてなら、[タグごとに測定値を集計する実習](/ja/dbms/getting-started/first-python/)を順に進めてください。センサーの実習で `MB_HOST`、`MB_PORT`、`MB_USER` を設定した場合は、次の例の[共通環境変数](/ja/dbms/connect/#common-connection-information)に同じ接続情報を指定します。この例ではパスワードも環境変数から読み取ります。

| 目的 | 必要な機能 |
|---|---|
| インストール済みパッケージの確認 | [インストールとバージョン確認](#installation) |
| 入力値だけを変えて同じ計算を実行 | [プリペアドステートメントの再利用](#bind90) |
| 2 つの変更をまとめて処理 | [明示的トランザクション](#transaction) |
| 収集プログラムから複数行を送信 | [Append の型と欠損値](#append) |
| クエリのタイムアウト | [キャンセルと元の呼び出しの結果を確認](#cancel-a-long-query) |

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルで[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。DB-API を提供する[Python パッケージをインストール](#installation)し、以下のコードを保存してください。`dictionary=False` を指定して先頭の列を `row[0]` で読み取ります。

**check_server.py**

```python
from contextlib import closing
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn:
    with closing(conn.cursor(dictionary=False)) as cur:
        cur.execute("SELECT EDITION FROM V$VERSION")
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("V$VERSIONから行を取得できませんでした。")
        print(row[0])
```

```bash
python3 check_server.py
```

Standard サーバーでは `STANDARD` が 1 行表示されます。`ModuleNotFoundError` が出たら、スクリプトの実行に使う Python とパッケージをインストールした Python が同じ環境か確認してください。`fetchone()` が `None` を返した場合と接続自体が失敗した場合を区別します。

## 概要 {#overview}

`python3 -m pip install machbaseapi` でインストールし、コードでは大文字と小文字を区別して `from machbaseAPI import connect` で読み込みます。純粋な Python パッケージなので、ネイティブライブラリ（`.so`、`.dll`、`.dylib`）の追加インストールは不要です。既存アプリは `machbase` クラスの接続、検索、入力 API を引き続き使用できます。

- 2.5 では `begin()`、`commit()`、`rollback()` で明示的トランザクションを制御できます。
- 2.4 から `cursor(prepared=True)` でサーバーの文を複数の呼び出しで再利用
- `append*` には `on_ack` コールバックを追加でき、ACK を観測可能
- `append()`、`appendByTime()`、`appendData()`、`appendDataByTime()` は型リストを省略できます。サーバーのメタデータから型を自動的に推論します。
- 2.3 以降では、Append 行の末尾の列を省略すると、Append の NULL ビットにより `NULL` として保存されます。
- TAG テーブルでは `value` 列までの入力が必須です。それ以降の追加列やメタデータ列は、省略して `NULL` として保存できます。
- 接続プールオプション（`pool_name`、`pool_size`、`pool_reset_session`）は未対応

## マルチデータベース {#multiple-databases}

使用するデータベースは `connect(database=...)` で指定します。現在のデータベースを読み書きする専用プロパティがないため、`SELECT CURRENT_DATABASE()` で確認し、`USE` で変更します。以下の例は `FACTORY_A` と `FACTORY_B` の両方が存在し、どちらにもアクセス可能なアカウント（`APP_A` など）がある場合だけ実行してください。

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
    database="FACTORY_A",
)) as conn, closing(conn.cursor(dictionary=False)) as cur:
    cur.execute("SELECT CURRENT_DATABASE()")
    print(cur.fetchone()[0])
    cur.execute("USE FACTORY_B")
    cur.execute("SELECT CURRENT_DATABASE()")
    print(cur.fetchone()[0])
```

出力は `FACTORY_A`、`FACTORY_B` の順です。データベースを切り替える前に、以前の結果をすべて読み取り、切り替え前のデータベースで準備したステートメントを閉じてください。

互換 API の `machbase.open()` にはデータベース引数がありません。複数のデータベースを扱うアプリでは `connect()` を使ってください。接続プールとステートメントのバインドの規則は[複数データベースの運用ガイド](/ja/dbms/operations/admin/multi-database/#94-python)を参照してください。

## インストール {#installation}

### 要件 {#requirements}

- `pip` を使用できる Python 3.6 以降
- 接続可能な Machbase サーバーとアカウント情報（デフォルトアカウント `SYS/MANAGER`、ポート `5656`）

### PyPI からインストール {#install-from-pypi}

```bash
python3 -m pip install machbaseapi
```

`pip3` が同じ Python を使っている場合は、`pip3 install machbaseapi` も利用できます。

### インストールパッケージからオフラインでインストール {#offline-installation-from-the-distribution-package}

インターネットに接続できない環境では、Machbase の配布物に含まれる wheel を使用します。アプリの実行マシンに wheel をコピーした場合は、次の `pkg` をコピー先のディレクトリに変更してください。

```bash
pkg="$MACHBASE_HOME/3rd-party/python3-module"
ls "$pkg"
python3 -m pip install --no-index "$pkg/machbaseapi-2.5-py3-none-any.whl"
```

以前の 2.4 パッケージが入っている場合、ファイル名は `machbaseapi-2.4-py3-none-any.whl` です。同じディレクトリの `machbaseapi-2.4.tar.gz` はソース配布版です。ソースからのインストールにはビルドツールが必要な場合があります。

### モジュールの確認 {#verify-the-module}

```bash
python3 -m pip show machbaseapi
python3 - <<'PY'
import machbaseAPI
from machbaseAPI import machbase, connect
print(machbaseAPI.__file__)
print(bool(machbase), callable(connect))
PY
```

バージョンと実際のモジュールパスを確認します。最後の行が `True True` なら両方の API を読み込めています。[最初の接続例](#first-query)に戻って同じ Python で接続してください。

## クイックスタート {#quick-start}

最初の検索を終えたら、実習用アカウントで LOG テーブルを作成して 1 行を入力してみます。`py_sample` がすでにある場合、この例は `CREATE` の段階で止まります。自分でテーブルを作成した場合だけ検索後に削除します。

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor(dictionary=False)) as cur:
    cur.execute(
        "CREATE LOG TABLE py_sample "
        "(ts DATETIME, device VARCHAR(40), value DOUBLE)"
    )
    try:
        cur.execute(
            "INSERT INTO py_sample VALUES ("
            "TO_DATE('2026-01-01','YYYY-MM-DD'), 'sensor-1', 20.5)"
        )
        cur.execute("SELECT device, value FROM py_sample")
        print(cur.fetchall())
    finally:
        cur.execute("DROP TABLE py_sample")
```

結果は `[('sensor-1', 20.5)]` です。`dictionary=False` なので各行はタプルです。複数行を受け取るときは `fetchmany(size)` で分割して読むか、総行数を確認してから `fetchall()` を使います。

## 明示的トランザクション {#transaction}

2 つの変更をまとめて確定するには、2.5 の `begin()` で開始して同じ接続で実行します。`connect(autocommit=False)` には対応していません。接続オプションは既定のままにしてください。

```python
def apply_changes(conn, sql_and_params):
    conn.begin()
    try:
        with closing(conn.cursor()) as cur:
            for sql, params in sql_and_params:
                cur.execute(sql, params)
    except Exception:
        conn.rollback()
        raise
    else:
        conn.commit()
```

`closing` は先の実習の `from contextlib import closing` で読み込んだ関数です。`sql_and_params` には TRANSACTION テーブルを変更する SQL とバインド値の組を順番に入れます。SQL の実行に失敗し、さらに `rollback()` も失敗した場合は接続を破棄してください。コミット中に切断されると結果が不明なため、再実行の前に実際の保存行を確認します。

2.4 では `commit()` と `rollback()` は使用できません。サーバーが明示的トランザクションに対応している場合は、同じ接続のカーソルで `BEGIN`、`COMMIT`、`ROLLBACK` を直接実行してください。DDL と LOG・TAG 入力の適用範囲は[トランザクションの動作](/ja/dbms/tables/transaction/transaction/)で確認します。

## 結果の処理 {#handle-results}

DB-API カーソルは `execute()`、`fetchone()`、`fetchall()` を提供します。作業後にカーソルと接続を閉じ、サンプルオブジェクトが本番データベースに残らないよう削除します。

### INSERT 結果の ROWID {#rowid-from-an-insert}

Standard Edition で DB-API カーソルを使って単一の `INSERT ... VALUES` を実行した後、
`cursor.lastrowid` で入力行の ROWID を確認できます。

```python
cursor.execute(
    "INSERT INTO orders(item) VALUES(%s)",
    ("pump",),
)
row_id = cursor.lastrowid
```

値は任意精度の Python `int` で、符号なし 64 ビット ROWID を正の値として保持します。
ROWID のない実行では `None` です。`executemany()`、Append、`INSERT ... SELECT`、UPSERT は
ROWID を返しません。実行失敗後も前の値を再利用しないでください。詳細な条件は
[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

### DB-API 結果の NULL 許容性メタデータ {#nullable-metadata-in-db-api-results}

DB-API カーソルでは `cursor.description[i][6]` の `null_ok` 値で、SELECT 結果列の NULL 許容性を確認します。

```python
cursor.execute(sql)

for column in cursor.description:
    name = column[0]
    null_ok = column[6]
    print(name, null_ok)
```

| `null_ok` | 意味 |
|-----------|------|
| `False` | NULL にならない |
| `True` | NULL になり得る |
| `None` | 判定不能 |

`None` は `NOT NULL` を意味しないため、NULL が発生し得るものとして処理します。
SQL 結果の判定規則は
[NULL 許容性メタデータのサポート範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)を参照してください。

Machbase SQL では `''` は SQL の `NULL` のため、`null_ok` は `True` です。ただし Python コネクターは、互換性のため文字列型の SQL `NULL` を Python の空文字列 `""` として返す場合があります。
`null_ok` は列の NULL 許容性を示すもので、個々の行が NULL かは示しません。行ごとの区別が必要な場合は、
SQL の `IS NULL` 条件またはそれを使用した CASE 結果も検索してください。

### SELECT 結果の PRIMARY KEY メタデータ {#primary-key-metadata-in-select-results}

Machbase 8.7.0 サーバーと対応 SDK を使用すると、`cursor.column_metadata` の `is_primary_key` で
SELECT 結果の直接の列が PRIMARY KEY か確認できます。

```python
cursor.execute("SELECT ID, VALUE, ID + 1 AS ID_EXPR FROM T_PK")
for column in cursor.column_metadata:
    print(column.name, column.is_primary_key)
```

`cursor.description` の DB-API 標準の 7 番目の値（`null_ok`）は従来どおり NULL 許容性だけを表します。式、集約式、外部結合で NULL を補われる側の列は主キーではないので、`is_primary_key` は `False` になります。古いサーバーや SDK を使う場合は主キーフラグが提供されないことがあります。

### Named Bind Parameter {#named-bind-parameter}

`SENSOR_DATA` には `ID`、`NAME`、`VALUE`、`PARENT_ID` があり、`PARENT_ID` は省略可能とします。既存のキーを重複して入力しないように実習用テーブルを選んでください。

Python DB-API モジュールの `paramstyle` は `"named"` です。`cursor.execute()` または `cursor.executemany()` にマッピングを渡すと、サーバー側で `:name` を含む SQL を準備し、値をバインドして実行します。

```python
import os
from decimal import Decimal
from machbaseAPI import connect

conn = connect(host=os.getenv("MACH_HOST", "127.0.0.1"),
               port=int(os.getenv("MACH_PORT", "5656")),
               user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"])
cur = conn.cursor(dictionary=False)

cur.execute(
    """INSERT INTO SENSOR_DATA (ID, NAME, VALUE)
       VALUES (:id, :name, :value)""",
    {
        "id": 600,
        "name": "python-client",
        "value": Decimal("52.125000"),
    },
)

cur.execute(
    """SELECT ID, NAME FROM SENSOR_DATA
       WHERE ID = :id OR PARENT_ID = :id""",
    {"id": 600},
)
print(cur.fetchall())
```

`executemany()` では各行をマッピングとして渡します。

```python
cur.executemany(
    "INSERT INTO SENSOR_DATA (ID, NAME, VALUE) "
    "VALUES (:id, :name, :value)",
    [
        {"id": 601, "name": "batch-a", "value": Decimal("1.5")},
        {"id": 602, "name": "batch-b", "value": None},
    ],
)
```

2 つのコード例は同じカーソルを使用します。最後の呼び出しの後、`cur.close()`、`conn.close()` の順に実行してください。

サーバーのプリペアドステートメントの寿命は、カーソルの種類と呼び出し方式によって異なります。

| Cursor | 呼び出し | サーバーの文の再利用範囲 |
|--------|------|----------------------------|
| 通常カーソル | `execute(sql, params)` | その呼び出しのみ |
| 通常カーソル | `executemany(sql, rows)` | その呼び出し内 |
| プリペアドカーソル | `execute()` / `executemany()` | 同じ元 SQL を使用する後続の呼び出し |

通常のカーソルで `:name` とマッピングを使う場合も、サーバー側で文を準備して値をバインドしますが、呼び出しが終わると文を閉じます。複数の呼び出しで同じ文を再利用する場合は `cursor(prepared=True)` を使います。

マッピングのキーは先頭のコロンを除いて指定し、大文字と小文字を区別します。同じ名前が複数回現れた場合は、すべての位置に同じ値を適用します。名前の不足、余分なキー、名前指定と位置指定の混在では `ProgrammingError` が発生します。古いサーバーで名前付き API を使うと SQLSTATE `0A000` の `NotSupportedError` が発生します。

互換性のため `%s` と `%(name)s` も利用できます。この 2 形式では、通常のカーソルは従来どおりクライアントで SQL リテラルを組み立てます。準備済みカーソルでは `%s` を `?` に、`%(name)s` を `:name` に変換してサーバー側で準備・バインドを行います。

共通の名前構文は
[名前付きバインドパラメーターの構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## Prepared Cursor (2.4) {#prepared-cursor-24}

`connection.cursor(prepared=True)` はサーバー側のプリペアドステートメントを 1 つ保持し、同じ SQL を繰り返し実行するときに再利用します。INSERT の繰り返し、値だけを変える検索、同じ SQL のバッチ実行に使います。

```python
import os
from machbaseAPI import connect

conn = connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)
cur = conn.cursor(dictionary=False, raw=False, prepared=True)

sql = "INSERT INTO SENSOR_DATA (ID, NAME, VALUE) VALUES (%s, %s, %s)"
cur.execute(sql, (700, "sensor-a", 21.5))
cur.execute(sql, (701, "sensor-b", 22.1))
cur.executemany(
    sql,
    [
        (702, "sensor-c", 23.0),
        (703, "sensor-d", None),
    ],
)

cur.close()
conn.close()
```

`cursor()` の関連引数は次のとおりです。

- `dictionary=True` は列名をキーとする辞書で結果を返します。
- `dictionary=False` は結果をタプルで返します。
- `raw=True` は既存の raw 結果の形式を維持します。
- `prepared=True` は公開型の `MachbasePreparedCursor` を返します。
- デフォルトの `prepared=False` は通常のカーソルを返します。

### パラメーターマーカー {#parameter-marker}

プリペアドカーソルは Python DB-API 形式と Machbase ネイティブ形式の両方をサポートします。

| 公開プレースホルダー | サーバーのプレースホルダー | パラメーター形式 |
|---------------|-------------|----------------|
| `%s` | `?` | tuple、list などのシーケンス |
| `?` | `?` | tuple、list などのシーケンス |
| `%(name)s` | `:name` | dictionary などのマッピング |
| `:name` | `:name` | dictionary などのマッピング |

文字列リテラル、引用符で囲んだ識別子、`--` コメント、`/* ... */` コメント内のプレースホルダーに見える部分は変換しません。1 つの SQL に位置指定と名前指定を混在させることはできません。名前は英字、`_`、`$` のいずれかで始め、2 文字目以降には数字も使えます。名前付きプレースホルダーは Machbase 8.7.0 サーバーと対応 SDK で利用できます。

```python
sql = (
    "SELECT ID, NAME FROM SENSOR_DATA "
    "WHERE ID = %(target)s OR PARENT_ID = %(target)s"
)
cur.execute(sql, {"target": 700})
rows = cur.fetchall()
```

### 文の再利用 {#statement-reuse}

プリペアドカーソルは、元の SQL 文字列が前の呼び出しと完全に同じ場合にキャッシュしたサーバーの文を再利用します。空白やコメントも含めて文字列が異なると、既存の文を解放して新しい文を準備します。

```python
insert_cur = conn.cursor(prepared=True)
select_cur = conn.cursor(prepared=True)
```

1 つのカーソルで保持できるサーバー側のステートメントは 1 つです。複数の SQL を再利用したい場合は、上記のように SQL ごとに準備済みカーソルを作成します。`executemany()` が完了してもステートメントは保持され、後続の同一 SQL の `execute()` や `executemany()` で再利用されます。空のパラメーターリストを渡すと、準備も実行もせず `0` を返します。

### エラーと終了 {#handle-errors-and-close-the-connection}

次の入力は `ProgrammingError` になります。

- プレースホルダーがあるのにパラメーターを渡さない場合
- 位置指定プレースホルダーにマッピング、名前付きプレースホルダーにシーケンスを渡す場合
- 位置指定と名前付きプレースホルダーを混用する場合
- 名前付きパラメーターのキーが欠ける、または不要なキーが追加される場合
- プレースホルダーのない SQL に空でないパラメーターを渡す場合

プレースホルダーのない SQL には、パラメーターなしとして `None`、空のシーケンス、空のマッピングを渡せます。空のマッピングは内部で `None` に正規化されるため、プロトコルバージョンに関係なく同じ意味で処理されます。

パラメーターエラーが発生してもキャッシュした文は保持されるため、正しいパラメーターで同じ SQL を再実行できます。旧サーバーで名前付きパラメーターを使用すると、サーバーの PREPARE 前に
`NotSupportedError` と SQLSTATE `0A000` が発生します。このエラーは現在のキャッシュ文を解放・置換しません。旧サーバーでは位置指定プレースホルダーを使用します。

`cursor.close()` はキャッシュしたサーバー側のステートメントを解放します。同じカーソルを 2 回閉じても問題ありません。先に接続が閉じている場合はネットワーク要求なしでローカルの状態だけを整理します。閉じた準備済みカーソルで `execute()`、`executemany()` または fetch API を呼び出すと `InterfaceError` が発生します。

プリペアドカーソルは SQL の許容範囲や Python API の auto-commit 動作を変更しません。テーブル別の DML 範囲は[サポート範囲と制約](/ja/dbms/reference/support-scope-constraints/)を参照してください。

## サポート API マトリクス {#supported-api-matrix}

| クラス | API | 説明 | 戻り値 |
| -- | -- | -- | -- |
| `machbase` | `open(host, user, password, port)` | 基本アカウントとポートで Machbase サーバーに接続します。| 成功時 `1`、失敗時 `0` |
| `machbase` | `openEx(host, user, password, port, conn_str)` | 追加の接続文字列プロパティで拡張接続します。| `1` または `0` |
| `machbase` | `close()` | 現在のセッションを終了します。| `1` または `0` |
| `machbase` | `isOpened()` | ハンドルが開いているか確認します。| `1` または `0` |
| `machbase` | `isConnected()` | サーバーとの接続状態を確認します。| `1` または `0` |
| `machbase` | `execute(sql)` | SQL を直接実行します。`SELECT`、`WITH`、`DESC`、`DESCRIBE`、`SHOW` は `select()`、それ以外は `exec_direct()` で実行します。| `1` または `0` |
| `machbase` | `schema(sql)` | スキーマ関連コマンドを実行します。| `1` または `0` |
| `machbase` | `tables()` | 全テーブルのメタデータを検索します。| `1` または `0` |
| `machbase` | `columns(table_name)` | 特定テーブルの列メタデータを検索します。| `1` または `0` |
| `machbase` | `column(table_name)` | 低レベルのカタログ呼び出しで列レイアウトを取得します。| `1` または `0` |
| `machbase` | `statistics(table_name, user='SYS')` | CLI 経由でテーブル統計を要求します。| `1` または `0` |
| `machbase` | `select(sql)` | ストリーミング `SELECT` または `DESC` を実行します。| `1` または `0` |
| `machbase` | `fetch()` | `select()` の後に次の行を取得します。| `(rc, json_str)` |
| `machbase` | `selectClose()` | 開いた結果セットのカーソルを閉じます。| `1` または `0` |
| `machbase` | `result()` | 最新の JSON ペイロードを返します。| JSON 文字列 |
| `machbase` | `appendOpen(table_name, types=None)` | 列の型コードを指定して Append プロトコルを開始します。省略時はサーバーメタデータの型を使用できます。| `1` または `0` |
| `machbase` | `appendOpenColumns(table_name, columns, types=None)` | Machbase DBMS 8.7.0 で選択列または ARRAY 要素を対象に Append を開始します。| `1` または `0` |
| `machbase` | `appendData(table_name, rows_or_types, values=None, format='YYYY-MM-DD HH24:MI:SS', on_ack=None)` | 開いた Append セッションに行を追加します。型リストを省略するには第 2 引数に行を渡します。呼び出し時にデータパケットを直ちに送信します。| `1` または `0` |
| `machbase` | `appendDataByTime(table_name, rows_or_types, values=None, format='YYYY-MM-DD HH24:MI:SS', aTimes=None, on_ack=None)` | 時刻を指定して行を追加します。型リストを省略するには第 2 引数に行を渡し、`aTimes` にタイムスタンプを指定します。呼び出し時にデータパケットを直ちに送信します。| `1` または `0` |
| `machbase` | `appendFlush()` | 送信済み Append データの未受信サーバー応答を確認する同期点です。送信を遅延したバッファーを空にする API ではありません。| `1` または `0` |
| `machbase` | `appendClose()` | Append セッションを終了します。| `1` または `0` |
| `machbase` | `append(table_name, rows_or_types, aValues=None, format='YYYY-MM-DD HH24:MI:SS')` | 開始、追加、終了をまとめて行う関数です。型リストを省略するには第 2 引数に行を渡します。| `1` または `0` |
| `machbase` | `appendByTime(table_name, rows_or_types, aValues=None, format='YYYY-MM-DD HH24:MI:SS', aTimes=None)` | 時刻を指定する Append の簡易関数です。型リストを省略するには第 2 引数に行を渡し、`aTimes` にタイムスタンプを指定します。| `1` または `0` |

## DB-API 形式の API（2.4） {#db-api-style-apis-2-4}

| API | 説明 | 戻り値 |
| -- | -- | -- |
| `connect(**kwargs)` | DB-API 接続を作成。`host`、`port`、`user`、`password` などはキーワード引数で渡します。| `MachbaseConnection` |
| `cursor(dictionary=True, raw=False, prepared=False)` | 通常またはプリペアドカーソルを作成 | `MachbaseCursor` または `MachbasePreparedCursor` |
| `cursor.execute(sql, params=None)` | SQL を実行 | `cursor` |
| `cursor.executemany(sql, seq_of_params)` | 同じ SQL を複数のマッピングまたはシーケンスで実行 | 実行回数 |
| `cursor.fetchone()` | 1 行を取得 | `tuple \| dict \| None` |
| `cursor.fetchmany(size)` | 最大 `size` 件取得 | `list` |
| `cursor.fetchall()` | 全件取得 | `list` |
| `cursor.description` | 結果列のメタデータ。7 番目の値は `null_ok` | `tuple \| None` |
| `cursor.lastrowid` | 成功した単一 INSERT の ROWID。未対応の入力方式または失敗後は `None` です。| `int \| None` |
| `cursor.close()` | カーソルを終了 | `None` |
| `cursor.rowcount` | 影響行数 | `int` |
| `connection.append(table, rows, *, types=None, times=None, date_format=..., strict=False, columns=None)` | Append で行を追加。`columns` は選択列または ARRAY 要素対象を指定します。| 入力行数 |

## 2.3 以降の Append での型と末尾列の省略 {#append}

以下の入力例は書き込み権限がある実習用データベースで実行します。例ごとのテーブルは入力結果を確認できるように残してあります。同じ名前があれば新しい名前を選び、実習後は自分が作ったテーブルだけを削除してください。`CREATE LOG TABLE` は[既定のテーブルの種類](/ja/dbms/sql/syntax/ddl-syntax/)にかかわらず、Append に使用する LOG テーブルを作成します。

`append()` と `appendByTime()` は型リストを省略できます。第 2 引数に行の集合をそのまま渡すとサーバーのメタデータに基づいて処理します。2.3 以降は入力行の末尾の列を一部省略でき、省略した列は Append の NULL ビットにより `NULL` として保存されます。

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_auto(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        rows = [
            ['2024-01-01 10:00:00', 'node-1', 30.0],
            ['2024-01-01 10:01:00', 'node-1', 30.5],
        ]
        if db.append('PY_APPEND_AUTO', rows) == 0:
            raise SystemExit(db.result())
        print('append without types result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### DB-API Append の末尾 NULL の例 {#db-api-append-with-trailing-nulls}

`connect().append()` も同じ末尾 `NULL` パディング規則を使用します。途中の列を飛ばす位置指定入力はサポートしないため、途中の値を `NULL` にする場合は、その位置に `None` を明示します。

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor()) as cur:
    cur.execute('create log table py_append_null(ts datetime, name varchar(20), value double, note varchar(40))')

    conn.append('PY_APPEND_NULL', [
        ['2024-01-01 10:00:00', 'sensor-1', 12.3],
        ['2024-01-01 10:00:01', 'sensor-2', None, 'manual null'],
    ])

    cur.execute('select ts, name, value, note from py_append_null order by ts')
    print(cur.fetchall())
```

最初の行では `note` 列を省略したため `NULL` として保存されます。2 行目では `value` の位置に `None` を明示したため `value` が `NULL` になります。

### TAG テーブルの Append とメタデータ NULL の例 {#tag-append-and-null-metadata}

TAG テーブルは `name`、`time`、`value` に対応する値まで必須です。`value` の後に定義した追加列やメタデータ列は省略でき、省略した列は `NULL` として保存されます。

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor()) as cur:
    cur.execute('''
        create tag table py_tag_append_null (
            name varchar(40) primary key,
            time datetime basetime,
            value double summarized,
            status varchar(20)
        ) metadata (
            site varchar(20),
            line integer
        )
    ''')

    conn.append('PY_TAG_APPEND_NULL', [
        ['tag-1', '2024-01-01 10:00:00', 12.3],
    ])

    cur.execute('select name, time, value, status, site, line from py_tag_append_null')
    print(cur.fetchall())
```

この例の `status`、`site`、`line` はすべて `NULL` で保存されます。一方、`value` を省略した TAG の
Append はエラーになります。

## `machbase` クラスの互換 API {#compatible-machbase-class-api}

既存アプリケーションとの互換性のため維持される `machbase` クラスを説明します。新規コードには前述の DB-API `connect()` 方式を推奨します。
`getSessionId()`、`count()`、`checkBit()` などは旧ネイティブパッケージにはありましたが、現在の純粋な Python 実装にはありません。必要に応じて 2.4 の DB-API 例を参照してください。

各スクリプトのホスト・ポート・アカウントを環境に合わせて変更してください。すべての例は独立実行でき、`python3 script.py` 形式で実行できます。

### 接続管理 {#connection-management}

#### machbase.open(), machbase.isOpened(), machbase.isConnected(), machbase.close() {#machbaseopen-machbaseisopened-machbaseisconnected-machbaseclose}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    print('isOpened before open:', db.isOpened())
    print('isConnected before open:', db.isConnected())

    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    print('isOpened after open:', db.isOpened())
    print('isConnected after open:', db.isConnected())

    if db.close() == 0:
        raise SystemExit(db.result())

    print('isOpened after close:', db.isOpened())
    print('isConnected after close:', db.isConnected())

if __name__ == '__main__':
    main()
```

#### machbase.openEx() {#machbaseopenex}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    conn_str = 'APP_NAME=python-demo'
    if db.openEx(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
                 os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656')), conn_str) == 0:
        raise SystemExit(db.result())
    print('connected with openEx:', db.isConnected())
    if db.close() == 0:
        raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### DML と結果バッファー {#dml-and-result-buffers}

#### machbase.execute(), machbase.result() {#machbaseexecute-machbaseresult}

```python
#!/usr/bin/env python3
import json
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_exec_demo(id integer, note varchar(32))'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        for idx in range(2):
            sql = f"insert into py_exec_demo values ({idx}, 'row-{idx}')"
            if db.execute(sql) == 0:
                raise SystemExit(db.result())
            print('insert result:', db.result())

        if db.execute('select * from py_exec_demo order by id') == 0:
            raise SystemExit(db.result())
        payload = db.result()
        print('select payload:', payload)
        rows = json.loads(payload)
        print('decoded rows:', rows)
        print('row count:', len(rows))
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### ストリーミング SELECT ヘルパー {#streaming-select-helpers}

#### machbase.select(), machbase.fetch(), machbase.selectClose() {#machbaseselect-machbasefetch-machbaseselectclose}

```python
#!/usr/bin/env python3
import json
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_select_demo(id integer, value double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        for idx in range(5):
            sql = f"insert into py_select_demo values ({idx}, {idx * 1.5})"
            if db.execute(sql) == 0:
                raise SystemExit(db.result())
            print('insert result:', db.result())

        if db.select('select id, value from py_select_demo order by id') == 0:
            raise SystemExit(db.result())

        fetched = 0
        while True:
            rc, payload = db.fetch()
            if rc == 0:
                break
            print('fetched row:', json.loads(payload))
            fetched += 1
        print('fetched rows:', fetched)

        db.selectClose()
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### スキーマヘルパー {#schema-helpers}

#### machbase.schema() {#machbaseschema}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_schema_demo(name varchar(20), created datetime)'
        if db.schema(ddl) == 0:
            raise SystemExit(db.result())
        print('schema create result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### メタデータと統計 {#metadata-and-statistics}

上の `execute()` の例で作成した `PY_EXEC_DEMO` を使います。

#### machbase.tables(), machbase.columns(), machbase.column(), machbase.statistics() {#machbasetables-machbasecolumns-machbasecolumn-machbasestatistics}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        if db.tables() == 0:
            raise SystemExit(db.result())
        print('tables metadata:', db.result())

        if db.columns('PY_EXEC_DEMO') == 0:
            raise SystemExit(db.result())
        print('columns metadata:', db.result())

        if db.column('PY_EXEC_DEMO') == 0:
            raise SystemExit(db.result())
        print('column metadata:', db.result())

        if db.statistics('PY_EXEC_DEMO', os.environ['MACH_USER']) == 0:
            raise SystemExit(db.result())
        print('statistics output:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Append プロトコルの基本 {#append-protocol-basics}

`appendOpen()`、`appendData()`、`appendFlush()`、`appendClose()` を組み合わせると、行を効率的にストリーミングできます。2.1 以降は型を省略して `appendOpen()` で開始できます。
`appendData()` と `appendDataByTime()` は呼び出し時にデータパケットを直ちに送信します。
`appendFlush()` は、送信済み Append データの未受信サーバー応答を確認する同期点です。

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_demo(ts datetime, device varchar(32), value double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        if db.appendOpen('PY_APPEND_DEMO') == 0:
            raise SystemExit(db.result())

        rows = [
            ['2024-01-01 09:00:00', 'sensor-a', 21.5],
            ['2024-01-01 09:05:00', 'sensor-b', 22.1],
        ]
        if db.appendData('PY_APPEND_DEMO', rows) == 0:
            raise SystemExit(db.result())
        print('appendData result:', db.result())

        if db.appendFlush() == 0:
            raise SystemExit(db.result())
        print('appendFlush result:', db.result())

        if db.appendClose() == 0:
            raise SystemExit(db.result())
        print('appendClose result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Append の便利関数 {#append-convenience-functions}

#### machbase.append() {#machbaseappend}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_simple(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        values = [
            ['2024-01-01 10:00:00', 'node-1', 30.0],
            ['2024-01-01 10:01:00', 'node-1', 30.5],
        ]
        if db.append('PY_APPEND_SIMPLE', values) == 0:
            raise SystemExit(db.result())
        print('append() result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

#### machbase.appendDataByTime(), machbase.appendByTime() {#machbaseappenddatabytime-machbaseappendbytime}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_time(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        rows = [
            ['2024-01-01 11:00:00', 'node-2', 40.1],
            ['2024-01-01 11:01:00', 'node-2', 40.7],
        ]
        epoch_times = [
            1704106800 * 1_000_000_000,
            1704106860 * 1_000_000_000,
        ]

        if db.appendOpen('PY_APPEND_TIME') == 0:
            raise SystemExit(db.result())
        if db.appendDataByTime('PY_APPEND_TIME', rows, aTimes=epoch_times) == 0:
            raise SystemExit(db.result())
        print('appendDataByTime result:', db.result())
        db.appendClose()

        if db.appendByTime('PY_APPEND_TIME', rows, aTimes=epoch_times) == 0:
            raise SystemExit(db.result())
        print('appendByTime result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

`aTimes` は行と同じ順序のエポックナノ秒のシーケンスです。秒単位の Unix タイムスタンプをそのまま渡さないでください。

### 実習で作成したテーブルの削除 {#clean-up-the-sample-tables}

`db` は上記の互換 API で `open()` を呼び出して開いた実習用接続です。テーブル一覧から自分が作ったオブジェクトを確認し、対応する文だけを実行してください。`PY_EXEC_DEMO` はメタデータの例を終えてから削除します。

```python
rc = db.execute('drop table py_exec_demo')
print('drop table rc:', rc)
print('drop table result:', db.result())
```

`schema()` で作成した `PY_SCHEMA_DEMO` も同様に確認できます。

```python
rc = db.schema('drop table py_schema_demo')
print('schema drop rc:', rc)
print('schema drop result:', db.result())
```

残りの例では、`PY_SELECT_DEMO`、`PY_APPEND_DEMO`、`PY_APPEND_AUTO`、`PY_APPEND_SIMPLE`、`PY_APPEND_TIME`、`PY_APPEND_NULL`、`PY_TAG_APPEND_NULL` のうち実際に作成したテーブル名に置き換えます。削除が終わったら `db.close()` を呼び出します。

## ARRAY と選択列 Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 は ARRAY を Python の `list` で返し、プリペアドステートメントでの入力には `list` または `tuple` を使用できます。要素 NULL はコレクション内の `None`、配列全体の NULL は列自体の `None` です。

列リストなしの `connection.append(table, rows)` に `SparseArray` を渡すこともできます。

```python
from machbaseAPI import SparseArray

sparse = SparseArray(4).set(1, 200).set(3, 400)
connection.append("ARRAY_APPEND_FULL_EXAMPLE", [[2, sparse]])
```

このコードは `ID LONG, A INT32[4]` テーブルと開いた接続を前提とします。全体 NULL・空のスパース配列・結果確認を含む[通常入力の例](/ja/dbms/connect/data-input-load-export/array-append/#python-full-open)を参照してください。
legacy ラッパーには[`appendOpen(table)` の例](/ja/dbms/connect/data-input-load-export/array-append/#python-legacy-full-open)があります。

選択対象は `connection.append(..., columns=...)` で指定します。行ごとに異なる ARRAY 位置を入力する場合は `SparseArray` を使用します。要素位置を指定した対象と `SparseArray.set()` の位置は 0 始まりです。

```python
import os
from machbaseAPI import SparseArray, connect

connection = connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)
try:
    connection.append(
        "ARRAY_APPEND_EXAMPLE",
        [[1, 10, 40]],
        columns=["ID", "A[0]", "A[3]"],
    )

    sparse = SparseArray(4).set(1, 200).set(3, 400)
    connection.append(
        "ARRAY_APPEND_EXAMPLE",
        [[2, sparse]],
        columns=["ID", "A"],
    )
finally:
    connection.close()
```

`SparseArray.clear()` は要素数を維持して全要素を NULL に戻します。NULL の区別、検証、既存互換 API の詳細例は[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

## VECTOR の値とバインディング {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

VECTOR の native バインディングには、DBMS 9.0 Standard サーバーと CMI 4.0.5 をサポートする SDK が必要です。
SQL ARRAY と VECTOR は別の型であり、同じ数値配列だからといって同じ転送形式を使うわけではありません。旧来のサーバーが native VECTOR をサポートしていると想定しないでください。

| 項目 | 仕様 |
|---|---|
| 入力 | VECTOR の対象に list、tuple、SparseArray、または数値 JSON のテキスト |
| 照会結果 | 独立した Python の list。SQL NULL は None |
| 短い固定次元の入力 | 不足する要素を 0 で埋める |
| 入力要素の None | 0 に補正。列全体が None である SQL NULL と区別 |
| 値の検証 | 有限な FLOAT32 の値と、対象の次元に合わせて投入 |

`cursor(prepared=True)` のバインディングと APPEND でも、対象列の VECTOR のメタデータを使用します。プロトコル内部の定数を直接書き換えないでください。

native VECTOR をサポートしないクライアントでは、数値 JSON を `TO_VECTOR(?,n)` で変換し
`VECTOR_TO_JSON(V)` で読む明示的な経路を使用できます。この方法でも VECTOR をサポートするサーバーが必要です。

[言語別の実行例](/ja/dbms/ai-search/application-integration/)と
[VECTOR 型](/ja/dbms/sql/types/vector/)を併せて参照してください。

## DFQ のストリーミング受信 {#stream-dfq-results}

{{< dbms_since "v9.0.0" >}}

`cursor(stream=True)` または `cursor(stream=True,prepared=True)` で大きなファイルのクエリ結果を順に読み取れます。fetchmany で処理し、finally でカーソルと接続を閉じます。EOF に達する前は rowcount=-1 で、EOF に達すると読み取った行数になります。fetchall は残りの結果をすべて取得します。[実行例](/ja/dbms/files/read/clients/)を参照してください。

## 長さの異なる数値 ARRAY の読み取り {#reading-numeric-arrays-of-differing-lengths}

{{< dbms_since "v9.0.0" >}}

通常のフェッチでは ARRAY が Python のリストとして返ります。`fetchone_typed()` の `ArrayValue` は `actual_length`、`declared_max_elements`、`element_type`、`dtype`、`shape`、`max_value_bytes` を提供します。`values` はカーソルを閉じても使えるタプルです。`null_mask` が True の位置は NULL 要素です。NumPy をインストールすると、`to_numpy()` でマスク付き配列のコピーを作成できます。DECIMAL は Decimal オブジェクトのまま保持されます。

`None` のバインドは配列全体の NULL、空の list のバインドは空配列を表します。`stream=True` の場合、`arraysize` は 1 回の FETCH で取得する行数の上限です。最大 1,000 行で、取得する ARRAY の宣言上の最大ペイロードの合計に応じて 1 回の要求を約 8 MiB 以下に抑えます。1 行の上限がそれを超える場合は 1 行ずつ取得します。`fetchmany(size)` は必要な回数の FETCH を続けて行います。

[python-array.py](/assets/dbms-9.0/array-read/python-array.py) をダウンロードしたディレクトリで以下を実行します。
このファイルは `M89_` で始まる接続変数を読むので、先に設定した 4 つの値を今回の実行にだけ渡します。

実習用 DB に `M89_ARRAY_PY` が存在しないことを確認します。プログラムがこの LOG テーブルを作成し、
検証後に削除します。

```bash
M89_HOST="$MACH_HOST" M89_PORT="$MACH_PORT" \
M89_USER="$MACH_USER" M89_PASSWORD="$MACHBASE_PASSWORD" \
python3 python-array.py
```

SQL NULL と要素数 0、1、1,024、1,025、65,536 の配列を確認すると、
`PASS: NULL and all five ARRAY lengths` と表示されます。

## プリペアドステートメントの再利用 {#bind90}

{{< dbms_since "v9.0.0" >}}

接続済みの `conn` を使用します。結果は順に `30`、`3.5`、`2024-03-01`、`None` です。

```python
from contextlib import closing
from datetime import date
import machbaseAPI as db

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    sql = "SELECT ? + ? AS result_value"
    for pair in [(10, 20), (1.5, 2), (date(2024, 2, 29), 1)]:
        cur.execute(sql, pair)
        print(cur.fetchone()[0])
    cur.execute("SELECT ?", (db.TypedNull("DATE"),))
    print(cur.fetchone()[0])
```

## 型、取り消しと診断 {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

左から BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE の順です。

| 操作 | API と値 |
|---|---|
| 型 | `bool, datetime.date, NanoTime, machbaseAPI.LocalTimestamp` |
| ナノ秒の取得 | `t.isoformat_ns()` |
| 入力型と NULL | `cur.describe_parameters(sql), db.TypedNull("DATE")` |
| 取り消し | `cursor.cancel(), conn.cancel()` |
| 診断 | `e.sqlstate, e.errno, e.position, e.column_number, e.parameter_number` |

[取り消し結果と接続の再利用](/ja/dbms/connect/concepts-common/#cancel90) · [エラー位置](/ja/dbms/reference/error-codes/#sqlstate)

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `errno`, `sqlstate` を確認します。エラー番号 2391 で同順位を判別します。SQLSTATE `21000`
は他のエラーにも使われます。[旧サーバーとの互換性](/ja/dbms/reference/error-codes/#tie-conflict)

## 時間のかかる検索を取り消す {#cancel-a-long-query}

{{< dbms_since "v9.0.0" >}}

`cursor` は開いているカーソル、`sql` は検索文です。0.2 秒後も実行中なら取り消しを要求します。元の呼び出しで 3027 を確認してから同じカーソルで 1 を取得します。

```python
from concurrent.futures import ThreadPoolExecutor, wait
from machbaseAPI.errors import DatabaseError

with ThreadPoolExecutor(max_workers=1) as pool:
    task = pool.submit(cursor.execute, sql)
    _, pending = wait([task], timeout=0.2)
    if pending:
        cursor.cancel()
    try:
        task.result()
    except DatabaseError as exc:
        if exc.errno != 3027:
            raise
        print(cursor.execute("SELECT 1").fetchone())
```

## 期間とページ件数のバインド {#paging90}

行数には整数を渡します。浮動小数点のバインド値 `2.5` と `1.5` はどちらも 2 になります。[丸めと範囲エラー](/ja/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[実習データの準備](/ja/dbms/connect/concepts-common/#paging90)

接続済みの conn で実行します。最初の結果は 2 と 3 です。

```python
import datetime as dt
from contextlib import closing

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    page = "SELECT id FROM MB90_Q45S ORDER BY id OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
    for args in [(1, 2), (3, None), (None, 1)]:
        cur.execute(page, args)
        print(cur.fetchall())

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    for value in [dt.time(23, 15), dt.time(10, 0)]:
        cur.execute("SELECT ? + INTERVAL '1 hour'", (value,))
        print(cur.fetchone()[0])
```

残りの結果 · `(4, 5), (1), 00:15:00, 11:00:00`

### TIME のナノ秒 {#nano90}

[勤務予定](/ja/dbms/sql/types/time/#work-plan)を作成します。datetime.time は 6 桁までなので NanoTime の isoformat_ns() または nanoseconds で 9 桁を取得します。

```python
from contextlib import closing

with closing(conn.cursor(dictionary=False)) as cur:
    cur.execute("SELECT work_day, starts_at FROM MB90_work_plan WHERE employee_id = 102")
    day, clock = cur.fetchone()
    print(day.isoformat(), clock.isoformat_ns())
    # 2024-03-01 08:30:00.123457000
```

### 時間範囲の入力型を確認 {#inspect-time-range-parameters}

```sql
CREATE TAG TABLE MB90_bind_sample (
    name VARCHAR(32) PRIMARY KEY,
    tm DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:50Z'), 21.5);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:51Z'), 22.0);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:52Z'), 22.5);
EXEC TABLE_FLUSH(MB90_bind_sample);
```

```python
from contextlib import closing
from datetime import datetime, timezone
from machbaseAPI import constants as types

sql = ("SELECT COUNT(*) AS samples FROM MB90_bind_sample "
       "WHERE name = ? AND tm BETWEEN ? AND ?")

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    params = cur.describe_parameters(sql)
    assert [p.machbase_type for p in params] == [
        types.CMD_VARCHAR_TYPE, types.CMD_DATETIME_TYPE, types.CMD_DATETIME_TYPE
    ]

    start = datetime(2024, 2, 29, 12, 34, 50, tzinfo=timezone.utc)
    end = datetime(2024, 2, 29, 12, 34, 51, tzinfo=timezone.utc)
    cur.execute(sql, ("sensor-A", start, end))
    print(cur.fetchone()[0])  # 2
```

BETWEEN は両端を含むため結果は 2 です。実習後に削除します。

```sql
DROP TABLE MB90_bind_sample;
```

### 分単位で検索範囲を変更 {#change-a-time-range-in-minutes}

作成直後に実行します。単位が固定なら整数を掛けます。単位も渡す場合は `CAST(? AS INTERVAL)` に `6 hours` などの文字列を指定します。`INTERVAL '?'`
の疑問符は文字です。

```sql
CREATE LOG TABLE MB90_hours (tm DATETIME);
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '1 hour');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '2 hours');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '3 hours');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '36 hours');
EXEC TABLE_FLUSH(MB90_hours);
```

```python
from contextlib import closing

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    sql = ("SELECT COUNT(*) FROM MB90_hours "
           "WHERE tm > NOW() - ? * INTERVAL '1 minute'")
    for minutes in (90, 210):
        cur.execute(sql, (minutes,))
        print(cur.fetchone()[0])
```

90 分は 1 行、210 分は 3 行です。実習後に削除します。

```sql
DROP TABLE MB90_hours;
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [python/transfer.py](/assets/dbms/stage/transfer/python/transfer.py)

上記は machbaseAPI の DB-API です。従来の machbase クラスでは同じ引数順で `putFile`、`getFile`、`putStream`、`getStream` を使います。DB-API の中断は `conn.cancel()` です。

```python
from io import BytesIO

sent = conn.put_file("sensor.csv", "@~/python.csv")
received = conn.get_file("@~/python.csv", "python-copy.csv")
assert sent == received
with BytesIO(b"abc\x00def") as src, BytesIO() as dst:
    sent = conn.put_stream(src, "@~/python.bin")
    received = conn.get_stream("@~/python.bin", dst)
    assert sent == received == 7
    assert dst.getvalue() == b"abc\x00def"
```

展開先のフォルダーで実行します。

```bash
python3 python/transfer.py
python3 python/transfer.py legacy
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
