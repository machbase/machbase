---
type: dbms
title: INSERT・UPDATE・DELETE
weight: 120
toc: true
description: テーブルの種類に合わせて入力・変更の文を選び、処理した行数と元のデータが残るかを確認します。
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/
---

{{< dbms_since >}}

**データ操作言語**（DML）はテーブルの行を追加・変更・削除する SQL です。機器の新規登録には `INSERT`、状態の変更には `UPDATE`、保存期間を過ぎた記録の削除には `DELETE` を使います。

装置 1 台の状態変更、センサー値の区間補正、古いログの削除では必要な条件が異なります。最初に対象のテーブルの種類と列を確認してください。

- 装置 1 台の登録には[INSERT](#insert-into)を使い、すでに同じキーがあれば[重複キーの処理](#on-duplicate-key-update)を確認します。
- 複数行をまとめて入れる前に[入力エラーを検査](#validation-and-name-mapping)できます。
- [UPDATE](#update)と[DELETE](#delete)は実行前に同じ範囲を検索し、実行後に[処理行数](#dml-update-delete-affected-rows)と実際の値の両方を確認します。

## テーブルタイプ別の DML 対応 {#dml-support-by-table-type}

| 構文 | LOG | TAG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| INSERT | O | O | O | O | O |
| INSERT SELECT | O | O | O | O | O |
| UPDATE | - | O（タグ・軸条件またはメタデータ） | O（一般条件式） | O（PK 条件） | O |
| DELETE | O（保持条件・全件） | O（時間・名前条件） | O（一般条件式・全件） | O（PK 条件） | O |
| DELETE WHERE | - | O（タグ・軸条件） | O（一般条件式） | O（主キー一致） | O |
| TRUNCATE | O | - | - | - | O |

> LOG テーブルの UPDATE は未サポートです。データ更新が必要なら、LOOKUP または VOLATILE を使用するか、TRANSACTION テーブルを選択してください。

---

## INSERT INTO {#insert-into}

{{< sql_syntax name="insert" >}}

```text
insert_stmt ::=
    'INSERT INTO' table_name
    [ 'METADATA' ]
    [ '(' insert_column_list ')' ]
    'VALUES' '(' value_list ')'
    [ 'ON DUPLICATE KEY UPDATE' [ 'SET' set_list ] ]

insert_column_list ::= insert_target ( ',' insert_target )*
insert_target      ::= column_name | array_column_name '[' position ']'
value_list         ::= value ( ',' value )*
set_list           ::= column_name '=' value ( ',' column_name '=' value )*
```

列リストを指定したら、値も同じ順番で指定します。省略した列には既定値か[自動採番値](/ja/dbms/sql/syntax/auto-increment-syntax/)が適用されます。両方ともなければ NULL が入り、`NOT NULL` 制約に違反すると入力は失敗します。LOG の `_ARRIVAL_TIME` を省略するとサーバーが設定します。`METADATA` を付けると TAG の属性情報を入力します。

[テーブル定義の例](/ja/dbms/sql/syntax/ddl-syntax/#examples)にある `sensor_log` と `sensors` を使います。

```sql
-- 基本の挿入
INSERT INTO sensor_log VALUES (1, 'sensor-01', 23.5, 'OK');

-- 列を指定して挿入
INSERT INTO sensor_log (name, value) VALUES ('sensor-01', 23.5);

-- TAGテーブルのメタデータ挿入
INSERT INTO sensors METADATA (name, location, unit)
VALUES ('sensor-01', 'building-A', 'celsius');
```

<a id="array-element-target"></a>

### 配列の一部の位置だけに入力する {#insert-values-at-selected-array-positions}

Machbase DBMS 9.0 では `INSERT ... VALUES` の列リストに数値 `ARRAY` の位置を指定できます。位置は 0 から数えます。以下は最初と 4 番目の値だけが分かっている場合の例です。

```sql
CREATE LOG TABLE array_input (
    id INTEGER,
    channels INT32[4]
);

INSERT INTO array_input (id, channels[0], channels[3])
VALUES (1, 10, 40);
```

保存される値は `[10,null,null,40]` です。`channels[1]` と `channels[2]` はどちらも NULL ですが、配列自体は存在します。

同じ配列を `channels` と `channels[0]` の両方で指定したり、同じ位置を 2 回指定したりはできません。配列以外の列や範囲外の位置も使えません。`INSERT ... SELECT` と `UPDATE SET` では対象列名の後に位置を指定できません。

他の配列入力方法は[数値 ARRAY 型](/ja/dbms/sql/types/array/)および[スパース ARRAY と列を選択する Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

### ON DUPLICATE KEY UPDATE {#on-duplicate-key-update}

`INSERT ... VALUES` でキーが重複した場合、既存の行を更新します。`INSERT ... SELECT` とは組み合わせられません。

| テーブルタイプ | 重複の判定基準 | サポート範囲 |
|---|---|---|
| TRANSACTION | PRIMARY KEY、単一・複合 UNIQUE INDEX | Standard Edition |
| LOOKUP | PRIMARY KEY | サポート |
| VOLATILE | PRIMARY KEY | サポート |
| TAG METADATA | タグ名の主キー | サポート |
| TAG の生データ、LOG | - | 未対応 |

`SET` を省略すると、キー以外の列に INSERT の入力値を反映します。`SET` がある場合はキーが一致した既存行を基に右辺の式を評価します。LOOKUP、VOLATILE、TRANSACTION では主キー自体を更新できません。TAG METADATA のタグ名とシステム管理列には[TAG メタデータの変更規則](/ja/dbms/tables/tag/tag-metadata/)が適用されます。

```sql
-- dev-001が登録済みならstatusだけを変更し、既存のipは維持
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.1', 'ONLINE')
ON DUPLICATE KEY UPDATE SET status = 'ONLINE';

-- 2つ目の文でdev-001のipとstatusを両方更新
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.2', 'ONLINE')
ON DUPLICATE KEY UPDATE;
```

空の `devices` で 2 文を順に実行すると `dev-001` の 1 行だけが残り、`ip` は `192.168.1.2`、`status` は `ONLINE` になります。

重複を判定するキーがないテーブルでこの構文を使う場合、キーを変更する場合、`VALUES(col)` や `EXCLUDED.col` といった式を使う場合はエラーになります。TRANSACTION の UNIQUE 競合例は[TRANSACTION の upsert](/ja/dbms/tables/transaction/insert-on-duplicate-key-update/)を参照してください。

---

## INSERT SELECT {#insert-select}

### ロード前の検証と名前による対応付け {#validation-and-name-mapping}

{{< sql_syntax name="insert-select" >}}

{{< dbms_since "v9.0.0" >}}

Standard Edition では先頭に `VALIDATE` を付けて SELECT 結果を検証します。名前で対応付けるには SELECT の前に `BY NAME` を置きます。
`ON ERROR IGNORE` は拒否行を記録して正常行を挿入します。
`INSERT ... VALUES` には適用できません。

```text
[VALIDATE] INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
[with_clause] select_stmt
[ON ERROR STOP | ON ERROR IGNORE]
```

[実習で拒否された行を調べる](/ja/dbms/ingestion/validate-load/)・[エラーの原因と再入力](/ja/dbms/files/read/troubleshooting/#load-errors)

[VALIDATE](/ja/dbms/sql/syntax/validate/) · [BY NAME](/ja/dbms/sql/syntax/validate/#mapping) · [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from)

### 基本構文 {#basic-syntax}

```text
insert_select_stmt ::=
    'INSERT INTO' table_name [ 'METADATA' ]
    [ '(' column_list ')' ]
    [ with_clause ]
    select_stmt
```

SELECT 結果をテーブルに挿入します。
Standard Edition では、対象テーブルと列リストの後に `WITH` 句を置けます。文頭の `WITH ... INSERT INTO ...` 形式はサポートしていません。

以下の 3 つは**それぞれ空の対象に適用する別の方法**です。`sensor_log_copy` は `sensor_log` と同じ列を持つ LOG テーブルです。3 文を続けて実行すると同じ行が複数回入り、最初の文で生成した時刻のために 2 回目のコピーで時刻が逆転することがあります。

```sql
-- クエリ結果を別のテーブルへコピー
INSERT INTO sensor_log_copy SELECT * FROM sensor_log;

-- _arrival_timeを明示して挿入（時間順序の保証が必要）
INSERT INTO sensor_log_copy (_arrival_time, id, name, value)
SELECT _arrival_time, id, name, value FROM sensor_log ORDER BY _arrival_time;

-- CTE結果の挿入
INSERT INTO sensor_log_copy (id, name, value)
WITH filtered AS (
    SELECT id, name, value
    FROM sensor_log
    WHERE value >= 80
)
SELECT id, name, value FROM filtered;
```

コピー後に行数と時刻を照合するときは、以下の点を確認してください。

- `_ARRIVAL_TIME` を明示しなければ、INSERT 実行時点の時刻が自動入力されます。
- LOG の明示時刻のコピーは、空の対象に昇順で入力し、他の入力処理と分離してください。対象により新しい時刻があれば、元データをソートしていても時刻逆転になります。デフォルトの `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1` では逆転値を直前の保存時刻+1ns に補正し、0 では拒否します。したがって、明示入力は元の時刻の保持を無条件に保証しません。
- 通常の入力では、VARCHAR の長さを超えた値が切り詰められて保存される場合があります。9.0 で `VALIDATE` や `ON ERROR IGNORE` を使うと該当行が `VALUE_TOO_LONG` として報告されます。例えば `VARCHAR(2)` に `OK` と `ERR` をコピーすると、通常の入力では `OK` と `ER` が保存されます。同じ入力を `VALIDATE INSERT` で検証すると 2 行中 1 行が正常、1 行が拒否されます。実際の保存行数は 0 です。保存前に UTF-8 のバイト数を確認してください。
- LOG/TAG への入力は、TRANSACTION テーブルのトランザクションの ROLLBACK 対象ではありません。

---

## UPDATE {#update}

{{< sql_syntax name="update" >}}

TRANSACTION の通常の UPDATE では主キーを変更できます。新しいキーにも非 NULL と一意性の制約が適用されます。

```text
update_stmt ::=
    'UPDATE' table_name 'SET' update_expr_list [ 'WHERE' predicate ]
  | 'UPDATE' table_name 'METADATA SET' update_expr_list 'WHERE' predicate

update_expr_list ::= column_name '=' value ( ',' column_name '=' value )*
```

| テーブル | UPDATE の条件 |
|---|---|
| TRANSACTION | `WHERE` を省略すると全行を変更 |
| [LOOKUP](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) | 主キーまたは一般の条件式が必要 |
| VOLATILE | 主キーの一致条件が必要 |
| [TAG の生データ](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) | タグ選択条件と時間軸条件の両方を指定 |
| TAG メタデータ | `METADATA` と `WHERE` の両方を明示 |

最後の例の `site` は拠点を区別する文字列型の列です。[基本例](/ja/dbms/sql/syntax/ddl-syntax/#examples)の `devices` にこの列がなければ最初の 2 文だけを使います。

```sql
-- LOOKUPテーブルのレコード更新
UPDATE devices SET status = 'OFFLINE' WHERE device_id = 'dev-001';

-- 複数列を同時に更新
UPDATE devices SET ip = '10.0.0.1', status = 'ONLINE' WHERE device_id = 'dev-002';

-- LOOKUPの一般条件式で複数行を更新
UPDATE devices SET status = 'OFFLINE' WHERE site = 'SEOUL' AND status = 'READY';

```

### TAG data UPDATE {#tag-data-update}

以下の `sensors` では、測定値 `value` と状態コード `status` は**データ列**です。タグと BASETIME の条件を両方指定して更新します。作成済みのロールアップにも反映する場合は[該当区間を再集計](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)してください。

```sql
UPDATE sensors
   SET value = 101,
       status = 1
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

`name`（PRIMARY KEY）、`time`（BASETIME）、メタデータ列は、データ UPDATE の SET 対象ではありません。

### UPDATE METADATA（TAG テーブル） {#update-metadata-tag-tables}

この例では `status` が**メタデータ列**です。先ほどの状態コードの例とは異なるテーブル定義を使います。タグごとの属性だけを変更するときは `UPDATE ... METADATA` を使います。

```sql
-- メタデータ条件で複数行を更新
UPDATE sensors METADATA
   SET status = 'DONE'
 WHERE status = 'READY';

-- タグ名を基準に更新
UPDATE sensors METADATA
   SET location = 'building-B'
 WHERE name = 'sensor-01';
```

---

## DELETE {#delete}

{{< sql_syntax name="delete" >}}

```text
-- LOGテーブルの削除（時間・行数基準）
delete_stmt ::=
    'DELETE FROM' table_name
    [ 'OLDEST' number 'ROWS'
    | 'EXCEPT' number ( 'ROWS' | time_unit )
    | 'BEFORE' datetime_expression ]
    [ 'WAIT' | 'NO WAIT' ]

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

LOG では最も古い行から連続して削除します。任意の位置の行だけを選んで削除することはできません。

> **削除例は 1 つだけ選んでください。** 最初の文はテーブルの全行を削除します。
> 本番データでは復旧用のコピーを確保し、同じ削除範囲を事前に検索してから実行してください。

現在の LOG の `BEFORE t` は、`_arrival_time <= t` の行を削除します。名前だけで境界を除外すると考えがちなため、事前検索にも同じ比較条件を使用してください。
`EXCEPT n DAY` などの期間は、最後の入力時刻ではなくサーバーの現在時刻を基準に計算します。一般のユーザー定義 DATETIME 列の値は、この削除の基準ではありません。実際の前後の結果は、[LOG の保持期間に基づく削除](/ja/dbms/tables/log/operations-lifecycle/)で確認できます。

```sql
-- 全データの削除
DELETE FROM sensor_log;

-- 最も古いN件を削除
DELETE FROM sensor_log OLDEST 1000 ROWS;

-- 最新のN件以外をすべて削除
DELETE FROM sensor_log EXCEPT 10000 ROWS;

-- 直近N日間のデータ以外をすべて削除
DELETE FROM sensor_log EXCEPT 7 DAY;

-- 特定時刻までのデータを削除（境界時刻を含む）
DELETE FROM sensor_log BEFORE TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

**9.0 の削除境界の検査**

`DELETE ... BEFORE` の境界が NULL または負数なら `ERR-02040` が発生し、行は削除されません。数値型の NULL と BASEDISTANCE の距離も同様です。
旧ビルドでは NULL 境界で全行が削除される場合がありました。自動削除では境界値がなければ SQL を送信せず、事前に対象件数を確認します。

### DELETE WHERE（LOOKUP/VOLATILE テーブル） {#delete-where-lookup-volatile-tables}

```text
delete_where_stmt ::=
    'DELETE FROM' table_name 'WHERE' predicate
```

LOOKUP では主キーまたは一般の条件式を、VOLATILE では主キーの一致条件を使用します。[LOOKUP の条件付き削除](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)で `WHERE` を省略すると全行が削除されます。以下の 2 番目の例は `site` 列がある場合です。

```sql
DELETE FROM devices WHERE device_id = 'dev-001';

-- LOOKUPの一般条件式で複数行を削除
DELETE FROM devices WHERE status = 'EXPIRED' OR site = 'RETIRED';

-- LOOKUPの全件削除
DELETE FROM devices;
```

### DELETE（TAG テーブル） {#delete-tag-tables}

```text
-- TAGテーブル: 名前または時間条件で削除
delete_from_tag_where_stmt ::=
    'DELETE FROM' table_name [ 'ROLLUP' ]
    'WHERE' predicate
    -- predicate: tag_name条件、tag_time条件、または両方のAND結合
```

時刻条件には `=`、`<`、`<=`、`BETWEEN` を使えます。名前だけを指定すると該当タグの全期間、時刻だけを指定すると全タグの該当期間が対象です。集計データを削除するには `ROLLUP` を付けます。これには関連付けた[ROLLUP](/ja/dbms/sql/syntax/rollup-syntax/)が必要です。該当する集計がなければ `ERR-02684` が発生します。元データを削除しないよう、安易に `ROLLUP` を外して実行しないでください。

```sql
-- TAG名を基準に削除
DELETE FROM tag WHERE name = 'sensor-01';

-- TAG名 + 時刻を基準に削除
DELETE FROM tag WHERE name = 'sensor-01' AND time < TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- 時間条件だけで削除
DELETE FROM tag WHERE time <= TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- ROLLUPデータの削除
DELETE FROM tag ROLLUP WHERE name = 'sensor-01';
DELETE FROM tag ROLLUP WHERE time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-02-01','YYYY-MM-DD');
```

### DELETE FROM TAG METADATA {#delete-from-tag-metadata}

```text
DELETE FROM table_name METADATA [ WHERE predicate ]
```

TAG テーブルのメタデータ行を削除します。`WHERE` を省略すると全メタデータが対象です。実データがあるタグのメタデータは削除できません。2 つ目の文は `status` がメタデータ列のテーブルだけで使います。

```sql
DELETE FROM sensors METADATA WHERE name = 'sensor-01';
DELETE FROM sensors METADATA WHERE status = 'STOP';
DELETE FROM sensors METADATA;  -- 全メタデータを削除（実データがないタグのみ）
```

---

<a id="dml-update-delete-affected-rows"></a>

## UPDATE/DELETE の影響行数 {#update-delete-affected-rows}

`UPDATE` や `DELETE` を実行したクライアントは、その文の処理行数（affected rows）を取得できます。直接実行とプリペアドステートメントに同じ規則が適用されます。

`UPDATE` は `WHERE` 条件に一致した行数を返します。既存の値と同じ値を再設定しても、条件に合う行は処理行数に含まれます。`WHERE` 句を省略できるテーブルで省略した場合は、対象の全行が一致したものとして数えます。

`DELETE` は、条件に一致して実際に削除された行数を返します。同じ `DELETE` を繰り返すと、初回に行が削除されているため、次の実行は `0` を返します。

```sql
CREATE LOOKUP TABLE device_state (
    id INTEGER PRIMARY KEY,
    value INTEGER
);

INSERT INTO device_state VALUES (1, 10);
INSERT INTO device_state VALUES (2, 10);

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated.

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated. （同じ値で繰り返しUPDATE）

UPDATE device_state SET value = 20 WHERE id = 999;
-- No row updated.

DELETE FROM device_state WHERE id = 1;
-- 1 row(s) deleted.

DELETE FROM device_state WHERE id = 1;
-- No row deleted.
```

最初と 2 番目の UPDATE はいずれも 2 行です。3 番目は一致する行がなく `No row updated.` が返ります。同じ DELETE を 2 回実行した結果は、順に 1 行、0 行です。

トランザクション内で返された影響行数は、各文の実行時点の結果です。後で `ROLLBACK` しても、すでに返された影響行数の意味は変わりません。

---

## 関連文書 {#related-documentation}

- [DDL 構文リファレンス](/ja/dbms/sql/syntax/ddl-syntax/) - テーブルの作成とスキーマ変更
- [SELECT 構文リファレンス](/ja/dbms/sql/syntax/select-syntax/) - データ検索
- [WITH / CTE 構文](/ja/dbms/sql/syntax/cte-syntax/) - CTE を使用する INSERT SELECT
- [TAG DATA の UPDATE](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) — タグデータの補正
- [TAG DATA UPDATE の WHERE/SET 制約](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/) — 許可される条件と対象列
- [LOOKUP の条件付き UPDATE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)で一般条件式による更新を確認
- [LOOKUP の条件付き DELETE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)で一般条件式による削除を確認
- [LOAD DATA INFILE](/ja/dbms/sql/syntax/load-data-infile-syntax/) - CSV ファイルの一括取り込み

## 既定値と NULL の入力 {#defaults-and-null-inputs}

{{< dbms_since "v9.0.0" >}}

既定値を適用するには INSERT の対象からその列を省略します。NULL を許容する通常の列に NULL を明示すると NULL が保存されます。`AUTO_INCREMENT` 列には新しい番号が付きます。BOOLEAN には整数 0 と 1 も入力できます。

[入力例](/ja/dbms/schema-design/schema-objects-definition/#schedule)
