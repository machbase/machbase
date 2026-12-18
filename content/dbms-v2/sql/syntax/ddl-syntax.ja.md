---
type: dbms-v2
title: テーブルの作成・変更・削除
weight: 110
toc: true
description: CREATE TABLE で列の役割と制約を決め、ALTER による変更が既存の行や依存オブジェクトに与える影響を確認します。
original: /ja/dbms/reference/sql/syntax/ddl-syntax/
---

{{< dbms_since "v8.5.0" >}} 8.5 系で種類を省略して `CREATE TABLE` を実行すると LOG テーブルになります。後続のバージョンと共通で使う SQL ではテーブルの種類を明示してください。[DDL リファレンス](/ja/dbms-8.5/sql-reference/ddl/)を参照してください。

テーブルを作成するときは最初に[テーブルの種類](#table-types)を選び、列定義の後に必要なメタデータ、自動ロールアップ、テーブルプロパティ、表領域を順番に加えます。既存オブジェクトを変更するときは[スキーマ変更チェックリスト](/ja/dbms-v2/operations/admin/checklist-schema-alter/)で利用中のアプリや依存オブジェクトから確認してください。

| 実行したい作業 | 使用する DDL | 実行後の確認 |
|---|---|---|
| テーブルを新規作成 | [CREATE TABLE](#create-table) | 列名と列順、型、主キー |
| 列の追加・変更・削除 | [ALTER TABLE](#alter-table) | 変更前の行と新規入力行の値 |
| 定義を残して全行を削除 | [TRUNCATE TABLE](#truncate-table) | テーブルが存在し行数が 0 になったことを確認 |
| テーブル自体を削除 | [DROP TABLE](#drop-table) | 削除対象と関連オブジェクトを事前に確認 |

一般ユーザーには現在のデータベースに対する[操作ごとの権限](/ja/dbms-v2/operations/security/privileges/#database-privileges)が必要です。例えば `GRANT CREATE ON DATABASE database_name TO user_name;` は作成権限、`GRANT DDL ON DATABASE database_name TO user_name;` は作成と削除の権限を付与します。変更には `ALTER` 権限を別途確認してください。

> **実行前の注意** 9.0 で DDL を実行すると[先行する処理が先にコミット](#ddl-and-prior-commits)される場合があります。
> 各文は独立した例です。本番テーブルと名前が重ならない実習用 DB を使います。
> 必要なデータと定義をバックアップしてから `DROP` や `TRUNCATE` を実行してください。

## CREATE TABLE {#create-table}

{{< sql_syntax name="create-table" >}}

```text
create_table_stmt ::=
    'CREATE' [ table_type ] 'TABLE' ['IF NOT EXISTS'] table_name
    '(' column_def ( ',' column_def )* [ ',' table_primary_key ] ')'
    [ 'METADATA' '(' meta_column ( ',' meta_column )* ')' ]
    [ 'WITH ROLLUP' [ '(' start_unit ')' ] [ 'EXTENSION' ] ]
    [ table_property_list ]
    [ 'TABLESPACE' tablespace_name ]

table_type ::= 'LOG' | 'TAG' | 'VOLATILE' | 'LOOKUP' | 'TRANSACTION' | 'TXN'
-- table_typeを省略するとTRANSACTIONテーブルが作成されます。

table_primary_key ::= 'PRIMARY KEY' '(' column_name ( ',' column_name )* ')'

column_def ::= column_name column_type
               [ 'PROPERTY' '(' column_property_list ')' ]
               [ column_role ] [ 'NOT NULL' ] [ 'DEFAULT' value ]

column_role ::= 'PRIMARY KEY' [ 'AUTO_INCREMENT' ]
              | 'AUTO_INCREMENT' [ 'PRIMARY KEY' ]
              | column_axis | 'SUMMARIZED'

meta_column ::= column_name column_type
                [ 'INDEX' '(' json_path ( ',' json_path )* ')' ]
                [ 'LOWER LIMIT' | 'UPPER LIMIT' ] [ 'NOT NULL' ]

decimal_type ::= ( 'DECIMAL' | 'NUMERIC' | 'DEC' | 'FIXED' | 'NUMBER' )
                 [ '(' precision [ ',' scale ] ')' ]

array_type ::= ( 'SHORT' | 'INT16' | 'USHORT' | 'UINT16'
               | 'INTEGER' | 'INT' | 'INT32' | 'UINTEGER' | 'UINT32'
               | 'LONG' | 'INT64' | 'ULONG' | 'UINT64'
               | 'FLOAT' | 'DOUBLE' | decimal_type )
             '[' cardinality ']'

column_axis ::= 'BASETIME' | 'BASE TIME' | 'BASE DISTANCE' | 'BASEDISTANCE'

column_property_list ::=
    ( 'MINMAX_CACHE_SIZE' '=' number
    | 'PART_PAGE_COUNT'   '=' number
    | 'PAGE_VALUE_COUNT'  '=' number
    | 'MAX_CACHE_PART_COUNT' '=' number
    | 'SEQUENCE' '=' number )
    ( ',' column_property_list )*

table_property_list ::=
    ( 'TAG_PARTITION_COUNT'           '=' number
    | 'TAG_DATA_PART_SIZE'            '=' number
    | 'TAG_STAT_ENABLE'               '=' ( '0' | '1' )
    | 'TAG_DUPLICATE_CHECK_DURATION'  '=' number
    | 'VARCHAR_FIXED_LENGTH_MAX'      '=' number )
    ( ',' table_property_list )*
```

上の構文は列の属性を指定する位置を示します。使用できる組み合わせはテーブルと型によって異なります。

- `PROPERTY` は型の直後に置きます。`PRIMARY KEY`、軸、`SUMMARIZED` はそれぞれ異なる列に指定します。
- 自動採番列には[AUTO_INCREMENT の型とキーの制約](/ja/dbms-v2/sql/syntax/auto-increment-syntax/)が適用されます。
- `CREATE TABLE` では数値配列の宣言と、2 引数を明示した `DECIMAL(p,s)` の宣言には `DEFAULT` を付けられません。[配列型の列の追加](#array-add-column-support)で使う `DEFAULT` とは区別してください。
- TAG の `WITH ROLLUP (SEC)` は[秒・分・時間単位の集計](/ja/dbms-v2/tables/rollup/create-delete-rollup/)を自動作成します。ロールアップの設定はメタデータの後、`TAG_PARTITION_COUNT` などのテーブルプロパティの前に置きます。

テーブルレベルの主キーは Standard Edition の TRANSACTION テーブルに適用します。各テーブルに主キーを 1 つ定義できます。`PRIMARY KEY (B, A)` または `CREATE PRIMARY KEY INDEX` で最大 16 列を指定でき、宣言順を維持します。すべてのキー列が NULL でなく、キーの組み合わせが一意である必要があります。列レベルとテーブルレベルの主キー宣言は併用できません。複合主キーには `AUTO_INCREMENT` を使えません。

### テーブルタイプ {#table-types}

{{< dbms_version_status "changed" "v8.7.0" >}} 種類を省略した `CREATE TABLE` は 8.5 では LOG テーブルを、8.7.0 以降では TRANSACTION テーブルを作成します。
複数のバージョンで LOG テーブルを作成するスクリプトには `CREATE LOG TABLE` を使用してください。

| キーワード | 説明 |
|--------|------|
| （なし） | **TRANSACTION テーブル** - リレーショナルデータとトランザクションに対応 |
| `LOG` | **LOG テーブル** - 時系列ログデータ。追加（INSERT）中心で、一般的な UPDATE は不可 |
| `TAG` | **TAG テーブル**はタグ名、時間軸（`BASETIME`）または距離軸（`BASEDISTANCE`）、測定値を格納 |
| `LOOKUP` | **LOOKUP テーブル** - メモリ常駐。PRIMARY KEY が必須。DML 全体に対応 |
| `VOLATILE` | **VOLATILE テーブル** - メモリ常駐。サーバー再起動時にデータが消失。PRIMARY KEY は任意 |
| `TRANSACTION`, `TXN` | **TRANSACTION テーブル** - 正式名と短縮形は同じテーブルを作成 |

9.0 では種類を省略した `CREATE TABLE`、`CREATE TRANSACTION TABLE`、`CREATE TXN TABLE` はいずれも TRANSACTION テーブルを作成します。TRANSACTION テーブルは Standard Edition で利用できます。LOG テーブルを作成するには `CREATE LOG TABLE` を使います。

`DECIMAL` はすべてのテーブルの種類で使用できます。精度は `1～65`、小数点以下の桁数は `0～30` で、後者は精度を超えられません。詳しくは[DECIMAL と NUMERIC](/ja/dbms-v2/sql/types/decimal-numeric-fixed-point/)を参照してください。

Machbase DBMS 9.0 の `ARRAY` は、数値要素型の後に最大要素数を `1..65536` の範囲で指定します。対応型とテーブルごとの制約は[数値 ARRAY 型](/ja/dbms-v2/sql/types/array/)を参照してください。

### 例 {#examples}

1 つの種類だけを選んで実行してもかまいません。すでに `tag` があると `IF NOT EXISTS` は作成を省略します。machsql の `DESC tag;` で目的の列と型があるか確認してください。

```sql
-- LOGテーブルの作成: LOGキーワードを明示します。
CREATE LOG TABLE sensor_log (
    id      INTEGER,
    name    VARCHAR(64),
    value   DOUBLE,
    status  VARCHAR(20)
);

-- 時間軸のTAGテーブル。SUMMARIZEDはロールアップ対象の値列に指定
CREATE TAG TABLE tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- TAGテーブル + メタデータ + プロパティ
CREATE TAG TABLE sensors (
    name     VARCHAR(40) PRIMARY KEY,
    time     DATETIME BASETIME,
    value    DOUBLE SUMMARIZED
) METADATA (
    location VARCHAR(100),
    unit     VARCHAR(20)
) TAG_PARTITION_COUNT = 4;

-- LOOKUPテーブル（PRIMARY KEY必須）
CREATE LOOKUP TABLE devices (
    device_id  VARCHAR(40) PRIMARY KEY,
    ip         IPV4,
    status     VARCHAR(20)
);

-- VOLATILE テーブル
CREATE VOLATILE TABLE cache_data (
    id    INTEGER PRIMARY KEY,
    value DOUBLE
);

-- TRANSACTIONテーブルの固定小数点列
CREATE TRANSACTION TABLE invoice (
    id      LONG PRIMARY KEY,
    amount  DECIMAL(18,2),
    tax     NUMERIC(18,4)
);

-- IF NOT EXISTSの使用
CREATE TAG TABLE IF NOT EXISTS tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- NOT NULL制約
CREATE TABLE required_value (
    c1 INTEGER NOT NULL,
    c2 VARCHAR(200)
);
```

### 定義済みシステム列 {#predefined-system-columns}

次のシステム列が提供されます。

| 列 | 型 | 説明 |
|------|------|------|
| `_ARRIVAL_TIME` | DATETIME | LOG テーブルだけで提供。レコードの挿入時刻で、`DURATION` クエリの基準 |
| `_RID` | LONG | LOG テーブルと TAG テーブルの内部データテーブルで提供。レコードの一意識別子で、ユーザーによる直接指定は不可 |

---

## DROP TABLE {#drop-table}

{{< sql_syntax name="drop-table" >}}

```text
drop_table_stmt ::= 'DROP TABLE' [ 'IF EXISTS' ] table_name [ 'CASCADE' ]
```

テーブル定義とすべての行、インデックスが削除されます。`IF EXISTS` で回避できるのはテーブルが存在しないときのエラーだけです。TAG で `CASCADE` を使うと[関連するロールアップも削除](/ja/dbms-v2/tables/tag/create-alter-drop/#drop-a-tag-table)される場合があります。別セッションがテーブルを検索中だと削除に失敗する可能性があるので、[ロック状態](#ddl-concurrency-and-locks)を確認します。

次の例では、後の `ALTER TABLE` と `TRUNCATE TABLE` の実習に必要な `sensor_log` が削除されます。その実習を終えた後にだけ実行してください。

```sql
DROP TABLE sensor_log;
```

---

## ALTER TABLE {#alter-table}

{{< sql_syntax name="alter-add" >}}

{{< sql_syntax name="alter-drop" >}}

{{< sql_syntax name="rename" >}}

`ALTER TABLE` はテーブルのスキーマを変更します。使用可能なサブ構文はテーブルタイプによって異なります。
TRANSACTION は `ADD COLUMN`、`DROP COLUMN`、`RENAME COLUMN`、`RENAME TO` に対応します。
TAG のメタデータ列には、`METADATA ADD COLUMN` と `METADATA DROP COLUMN` を使用します。

### ADD COLUMN {#add-column}

```text
alter_table_add_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ] 'ADD COLUMN'
    '(' column_name column_type [ 'LOWER LIMIT' | 'UPPER LIMIT' ]
        [ 'DEFAULT' value ] [ 'PROPERTY' '(' column_property_list ')' ] ')'
```

ここでは `PROPERTY` の位置が異なります。`ADD COLUMN` では既定値の後に指定します。`LOWER LIMIT` と `UPPER LIMIT` は TAG の限界値メタデータだけに使います。以下の `product_master` と `sensor_tag` は別に用意した TRANSACTION テーブルと TAG テーブルです。`sensor_log` の例は先ほどの[LOG テーブル](#examples)にデータを入力する前でも確認できます。`sensor_log` を削除した直後なら `CREATE LOG TABLE` から再実行してください。

```sql
-- 列の追加
ALTER TABLE sensor_log ADD COLUMN (quality FLOAT);

-- TRANSACTION列の追加
ALTER TABLE product_master ADD COLUMN (stock_qty INTEGER DEFAULT 0);

-- デフォルト値とともに追加
ALTER TABLE sensor_log ADD COLUMN (flag INTEGER DEFAULT 0);
ALTER TABLE sensor_log ADD COLUMN (tag_ip IPV4 DEFAULT '192.168.0.1');

-- ARRAY列とDEFAULTの追加
ALTER TABLE sensor_log
    ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

-- TAG METADATA ARRAY列の追加
ALTER TABLE sensor_tag METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);
```

ARRAY を `DECIMAL(p)[n]` のように宣言して小数部の桁数を省略すると、その桁数は 0 として扱われます。ARRAY の DEFAULT に指定する要素数は宣言上限以内にします。要素型、要素数の上限、精度、小数部の桁数が不正な場合、入れ子や多次元の配列を宣言した場合、DEFAULT が宣言上限を超えた場合は文全体が失敗し、一部の列だけが作成されることはありません。

#### ARRAY ADD COLUMN のサポート範囲 {#array-add-column-support}

| Edition | テーブルまたは列の区分 | サポート | 既存行への明示的な DEFAULT の適用 |
|---|---|:---:|---|
| Standard | LOG | O | 適用 |
| Standard | VOLATILE | O | 適用なし。配列全体が NULL |
| Standard | LOOKUP | O | 適用 |
| Standard | TRANSACTION | O | 適用 |
| Standard | TAG METADATA | O | 適用 |
| Standard | TAG DATA の一般列 | X | - |
| Cluster | LOG | O | 適用 |
| Cluster | その他のテーブルまたは TAG METADATA | X | - |

`DEFAULT` を省略すると、対応するすべてのテーブルで既存行の新しい配列型の列が全体として NULL になります。`[NULL]` のように NULL の要素を 1 つ含む配列とは区別してください。TAG DATA の一般 ARRAY 列は `CREATE TABLE` で宣言できますが、ALTER では追加できません。要素型と NULL の判定は[数値 ARRAY 型](/ja/dbms-v2/sql/types/array/)を参照してください。

### DROP COLUMN {#drop-column}

```text
alter_table_drop_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ]
    'DROP COLUMN' '(' column_name ')'
```

列を削除すると、その列の既存の値も失われます。上で追加した列だけを選んで削除します。

```sql
ALTER TABLE sensor_log DROP COLUMN (quality);
ALTER TABLE product_master DROP COLUMN (stock_qty);
ALTER TABLE sensor_log DROP COLUMN (channels);
ALTER TABLE sensor_tag METADATA DROP COLUMN (limits);
```

### RENAME COLUMN {#rename-column}

```text
alter_table_column_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME COLUMN' old_column_name 'TO' new_column_name
```

```sql
ALTER TABLE sensor_log RENAME COLUMN status TO device_status;
ALTER TABLE product_master RENAME COLUMN name TO product_name;
```

### MODIFY COLUMN {#modify-column}

```text
alter_table_modify_stmt ::=
    'ALTER TABLE' table_name 'MODIFY COLUMN'
    ( '(' column_name 'VARCHAR' '(' new_size ')' ')'
    | column_name ( 'NOT NULL' [ 'CHECK' | 'NOCHECK' ] | 'NULL'
                  | 'SET' 'MINMAX_CACHE_SIZE' '=' value ) )
```

次の長さ拡張と MINMAX の例は、LOG テーブルを対象にします。既存 VARCHAR の長さは拡張できますが、縮小や他の型から VARCHAR への変換はできません。
LOG の新しい長さは最大 32,767 バイトです。
MINMAX_CACHE_SIZE は、LOG のサポートされる固定長列に適用し、VARCHAR・TEXT などの可変長列には適用できません。

LOG でオプションなしの NOT NULL は既存行も検査します。
NOCHECK はその検査を省略するだけで、既存 NULL を埋めるオプションではありません。
NULL はその制約を解除します。
TAG にはこの範囲を一括で適用せず、[TAG 列の変更](/ja/dbms-v2/tables/tag/create-alter-drop/)の別の制約を確認してください。
TRANSACTION テーブルは `MODIFY COLUMN` をサポートしていません。

```sql
-- VARCHARの長さ拡張（縮小は不可）
ALTER TABLE sensor_log MODIFY COLUMN (name VARCHAR(128));

-- NOT NULLの追加
ALTER TABLE sensor_log MODIFY COLUMN id NOT NULL;

-- NOT NULLの解除
ALTER TABLE sensor_log MODIFY COLUMN id NULL;

-- MINMAX_CACHE_SIZEの変更
ALTER TABLE sensor_log MODIFY COLUMN id SET MINMAX_CACHE_SIZE = 10240;
```

### RENAME TO {#rename-to}

```text
alter_table_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME TO' new_name
```

```sql
-- TRANSACTIONテーブルでサポート
ALTER TABLE product_master RENAME TO product_catalog;
```

### ADD / DROP RETENTION {#add--drop-retention}

Retention の適用・解除構文は、[RETENTION 構文](/ja/dbms-v2/sql/syntax/retention-syntax/)を参照してください。

---

## TRUNCATE TABLE {#truncate-table}

{{< sql_syntax name="truncate" >}}

```text
truncate_table_stmt ::= 'TRUNCATE TABLE' table_name
```

すべての行を削除してテーブル定義を残します。別セッションがテーブルを検索中だとエラーになる場合があります。9.0 の TRANSACTION テーブルで削除を取り消す可能性があるときは、トランザクション内で[DELETE](/ja/dbms-v2/sql/syntax/dml-syntax/#delete)を使います。

```sql
TRUNCATE TABLE sensor_log;
```

---

## CREATE INDEX {#create-index}

インデックスタイプ、テーブル別のサポート範囲、JSON パス、属性は、[INDEX 構文](/ja/dbms-v2/sql/syntax/index-syntax/)を参照してください。

---

## DROP INDEX {#drop-index}

削除構文と制約は、[INDEX 構文](/ja/dbms-v2/sql/syntax/index-syntax/#drop-index)を参照してください。

---

## CREATE TABLESPACE {#create-tablespace}

```text
create_tablespace_stmt ::=
    'CREATE TABLESPACE' tablespace_name 'DATADISK' datadisk_list

datadisk_list ::= data_disk ( ',' data_disk )*

data_disk ::= disk_name
    '(' 'DISK_PATH' '=' '"' path '"'
        [ ',' 'PARALLEL_IO' '=' number ]
    ')'
```

```sql
-- 単一ディスクのテーブルスペース
CREATE TABLESPACE tbs1 DATADISK disk1 (DISK_PATH="tbs1_disk1");

-- 並列I/O設定
CREATE TABLESPACE tbs2 DATADISK disk1 (DISK_PATH="tbs2_disk1", PARALLEL_IO = 5);

-- 複数ディスク
CREATE TABLESPACE tbs3
  DATADISK disk1 (DISK_PATH="tbs3_d1", PARALLEL_IO = 10),
           disk2 (DISK_PATH="tbs3_d2"),
           disk3 (DISK_PATH="tbs3_d3");
```

---

## DROP TABLESPACE {#drop-tablespace}

```text
drop_tablespace_stmt ::= 'DROP TABLESPACE' tablespace_name
```

```sql
DROP TABLESPACE tbs1;
```

テーブルスペースに作成されたオブジェクトがある場合は、削除できません。

---

## CREATE ROLLUP {#create-rollup}

基本・条件付き・Custom ROLLUP の構文は、[ROLLUP 構文](/ja/dbms-v2/sql/syntax/rollup-syntax/)を参照してください。

---

## DROP ROLLUP {#drop-rollup}

削除構文は、[ROLLUP 構文](/ja/dbms-v2/sql/syntax/rollup-syntax/#drop-rollup)を参照してください。

---

## ALTER ROLLUP {#alter-rollup}

開始・停止・強制実行・周期変更は、[ROLLUP 構文](/ja/dbms-v2/sql/syntax/rollup-syntax/#alter-rollup)を参照してください。

---

## CREATE RETENTION {#create-retention}

作成構文とテーブルへの適用は、[RETENTION 構文](/ja/dbms-v2/sql/syntax/retention-syntax/)を参照してください。

---

## DROP RETENTION {#drop-retention}

削除構文と解除順序は、[RETENTION 構文](/ja/dbms-v2/sql/syntax/retention-syntax/#drop-retention)を参照してください。

---

<a id="ddl-concurrency"></a>

## DDL の同時実行性とロック {#ddl-concurrency-and-locks}

Machbase 8.7.0 Standard Edition は、独立したオブジェクトの DDL をオブジェクト単位で調整します。したがって、同じデータベースで異なる名前の LOG、TAG、VOLATILE、LOOKUP、TRANSACTION テーブルを作成・変更する DDL は、同時に進行できます。

| Edition | 独立オブジェクトの DDL | 競合範囲 | 競合時の待機設定 |
|---------|-----------------|-----------|-------------------|
| Standard | 同時に進行可能 | 同じオブジェクトと直接関連するオブジェクト | `DDL_LOCK_TIMEOUT` |
| Cluster | 既存ポリシーに従って直列化 | カタログ範囲 | `DDL_LOCK_TIMEOUT` は提供しない |

独立したオブジェクトの DDL が同時に開始しても、メタデータ処理やストレージ I/O などの共通処理を共有する場合があります。そのため、クライアント数に比例したスループット向上や、すべての DDL の同時完了は保証しません。

### 競合するオブジェクト {#conflicting-objects}

| 同時実行の状況 | 動作 |
|----------------|------|
| 名前が異なる独立テーブル | テーブルタイプに関係なく同時に進行可能 |
| 同じオブジェクトまたは同じ名前のオブジェクト | 1 つの DDL だけを進め、他の DDL は待機またはエラー |
| テーブルの変更・削除 DDL と、そのテーブルのインデックス DDL | 関連するオブジェクトとして処理 |
| ビュー DDL と、ビューが参照するテーブルの変更・削除 DDL | 関連するオブジェクトとして処理 |
| TAG テーブルの変更・削除 DDL と、その ROLLUP または Retention の DDL | 関連するオブジェクトとして処理 |
| `DROP VIEW`、`CREATE OR REPLACE VIEW`、システム範囲の DDL | より広い範囲で直列化される場合がある |

テーブルの種類が異なっても、同じ名前のテーブルは 1 つの名前空間を共有します。例えば同名の LOG テーブルと TAG テーブルを同時に作成しようとすると、どちらか一方だけが作成されます。

### DDL ロックの待機時間 {#ddl-lock-wait-time}

Standard Edition では、`DDL_LOCK_TIMEOUT` で競合する DDL ロックの待機時間を秒単位で設定します。

| 値 | 動作 |
|---:|------|
| `0` | 待機せず直ちに `ERR-02031: Resource busy (<object>)` を返す |
| 正数 | 指定時間まで待機し、ロックを取得できなければ `ERR-02031` を返す |

エラーメッセージの括弧内には、代表的な競合オブジェクトが表示されます。広い範囲で競合した DDL は、オブジェクト名の代わりに `DDL` と表示される場合があります。

デフォルトは `0`、設定範囲は `0`～`1000000` です。現在のセッションの値を変更するには、次の文を実行します。

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;
```

1 つの DDL で複数のロック段階を経ても、段階ごとに待ち時間がリセットされることはありません。ロック取得後にオブジェクトと依存関係を再確認するため、先行する DDL の結果によっては `already exists`、`table not found` などの一般的な SQL エラーが返ることがあります。

`DDL_LOCK_TIMEOUT` が制限するのは DDL ロックを待つ時間だけで、SQL 全体の実行時間には適用されません。実行中の DDL は開始時の値を引き続き使い、`ALTER SESSION` で変更した値は次の DDL から適用されます。8.7.0 でこの設定が追加された際、コミット方式は変わりませんでした。9.0 の[先行コミット](#ddl-and-prior-commits)はロック待ちの設定とは別の動作です。

| 設定 | 単位 | 制限対象 |
|------|------|-----------|
| `DDL_LOCK_TIMEOUT` | 秒 | Standard Edition の DDL ロック待機 |
| `SESSION_QUERY_TIMEOUT_SEC` / `QUERY_TIMEOUT` | 秒 | クエリ実行と応答待機 |
| `TRANSACTION_BUSY_TIMEOUT_MS` | ms | {{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7 で再試行可能な TRANSACTION 書き込み競合の待機時間です。|

---

## 関連文書 {#related-documentation}

- [テーブルタイプ](/ja/dbms-v2/schema-design/) - LOG、TAG、LOOKUP、VOLATILE、TRANSACTION の特性と使用ガイド
- [TAG テーブルの ROLLUP](/ja/dbms-v2/tables/rollup/create-delete-rollup/) - ROLLUP の作成と運用ガイド
- [GRANT/REVOKE](/ja/dbms-v2/sql/syntax/user-auth-syntax/#grant-revoke) - DDL 実行に必要な権限の付与
- [ALTER SESSION](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-session) - 現在のセッションの DDL ロック待機時間の設定
- [スキーマ変更チェックリスト](/ja/dbms-v2/operations/admin/checklist-schema-alter/) - 運用中の DDL 実行と競合対応

## DDL と先行コミット {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

CREATE、ALTER、DROP、TRUNCATE に加えて、索引、ビュー、アカウント、GRANT、REVOKE、データベース、表領域、対応する ROLLUP と RETENTION の DDL
も先にコミットします。TRANSACTION の DELETE はロールバックできますが TRUNCATE は確定します。

[コミット結果の確認](/ja/dbms-v2/tables/transaction/transaction/#ddl90)

## 日付と時刻の既定値 {#date-and-time-defaults}

{{< dbms_since "v9.0.0" >}}

| 型 | DEFAULT の例 |
|---|---|
| BOOLEAN | `TRUE`, `FALSE` |
| DATE | `CURRENT_DATE`, `UTC_DATE()` |
| TIME | `LOCALTIME`, `UTC_TIME(3)` |
| DATETIME | `CURRENT_TIMESTAMP`, `NOW()` |
| TIMESTAMP WITHOUT TIME ZONE | `LOCALTIMESTAMP`, `UTC_TIMESTAMP()` |

既定値を使う列は INSERT の一覧から省略します。NULL 許容列の明示的な NULL はそのまま残ります。タイムゾーンなしの TIMESTAMP
に定数の既定値は指定できません。[例](/ja/dbms-v2/schema-design/schema-objects-definition/#schedule)

## DDL の準備と実行 {#preparing-and-executing-ddl}

{{< dbms_version_status "changed" "v9.0.0" >}}

`SQLPrepare` と `MachPrepare` はコミットしません。オブジェクトと権限の検査は実行時まで保留される場合があります。準備時にトランザクション外でも BEGIN 内での `SQLExecute`、`MachExecute`、直接実行には先行コミットが適用されます。

ALTER SESSION、ALTER
SYSTEM、EXPLAIN、バックアップ、復元、MOUNT、UMOUNT、索引完了待ちとトランザクション制御はこの規則の対象外です。各コマンドの実行条件とエディション制限に従います。

[段階別の復旧](/ja/dbms-v2/tables/transaction/transaction/#ddl-outcome)

### 既存行と新規行の現在時刻 {#clock-defaults-for-existing-and-new-rows}

Standard Edition の空の実習用データベースで実行します。最初の行はすべての既定値を使い、2 番目の行は `created_at` に NULL を明示します。同じトランザクション内で結果を比較してください。`DEFAULT SYSDATE` も使用できます。`STATEMENT_TIMESTAMP()`、`CLOCK_TIMESTAMP()`、任意の算術式は動的な既定値に指定できません。

```sql
CREATE TRANSACTION TABLE MB90_audit_clock (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP(3),
    local_day DATE DEFAULT CURRENT_DATE,
    local_tm TIME(6) DEFAULT LOCALTIME(6)
);
BEGIN;
INSERT INTO MB90_audit_clock(id) VALUES (1);
INSERT INTO MB90_audit_clock(id, created_at) VALUES (2, NULL);
SELECT id, created_at = CURRENT_TIMESTAMP(3) AS same_ts,
       local_day = CURRENT_DATE AS same_day,
       local_tm = LOCALTIME(6) AS same_tm
FROM MB90_audit_clock ORDER BY id;
COMMIT;
```

| ID | SAME_TS | SAME_DAY | SAME_TM | 理由 |
|---:|---|---|---|---|
| 1 | 真 | 真 | 真 | 省略した列は同じ基準時刻から計算 |
| 2 | NULL | 真 | 真 | `created_at` に NULL を明示 |

次は、1 回の `INSERT ... SELECT` で 2 行の既定時刻を比較する別の実習です。

```sql
CREATE TRANSACTION TABLE MB90_ck45 (
    id INTEGER PRIMARY KEY, ts DATETIME DEFAULT NOW()
);
INSERT INTO MB90_ck45(id) SELECT 1 UNION ALL SELECT 2;
SELECT COUNT(*), COUNT(DISTINCT ts) FROM MB90_ck45;
DROP TABLE MB90_ck45;
```

INSERT SELECT は 2 行で時刻は 1 種類です。別々の Execute で同じ基準時刻を使うには明示的なトランザクションを使います。

```sql
ALTER TABLE MB90_audit_clock ADD COLUMN (
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_audit_clock(id) VALUES (3);
SELECT id, created_at, updated_at FROM MB90_audit_clock ORDER BY id;
SELECT c.name, c.default_clock
FROM M$SYS_COLUMNS c, M$SYS_TABLES t
WHERE t.id = c.table_id AND t.database_id = c.database_id
  AND t.name = 'MB90_AUDIT_CLOCK' AND c.default_clock IS NOT NULL
ORDER BY c.id;
DROP TABLE MB90_audit_clock;
```

既存の 2 行には ALTER 時の値が一度だけ保存されます。3 番目の行は INSERT 時の値です。再起動や UPDATE で再計算されることはありません。`M$SYS_COLUMNS.DEFAULT_CLOCK` で既定式の名前と精度を確認できます。
