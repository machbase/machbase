---
type: dbms
title: TAG メタデータの取得と変更
weight: 100
toc: true
description: 測定値と現在の属性を区別し、タグごとに位置、変更時刻、JSON パス、数値配列を管理します。
nextstep: tables/tag/tagmetaimport
aliases:
  - /dbms/tag-table-usage/tag-metadata/
  - /dbms-9.0/tag-table-usage/tag-metadata/
---

{{< dbms_since >}}

温度計を 1 階から 2 階へ移しました。`METADATA` で場所を 2 階に変更すると、昨日の計測履歴を通常の TAG クエリで読み直したときにも新しい場所が表示されます。
測定当時の場所が必要なら、観測行に記録するか、有効期間付きの履歴を別に管理してください。

<a id="original-85-tag-metadata"></a>

## TAG メタデータ {#tag-metadata}

### 概要 {#overview}

| 知りたい内容 | 照会または変更する場所 |
|---|---|
| 未測定のセンサーも含めた登録一覧 | [METADATA クエリ](#metadata-query-tag)で名前ごとに 1 行を確認 |
| 測定値と現在の場所 | 通常の TAG クエリで観測ごとに現在の属性を確認 |
| 登録した属性が最後に変わった時刻 | `_LAST_UPDATE_TIME` を明示し、センサーの測定時刻と区別 |
| 既定値付き数値配列の追加結果 | [ARRAY の追加と削除](#meta-array-default)で既存のタグと新しいタグを比較 |
| JSON 機器情報内の所有者とパス | [JSON メタデータ](#metadata-design-json)でパスの照会、インデックス、部分更新を確認 |
| 登録済みセンサーの場所変更または登録解除 | [属性の更新](#meta-update)と[削除条件](#meta-delete)を確認 |

基本の実習では `ch5_meta` を使い、JSON 文書と総合実習では別のテーブルを作成します。一般形 `TAG METADATA` の `TAG` を実際のテーブル名に置き換えてください。
設備一覧が CSV なら [tagmetaimport](/ja/dbms/tables/tag/tagmetaimport/) で一括登録できます。

### メタデータ列の定義 {#define-metadata-columns}

メタデータ列は`CREATE TAG TABLE`の`METADATA (...)`句で定義します。

```sql
CREATE TAG TABLE ch5_meta (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    location VARCHAR(100),
    status VARCHAR(20),
    srcip IPV4
);
```

メタデータ列はタグ名ごとに 1 行だけ保存されます。

<a id="meta-array-default"></a>

### ARRAY メタデータ列の追加と削除 {#add-and-drop-array-metadata-columns}

Standard Edition では、既存 TAG テーブルの METADATA 領域に数値 ARRAY 列を追加・削除できます。

```sql
INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_OLD', TO_DATE('2026-09-05 00:00:00'), 10.0);

ALTER TABLE ch5_meta METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_NEW', TO_DATE('2026-09-05 00:00:01'), 20.0);

SELECT name, limits
  FROM ch5_meta METADATA
 ORDER BY name;
```

前の `ALTER TABLE … METADATA ADD COLUMN` まで成功した場合だけこの節に進んでください。`ERR-02056` とともに `LIMITS` が見つからないと表示されたら、まず列が追加されたかを確認します。
該当列がない場合は次のインデックスの失敗例も同じ理由で拒否され、比較できません。

どちらのセンサーにも `limits` の値を直接入力していません。登録したタイミングによって値が異なります。

| タグ | 登録した時点 | `limits` の取得結果 |
|---|---|---|
| `TEMP_OLD` | 列を追加する前 | 指定した既定値 `[0.0000, NULL]`。1 番目の要素は 0、2 番目は NULL |
| `TEMP_NEW` | 列の追加後に最初の測定値を入力 | 自動登録時は既定値が適用されず、配列全体が NULL |

列の追加時に既定値を省略すると、既存のタグでも配列全体が NULL になります。通常の TAG クエリでは配列型の列名を指定するか `SELECT *` で読み込めます。
配列型のメタデータ列にはインデックスが自動作成されず、明示的に作成することもできません。

```sql
-- 非対応のためエラーを返します。
CREATE INDEX idx_sensor_limits ON ch5_meta METADATA(limits);
```

列を削除する場合も`METADATA`を指定します。

```sql
ALTER TABLE ch5_meta METADATA DROP COLUMN (limits);
```

TAG DATA の通常の ARRAY 列は`CREATE TAG TABLE`で宣言できますが、ALTER では追加できません。サポートされる要素型、要素数、DEFAULT の規則は [数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

### メタデータの入力 {#insert-metadata}

メタデータは`INSERT INTO ... METADATA`で入力します。

```sql
INSERT INTO ch5_meta METADATA VALUES (
    'TEMP_001',
    'Building-A/F1',
    'READY',
    '192.168.0.11'
);
```

列一覧も指定できます。

```sql
INSERT INTO ch5_meta METADATA (name, status, srcip, location)
VALUES ('TEMP_002', 'STOP', '192.168.0.12', 'Building-A/F2');
```

最初の入力は宣言した順序で値を渡し、2 番目は順序を変えて列名を明示しています。

- 列一覧を省略した VALUES は、タグ名に続いてメタデータの宣言順に従います。
- 列一覧を指定した場合は、その一覧の順に値を渡します。
- 省略した入力の NULL・DEFAULT 処理は、該当 DDL と入力経路の規則に従います。
- 識別子は TAG のタグ名列です。この例では`name`という名前で宣言しています。
- メタデータ行の作成時に`_LAST_UPDATE_TIME`がサーバー時刻で自動記録されます。

<a id="metadata-query-tag"></a>

### メタデータの検索 {#query-metadata}

#### メタデータのみ検索 {#query-metadata-only}

メタデータ専用検索は`FROM TAG METADATA`を使用します。

```sql
SELECT name, location, status, srcip
  FROM ch5_meta METADATA
 ORDER BY name;
```

このクエリはタグ名ごとに 1 行を返します。上の配列実習まで行っていれば `TEMP_OLD` と `TEMP_NEW` も自動登録されたので、ここまでで合計 4 行です。
配列実習を省略した場合は `TEMP_001` と `TEMP_002` だけが表示されます。

```sql
SELECT *
  FROM ch5_meta METADATA
 ORDER BY name;
```

`SELECT *`と`table_alias.*`は`NAME`とメタデータ列のみを返します。

`_LAST_UPDATE_TIME`などのシステム管理列は`SELECT *`の結果に表示されません。必要な場合は列名を明示します。

#### 最終変更時刻の検索 {#query-the-last-modification-time}

システムが管理する `_LAST_UPDATE_TIME` 列は、タグの登録時刻またはメタデータの値が最後に変わった時刻です。直近に入力した測定値の時刻は[タグごとの統計](/ja/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)で確認してください。

##### 検索方法 {#query-methods}

`_LAST_UPDATE_TIME` は明示的に列名を指定して照会します。

```sql
SELECT name, _last_update_time
  FROM ch5_meta METADATA;
```

ほかのメタデータ列と一緒に照会したり、条件に使ったりできます。

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

`SELECT *`と`table_alias.*`の結果には`_LAST_UPDATE_TIME`は表示されません。

##### 自動記録・更新の規則 {#automatic-recording-and-update-rules}

新しいセンサーを登録するとサーバーが `_LAST_UPDATE_TIME` を記録します。

```sql
INSERT INTO ch5_meta METADATA(name, location, status)
VALUES('TEMP_003', 'Building-A/F3', 'READY');
```

`TEMP_003` の状態が `READY` から `DONE` に変わるので、更新時刻も変わります。

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

同じセンサーにもう一度 `DONE` を設定しても、値が変わらないため更新時刻も維持されます。

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

[JSON メタデータ](#metadata-design-json)で存在しないパスを削除しても、文書が変わらなければ更新時刻は維持されます。

##### 直接入力・変更の制限 {#restrictions-on-direct-entry-and-updates}

`_LAST_UPDATE_TIME`はシステム管理列のため、ユーザーが直接値を入力・変更できません。

次の 2 文は意図的に失敗させる例です。`INSERT` では `ERR-02030`、`UPDATE` では `ERR-02178` が想定されます。照会できるシステム列でも、入力や更新の対象には指定できません。

```sql
INSERT INTO ch5_meta METADATA(name, location, status, _last_update_time)
VALUES('TEMP_004', 'Building-A/F4', 'READY', now);
```

```sql
UPDATE ch5_meta METADATA
   SET _last_update_time = now
 WHERE name = 'TEMP_003';
```

次の 2 つの作成文も `ERR-02115` で拒否されます。タグ名の列やメタデータ列に `_LAST_UPDATE_TIME` を使うことはできません。`ALTER TABLE ... METADATA ADD COLUMN` でこの名前を追加したり、`DROP COLUMN` で削除したりすることもできません。

```sql
CREATE TAG TABLE invalid_sensor (
    _last_update_time VARCHAR(128) PRIMARY KEY,
    time              DATETIME BASETIME,
    value             DOUBLE
);
```

```sql
CREATE TAG TABLE invalid_sensor_meta (
    name  VARCHAR(128) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    _last_update_time DATETIME
);
```

`_LAST_UPDATE_TIME2` のように接頭辞だけが同じ名前は、別のユーザー列に使えます。

##### 時間条件による検索と自動インデックス {#time-predicates-and-automatic-index}

`_LAST_UPDATE_TIME`には時間条件検索用のインデックスが自動提供されます。

```sql
SELECT name, location, _last_update_time
  FROM ch5_meta METADATA
 WHERE _last_update_time >= TO_DATE('2026-06-08 00:00:00')
 ORDER BY _last_update_time;
```

上の日付条件に一致する行だけが表示されます。実習サーバーの時刻と初回登録のタイミングにより行数は変わります。同じ列にインデックスを重複して作成する必要はありません。

##### machloader / tagmetaimport の使用時の注意事項 {#using-machloader-and-tagmetaimport}

[tagmetaimport](/ja/dbms/tables/tag/tagmetaimport/) の入力ファイルと `machloader` のフォーマットファイルにはタグ名とユーザーメタデータだけを含めます。`_ID` と `_LAST_UPDATE_TIME` は除外してください。

次は `location` と `status` だけを宣言した別の入力形式です。先ほどの `ch5_meta` では `srcip` も宣言したので、入力先の列順を再確認してください。

```text
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
```

インポート中にサーバーが `_LAST_UPDATE_TIME` を設定します。通常の LOG、LOOKUP、VOLATILE テーブルで同名の列を使った場合はユーザー自身が管理し、TAG メタデータの自動記録規則は適用されません。

#### データとともに検索 {#query-with-data}

メタデータ条件で時系列データを検索する場合は、通常の`FROM TAG`を使用します。

```sql
SELECT name, status, time, value
  FROM ch5_meta
 WHERE status = 'READY'
 ORDER BY name, time;
```

この例を順番に実行した場合、上の結果は **0 行**です。`READY` の `TEMP_001` は登録しただけでまだ測定値がありません。配列実習の `TEMP_OLD` と `TEMP_NEW` には測定値がありますが `READY` を設定していません。
下の[全体例](#meta-complete)では `SHIP_001` に測定値も入力して 1 行を確認します。

通常の TAG クエリは観測行ごとにそのタグの現在の属性も表示します。

- `FROM TAG METADATA`では`TIME`、`VALUE`などのデータ列は検索できません。
- `FROM TAG` はデータの照会モード、`FROM TAG METADATA` はメタデータの照会モードです。
- `TAG METADATA`では内部列`_ID`、`_RID`を使用できません。

<a id="meta-update"></a>

### メタデータの更新 {#update-metadata}

メタデータの更新は`UPDATE TAG METADATA`を使用します。

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE',
       srcip = '10.0.0.20'
 WHERE name = 'TEMP_001';
```

メタデータ条件で複数タグを一度に更新することもできます。

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE status = 'READY';
```

同じ状態を指定し直しても更新時刻は変わりません。

- 更新対象は`NAME`とメタデータ列です。
- `TIME`、`VALUE`などのデータ列は`UPDATE ... METADATA`で変更できません。
- 内部列は変更できません。
- 実際にメタデータ値が変わった場合だけ`_LAST_UPDATE_TIME`が更新されます。

<a id="meta-delete"></a>

### メタデータの削除 {#delete-metadata}

メタデータの削除は`DELETE FROM TAG METADATA`を使用します。

特定タグのメタデータを削除する場合は、`WHERE`句でタグ名条件を指定します。

```sql
DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_002';
```

メタデータ条件で複数タグを一度に削除することもできます。

```sql
DELETE FROM ch5_meta METADATA
 WHERE status = 'STOP';
```

{{< dbms_since "v8.5.0" >}} Cluster Edition で対応。

{{< dbms_since "v8.5.4" >}} Standard Edition で対応。

{{< callout type="warning" >}}
`WHERE` がないと**すべての登録情報**が削除対象になります。上の配列実習の `TEMP_OLD` と `TEMP_NEW` に DATA が残っている場合だけ、次の文の失敗を確認してください。
配列実習を省略した場合は削除に成功する可能性があるため、この文もスキップします。
{{< /callout >}}

```sql
DELETE FROM ch5_meta METADATA;
```

対象のタグに 1 つでも観測行が残っていれば、メタデータの削除文全体が `ERR-02324` で失敗します。実行前に必ずデータを削除してよいか確認してください。

以下の 2 文は先に DATA を削除し、その後で登録情報を削除する手順です。この例で `TEMP_001` に別途測定値を入れていなければ、最初の削除は 0 件で、次の削除で登録情報だけがなくなります。

```sql
DELETE FROM ch5_meta
 WHERE name = 'TEMP_001';

DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

<a id="metadata-design-json"></a>

### JSON メタデータ列 {#json-metadata-columns}

メタデータに`JSON`列を宣言できます。

```sql
CREATE TAG TABLE ch5_meta_json (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON
);
```

船舶 `SHIP_001` の通常の状態と JSON 文書内の運航状態をそれぞれ `READY` で登録します。

```sql
INSERT INTO ch5_meta_json METADATA VALUES (
    'SHIP_001',
    'READY',
    '{"name":"alpha","ship":{"status":"READY"}}'
);
```

通常の列 `status` と JSON パス `$.ship.status` は別々に保存されます。一方を更新しても他方はそのままです。

- `JSON`メタデータ列には長さを指定しません。
- 不正な JSON 文字列を入力するとエラーになります。
- JSON 文書全体にはインデックスが自動作成されません。

### JSON の値が変わらない場合 {#when-a-json-value-does-not-change}

```sql
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.missing')
 WHERE name = 'SHIP_001';
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
```

パスが存在せず保存値が変わらない場合、変更時刻も維持されます。

### JSON パスの検索 {#query-json-paths}

JSON メタデータは`->`演算子で検索できます。

```sql
SELECT name,
       info->'$.name',
       info->'$.ship.status'
  FROM ch5_meta_json METADATA
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name;
```

上の結果は `SHIP_001`、`alpha`、`READY` の 1 行です。次は同じ条件を通常のデータに適用します。`ch5_meta_json` には登録情報しか入力していないため、**測定値のクエリは 0 行**です。
[全体例](#meta-complete)では測定値も入力します。

```sql
SELECT name, time, value
  FROM ch5_meta_json
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name, time;
```

#### パスの表記規則 {#path-notation}

`$.name` は最上位の名前、`$.ship.status` は `ship` オブジェクトの中の `status` です。キー名自体にドットやハイフンを含む場合は以下のように角括弧を使います。
現在の文書には `ship.owner` と `ship-owner` というキーがないため、どちらのクエリも NULL の 1 行を返します。

```sql
SELECT info->'$[''ship.owner'']'
  FROM ch5_meta_json METADATA;

SELECT info->'$[''ship-owner'']'
  FROM ch5_meta_json METADATA;
```

### JSON パスインデックス {#json-path-indexes}

#### テーブル作成時に宣言 {#declare-indexes-at-table-creation}

頻繁に検索する JSON パスは、メタデータ定義時にインデックスを作成できます。

```sql
CREATE TAG TABLE ch5_meta_json_indexed (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON INDEX('name', 'ship.status')
);
```

`INDEX(...)`内の文字列は次の規則で解釈されます。

- `'name'`は`$.name`
- `'ship.status'`は`$.ship.status`
- 特殊文字を含むキーや複雑なパスには完全な JSONPath を使用

次の表記はメタデータの列定義の一部です。先ほどの `CREATE TAG TABLE` 文の中で使ってください。

```text
INFO JSON INDEX('$[''ship.owner'']')
```

#### 作成後にインデックスを追加 {#add-indexes-after-creation}

テーブル作成後も JSON パスインデックスを追加できます。

```sql
CREATE INDEX idx_ship_owner
ON ch5_meta_json METADATA (info->'$.owner');
```

#### インデックスの削除 {#drop-an-index}

machsql ではまず次のコマンドでインデックスを確認してください。SDK から実行する場合はこのコマンドを省略します。

```text
SHOW INDEX idx_ship_owner;
```

この実習で作成したインデックスだけを名前で指定して削除します。

```sql
DROP INDEX idx_ship_owner;
```

明示的に作成したインデックスは、作成時に指定した名前で管理します。`SHOW INDEX idx_ship_owner;`は DROP 前に実行します。削除後に同名を検索すると、存在しないオブジェクトになります。

#### インデックス使用時の注意事項 {#index-considerations}

パスインデックスは文字列比較に使えます。先に**実在するパス**かどうか確認してください。次はあえて最上位のパス `$.status` を指定した例です。
このサンプルでは状態は `$.ship.status` にあるため結果は 0 行です。先にインデックスを作成した `ch5_meta_json_indexed` は別のテーブルで、まだデータもありません。

```sql
SELECT name
  FROM ch5_meta_json METADATA
 WHERE info->'$.status' = 'READY';
```

同じパスでも、比較する値の型によって実行計画が変わる場合があります。

| 比較条件 | 確認事項 |
|---|---|
| `info->'$.num' = '10'` | 文字列比較なのでパスインデックスを利用可能 |
| `info->'$.num' = 10` | 数値との比較で全件を読む可能性がある |

実際の文書に `num` パスとそのインデックスがある場合の比較です。

### JSON の部分更新 {#partial-json-updates}

JSON 関数は、指定パスを変更した新しいドキュメント値を返します。UPDATE はその結果を列に保存します。これはパス単位の論理更新であり、保存ファイルの一部だけをその場で変更するという性能保証ではありません。

#### JSON_SET {#json_set}

文字列や数値のような SQL のスカラー値を、対応する JSON 値として保存します。

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';
```

#### JSON_SET_JSON {#json_set_json}

入力文字列を JSON として解析し、オブジェクトまたは配列を保存します。

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET_JSON(info, '$.owner', '{"name":"machbase","team":"db"}')
 WHERE name = 'SHIP_001';
```

#### JSON_REMOVE {#json_remove}

指定したメンバーまたは下位パスを削除します。

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.owner.team')
 WHERE name = 'SHIP_001';
```

#### 部分更新の規則 {#partial-update-rules}

| 条件 | 結果 |
|---|---|
| `JSON_SET(..., path, NULL)` | 指定パスに JSON の `null` を保存 |
| `JSON_SET_JSON(..., path, NULL)` | 関数の結果が SQL NULL |
| JSON 文書の引数が SQL NULL | 関数の結果が SQL NULL |
| パスが NULL または空文字列 | エラー |
| 存在しないパスに `JSON_REMOVE` を使用 | 既存の文書を維持 |
| `JSON_REMOVE(..., '$')` | 最上位の文書の削除は不可 |
| `$.items[0]` のような配列要素のパスを更新 | 非対応。オブジェクトパスの部分更新に使用 |

<a id="meta-complete"></a>

### 全体例 {#complete-example}

```sql
CREATE TAG TABLE ch5_meta_complete (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    srcip IPV4,
    info JSON INDEX('name', 'ship.status')
);

INSERT INTO ch5_meta_complete METADATA VALUES (
    'SHIP_001',
    'READY',
    '192.168.0.11',
    '{"name":"alpha","ship":{"status":"READY"}}'
);

INSERT INTO ch5_meta_complete VALUES ('SHIP_001', '2026-04-01 00:00:00', 10.5);

SELECT name, status, info
  FROM ch5_meta_complete METADATA;

SELECT name, time, value
  FROM ch5_meta_complete
 WHERE info->'$.ship.status' = 'READY';

CREATE INDEX idx_ship_owner
ON ch5_meta_complete METADATA (info->'$.owner');

UPDATE ch5_meta_complete METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';

DROP INDEX idx_ship_owner;
```

通常の状態と JSON 内の状態がどちらも `READY` なら、それぞれのクエリで 1 行が返ります。測定値は 10.5 です。最後の `UPDATE` は JSON 内の状態だけを `DONE` に変更するため、同じ JSON 条件で再照会すると 0 行です。
通常の `status` 列には `READY` が残ります。

### まとめ {#summary}

- メタデータ専用検索は`FROM TAG METADATA`
- データ検索は`FROM TAG`
- メタデータの更新・削除は`UPDATE/DELETE ... METADATA`
- 配列型メタデータ列の変更には `ALTER TABLE ... METADATA ADD/DROP COLUMN` を使用
- JSON メタデータは`INFO JSON`
- `_LAST_UPDATE_TIME` は登録情報が最後に変更された時刻で、名前を明示して照会します。
- JSON パスインデックスは`INFO JSON INDEX(...)`または`CREATE INDEX ... ON TAG METADATA (...)`
- JSON の部分更新は`JSON_SET`、`JSON_SET_JSON`、`JSON_REMOVE`
- Standard Edition と Cluster Edition のどちらでも、サーバーは同じ規則で `_LAST_UPDATE_TIME` を管理します。

<a id="metadata-design-tag"></a>

## 実習の後片付け {#clean-up-the-exercise}

全削除の失敗例とは異なり、DROP はテーブルと DATA・METADATA をすべて削除します。以下の名前が今回の実習で作成したオブジェクトであることを確認して実行します。

```sql
DROP TABLE ch5_meta;
DROP TABLE ch5_meta_json;
DROP TABLE ch5_meta_json_indexed;
DROP TABLE ch5_meta_complete;
```

## メタテーブルの検索 {#locate-metadata-tables}

{{< dbms_since "v9.0.0" >}}

`M$SYS_TAG_TABLES` で TABLE_ID と META_TABLE_ID の関係を確認し、`M$SYS_TAG_COLUMNS` で列の役割を調べます。

[照会例](/ja/dbms/reference/system-catalog/meta/#tag90)

## 変更失敗後の確認 {#metadata-help}

競合時の `ERR-02031`、自動索引名の重複による `ERR-02058`、検索の遮断はそれぞれ[対処方法](/ja/dbms/tables/tag/constraints-errors-troubleshooting/#metadata-conflict)が異なります。
