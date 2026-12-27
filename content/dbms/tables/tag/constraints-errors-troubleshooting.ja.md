---
type: dbms
title: TAG の更新エラーと統計列を診断する
weight: 80
toc: true
description: UPDATE が拒否されたときの WHERE と SET の条件、距離軸で利用できる STAT 列と対応範囲を確認します。
nextstep: tables/tag/tag-data-update-correction
aliases:
  - /dbms/tag-table-usage/constraints-errors-troubleshooting/
  - /dbms/troubleshooting/update-delete/
  - /dbms-9.0/tag-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/troubleshooting/update-delete/
---

{{< dbms_since >}}

すでにエラーが発生している場合は、下の該当する症状に進んでください。補正範囲を広げて再実行する前に、同じ条件で対象の名前と行数を確認します。

| 症状 | 最初の確認項目 |
|---|---|
| `UPDATE` の条件が拒否される | [WHERE 条件](#rejected-condition-tag-data-update-where)でタグと BASETIME の両方を指定したか確認 |
| 名前と時刻をバインドすると `ERR-02190` | [パラメーターとサーバーバージョン](#tag-bind-error)を確認し、SDK でバインド |
| 条件は通るが特定の列は修正できない | [SET の対象](#column-error-tag-data-update-set)で DATA と METADATA を区別 |
| 距離軸で時刻の統計列が見つからない | [軸別の STAT スキーマ](#tag-stat-distance-schema-error)とバージョンを確認 |
| 遅延収集、タグ数、Cluster 対応を確認 | [制約と注意事項](#limitations-tag)を確認 |

このページの UPDATE 実習は Standard Edition を前提とします。まず次のテーブルを作成し、正常な SQL と意図的に失敗する SQL を区別して実行します。
失敗例を正常なスクリプトにまとめて入れないでください。同名の既存オブジェクトは削除しません。

```sql
CREATE TAG TABLE ch5_error_time (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    status INTEGER
) METADATA (location VARCHAR(64));
INSERT INTO ch5_error_time METADATA VALUES ('sensor-01', 'zone-1');
INSERT INTO ch5_error_time METADATA VALUES ('sensor-02', 'zone-2');
INSERT INTO ch5_error_time VALUES
    ('sensor-01', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 0);
INSERT INTO ch5_error_time VALUES
    ('sensor-02', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 0);
CREATE TAG TABLE ch5_error_distance (
    name VARCHAR(64) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value DOUBLE SUMMARIZED
);
```

<a id="rejected-condition-tag-data-update-where"></a>

## TAG DATA UPDATE の WHERE 条件エラー {#tag-data-update-errors-in-where-conditions}

WHERE 句にはタグの選択条件と BASETIME 条件の両方が必要です。条件が曖昧な場合や許可されていない形式の場合、UPDATE は拒否されます。

{{< callout type="warning" >}}
**必須条件**

`WHERE name ...`形式のタグ選択条件と`time ...`形式の BASETIME 条件をともに指定します。条件なしの全件 UPDATE、タグ条件だけの UPDATE、時間条件だけの UPDATE は許可されません。
{{< /callout >}}

### 症状 {#symptoms}

次のような UPDATE がエラーとして拒否されます。

```sql
-- 時間条件なし
UPDATE ch5_error_time SET value = 99.9
WHERE name = 'sensor-01';

-- タグ選択条件なし
UPDATE ch5_error_time SET value = 99.9
WHERE time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- OR 条件を使用
UPDATE ch5_error_time SET value = 99.9
WHERE name = 'sensor-01'
   OR name = 'sensor-02';
```

### 原因 {#cause}

対象タグと時間範囲を明確に制限できない条件は拒否されます。

| 条件の形式 | 対応状況 |
|-----------|:--------:|
| `name = 'sensor-01' AND time >= ...` | O |
| `name IN ('sensor-01', 'sensor-02') AND time BETWEEN ...` | O |
| `name LIKE 'sensor-%' AND time < ...` | O |
| `value > 10`のみ | X |
| `name = 'sensor-01'`のみ | X |
| `time >= ...`のみ | X |
| `OR`、サブクエリ、集計条件 | X |

### 解決方法 {#resolution}

タグ選択条件と時間条件をともに明示します。

```sql
UPDATE ch5_error_time
   SET value = 99.9
 WHERE name = 'sensor-01'
   AND time = TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');

UPDATE ch5_error_time
   SET status = 1
 WHERE name IN ('sensor-01', 'sensor-02')
   AND time >= TO_DATE('2026-07-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time <  TO_DATE('2026-07-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

<a id="tag-bind-error"></a>

### NAME または TIME のバインドが`ERR-02190`で拒否される場合 {#when-name-or-time-binding-fails-with-err-02190}

Machbase 8.7.0 以降の Standard Edition では、次のように NAME と BASETIME の条件値にバインドパラメーターを使用できます。

```sql
UPDATE ch5_error_time
   SET value = ?
 WHERE name = ?
   AND time = ?;
```

タグ選択条件と BASETIME 条件の両方があるにもかかわらず、この文が `ERR-02190: Invalid UPDATE/DELETE condition. Specify it as (primary key column) = (value)`で拒否される場合は、サーバーバージョンを確認します。
旧バージョンのサーバーは TAG data UPDATE の NAME/TIME バインドをサポートしていません。サーバーを 8.7.0 以降にアップグレードし、名前付きマーカーを使用する場合は該当する名前付き API をサポートする 8.7.0 SDK も使用します。

`?`の例は SDK で準備・バインドする SQL であり、machsql で値を指定せずそのまま実行する文ではありません。同じプリペアドステートメントを再利用する際は、SET、NAME、TIME の値をすべて再バインドします。
マーカーの詳細な規則は [TAG data UPDATE のバインド](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)を参照してください。

大量の UPDATE を行う前に、同じ WHERE 条件で `SELECT COUNT(*)` を実行して変更対象の行数を確認します。

<a id="column-error-tag-data-update-set"></a>

## TAG DATA UPDATE の SET 対象列エラー {#invalid-set-target-columns-in-tag-data-update}

SET 句は実際のデータ列だけを対象とします。PRIMARY KEY、BASETIME、メタデータ列を SET の対象に指定するとエラーになります。

{{< callout type="warning" >}}
**SET の対象**

`value`とユーザーデータ列は UPDATE できます。`name`、`time`、METADATA ブロックの列は TAG data UPDATE の SET 対象ではありません。
{{< /callout >}}

### 症状 {#symptoms-2}

```sql
-- PRIMARY KEY 列（name）の更新を試みてエラー
UPDATE ch5_error_time
   SET name = 'new-sensor'
 WHERE name = 'old-sensor'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- BASETIME 列（time）の更新を試みてエラー
UPDATE ch5_error_time
   SET time = NOW
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- DATA UPDATE でメタデータ列を変更しようとしてエラー
UPDATE ch5_error_time
   SET location = 'zone-2'
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

### 列の種類別の UPDATE 可否 {#update-support-by-column-type}

| 列の種類 | 説明 | data UPDATE |
|-----------|------|:-----------:|
| PRIMARY KEY (`name`) | TAG を識別する一意キー | X |
| BASETIME (`time`) | 時系列データのタイムスタンプ | X |
| データ列（`value`、補助列） | 実際の観測値 | O |
| `SUMMARIZED`データ列 | 統計対象のデータ列 | O |
| メタデータ列 | METADATA ブロックのタグ属性 | X |

### 解決方法 {#resolution-2}

データ値は通常の UPDATE で変更します。

```sql
UPDATE ch5_error_time
   SET value = 99.9,
       status = 1
 WHERE name = 'sensor-01'
   AND time = TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

メタデータには別の構文を使用します。

```sql
UPDATE ch5_error_time METADATA
   SET location = 'zone-2'
 WHERE name = 'sensor-01';
```

タグ名や時間軸を変更する必要がある場合は、新しい`name`/`time`値でデータを挿入してから、運用ポリシーに従って既存データを削除します。

<a id="tag-stat-distance-schema-error"></a>

## BASE DISTANCE TAG STAT の列エラー {#base-distance-tag-stat-column-errors}

Machbase 8.7.0 では BASE DISTANCE TAG の `V$<TABLE>_STAT` の軸列に距離専用の名前と数値型を使います。
アップグレード前の SQL が `MIN_TIME`、`MAX_TIME`、`RECENT_ROW_TIME` などを参照すると、列が見つからないというエラーになる場合があります。

### 症状 {#symptoms-3}

- アップグレード後、BASE DISTANCE 統計ビューの従来の`*_TIME`列を検索できません。
- 旧バージョンのサーバーでは、距離値が`DATETIME`として解釈され、意味のない日付に見える場合があります。
- Cluster Edition で Standard Edition と同じ列順を使って結果を読み込むと、先頭の `HOSTNAME` により後続の列がずれる場合があります。

### 診断 {#diagnosis}

machsql で対象テーブルの軸と実際の統計ビューのスキーマを確認します。

```text
DESC ch5_error_distance;
DESC V$CH5_ERROR_DISTANCE_STAT;
```

BASE DISTANCE テーブルの場合、`MIN_DISTANCE`、`MAX_DISTANCE`、`MIN_VALUE_DISTANCE`、 `MAX_VALUE_DISTANCE`、`RECENT_ROW_DISTANCE`が元の距離軸の型で表示される必要があります。
Cluster Edition では`HOSTNAME VARCHAR(64)`が先頭列に追加されます。

### 解決方法 {#resolution-3}

1. SQL の従来の`*_TIME`名を、対応する`*_DISTANCE`名に変更します。
2. SDK では軸の値に `DOUBLE`、`LONG`、`ULONG` のうち実際の距離型を指定します。
3. Cluster の結果は列名で読むか、`HOSTNAME` を含めた列順を確認し直します。
4. BASE TIME TAG のクエリでは従来の `*_TIME DATETIME` 型を維持します。

列名の変換表と Cluster Edition での集計時の注意点は [TAG 別の統計ビュー](/ja/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)を参照してください。

<a id="limitations-tag"></a>

## 制約と注意事項 {#constraints-and-precautions}

<a id="feature-support-ref"></a>

### 機能のサポート範囲 {#feature-support}

| 機能 | 状態 |
|------|------|
| 実際の時系列データの UPDATE | Standard Edition で対応（タグと BASETIME の条件が必要） |
| メタデータの UPDATE | 対応（`UPDATE ... METADATA`） |
| DELETE | 対応（`BEFORE`、タグと軸の条件、または全行削除） |
| 複数の PRIMARY KEY | 非対応（単一列のみ） |
| BASETIME と BASEDISTANCE の同時使用 | 非対応 |
| TAG DATA の通常列の ALTER ADD/DROP | 非対応 |
| TAG METADATA 列の ALTER ADD/DROP | Standard Edition で対応 |

### タグ数の制限 {#tag-count-limits}

- 単一の TAG テーブルに作成できるタグ数はシステム設定によって制限されます。
- タグ数が増えるとタグインデックスとメタデータのメモリ使用量も増えるため、本番規模のデータで検索・入力性能を測定します。
- レコードごとに別のタグ名を割り当てる設計は避けてください。[センサーごとのテーブル作成](/ja/dbms/schema-design/table-types-patterns-type-anti/#per-sensor-create)も参照してください。

<a id="late-arrivals-ref"></a>

### 遅れて届くデータ {#late-arrivals}

- BASETIME 列には対応範囲内の過去の任意の時刻を入力できます。
- 遅延到着データが多いワークロードでは、実際の入力レートと検索性能を別途測定します。

### Cluster Edition のサポート {#cluster-edition-support}

TAG テーブルは Cluster Edition でサポートされています。

ただし TAG data UPDATE は Standard Edition 専用で、Cluster Edition ではサポートされません。

### まとめ {#summary}

```
TAG テーブル = センサー名（PK）+ 時間軸または距離軸 + 測定値
- INSERT/APPEND: O
- UPDATE は Standard Edition の DATA ではタグと BASETIME の条件が必要。METADATA には専用の SQL を使用
- DELETE  O（BEFORE またはタグと軸の条件）
- METADATA  O（属性を別に保存、UPDATE 可能）
```

---

**次に読む内容**
- [TRANSACTION テーブルの設計](/ja/dbms/tables/transaction/)

### メタデータ変更の失敗 {#metadata-conflict}

`TABLE_REFRESH` やメタ列の追加・削除と `UPDATE ... METADATA` が競合して `ERR-02031` が出たら、先行処理の終了後に更新を再試行します。
自動索引名 `_<TAG>_META_<COLUMN>` が重複すると `ERR-02058` で列追加が拒否されます。テーブルは使用可能です。名前の競合を解消して再実行します。
検索もできない場合は[エラー別の復旧手順](/ja/dbms/sql/syntax/execute-procedure-syntax/#refresh-recovery)を確認してください。

## 実習の後片付け {#clean-up-the-exercise}

正常な変更結果を SELECT で確認し、今回の実習テーブルのみ削除します。

```sql
SELECT name, time, value, status FROM ch5_error_time ORDER BY name, time;
DROP TABLE ch5_error_time;
DROP TABLE ch5_error_distance;
```
