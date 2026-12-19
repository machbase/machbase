---
type: dbms
title: "テーブル別の SQL 機能比較"
weight: 20
toc: true
description: "テーブルの種類に応じて、行の追加・変更・削除に関する制約を確認します。"
aliases:
  - /dbms/data-modeling-table-design/table-types-type-manageable/
  - /dbms-9.0/reference/support-scope-constraints/table-types-type/
  - /dbms-9.0/data-modeling-table-design/table-types-type-manageable/
---

テーブルが決まっていなければ、まず[測定、イベント、業務上の変更、状態](/ja/dbms/tables/)を区別してください。測定値の訂正と基準情報の更新とでは、対象行の選び方が違います。

{{< dbms_since >}}

## どの操作が必須ですか。 {#which-operation-is-essential}

同じ装置でも温度履歴と管理情報では更新方法が異なります。次の表では **対応する操作と対象条件** を一緒に説明します。

| 行いたい操作 | 選択するテーブルと条件 |
|---|---|
| 特定装置の誤った温度だけを補正 | 時間軸 TAG。8.7 以降の Standard でタグと時刻の両方を制限 |
| 古いログから順に削除 | [LOG の保持期間に基づく削除](/ja/dbms/tables/log/operations-lifecycle/)。任意の行に一般の `DELETE WHERE` は適用不可 |
| 同じ現場の複数の装置の状態を変更 | 8.7 以降で [LOOKUP の一般条件式](/ja/dbms/tables/lookup/predicate-update-delete/)を使用 |
| 装置番号でメモリ上の状態 1 件を変更 | [VOLATILE](/ja/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update) の主キー一致条件を使用 |
| 2 テーブルの変更をまとめて取り消す | 同じ接続の [TRANSACTION](/ja/dbms/reference/support-scope-constraints/rdb/) テーブルを使用 |

一覧表で `DELETE` が O でも、削除する行の指定方法は異なります。特に VOLATILE では条件付き削除に主キーが必要で、`WHERE` を省略するとすべての行が削除されます。

## テーブルタイプの概要 {#table-type-overview}

| テーブルタイプ | 主な用途 |
|------------|----------|
| **TAG** | 時系列センサーデータの高速収集と集計（ROLLUP） |
| **LOG** | ログ・イベントを定義済み列へ順次保存、テキスト検索 |
| **LOOKUP** | メタデータ、コードテーブル、参照データ（UPDATE/DELETE 対応） |
| **VOLATILE** | メモリ上のサーバー状態・キャッシュ。再起動時にデータ消失 |
| **TRANSACTION** | {{< dbms_since "v8.7.0" >}} Standard でトランザクションを必要とする一般のリレーショナルデータ |

## テーブルタイプ別機能サポート一覧 {#feature-support-matrix}

以下は Standard を基準にした表です。Cluster に導入する場合は、まず[エディション別の対応表](/ja/dbms/reference/support-scope-constraints/edition/)を確認してください。たとえば Cluster で TAG を作成できても測定データの UPDATE には対応していません。

| 機能 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| **書き込み** | | | | | |
| INSERT (SQL) | O | O | O | O | O |
| **更新/削除** | | | | | |
| UPDATE | △ | X | O | O | O |
| DELETE | O | O | O | O | O |
| **トランザクション** | | | | | |
| Transaction (COMMIT/ROLLBACK) | X | X | X | X | O |
| **集計と検索** | | | | | |
| ROLLUP | O | X | X | X | X |
| テキスト検索 (KEYWORD INDEX) | X | O | X | X | X |
| BM25、HNSW、IVF 検索インデックス（9.0） | X | X | X | X | O |
| **JSON** | | | | | |
| JSON 列 | O | O | O | X | O |
| JSON path query | O | O | O | X | O |
| **固定小数点** | | | | | |
| DECIMAL / NUMERIC 列 | O | O | O | O | O |
| **数値 ARRAY** | | | | | |
| ARRAY 列の作成 | O | O | O | O | O |
| ARRAY ADD/DROP COLUMN | △ | O | O | O | O |
| **インデックス** | | | | | |
| 基本インデックス | O | O | O | O | O |
| LSM インデックス | X | O | X | X | X |
| **参照** | | | | | |
| SELECT | O | O | O | O | O |
| 最新値の参照(`SCAN_BACKWARD`, TAG stat) | O | X | X | X | X |
| JOIN (他のテーブルと) | △ | △ | O | O | O |
| Subquery | O | O | O | O | O |
| VIEW | O | O | O | O | O |

> O は対応、X は非対応、△ は一部対応または追加の制約があることを示します。

「最新値の参照」の行は TAG 専用の統計とアクセス方法を指します。ほかの種類のテーブルで最近の記録を見るには、時刻と同順位を区別できる列でソートするか、9.0 Standard でグループごとの時刻を指定できる場合は [LATEST ON](/ja/dbms/query/latest/) を検討してください。LOG の KEYWORD と TRANSACTION の [BM25 検索](/ja/dbms/sql/syntax/search-syntax/)は用途と構文が異なります。

Append がサポートするテーブルタイプはクライアント API によって異なります。使用する言語と API のサポート範囲は[SDK Append サポート表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)を確認してください。

DECIMAL は 5 種類すべてのテーブルで使用できる正確な固定小数点型です。`NUMERIC`、`DEC`、`FIXED`、`NUMBER` は DECIMAL の別名です。全体の桁数（precision）は最大 65、小数部の桁数（scale）は最大 30 です。詳しい規則は [DECIMAL と NUMERIC の固定小数点型](/ja/dbms/sql/types/decimal-numeric-fixed-point/)を参照してください。

Standard Edition では、LOG、VOLATILE、LOOKUP、TRANSACTION、TAG METADATA で ARRAY の ADD/DROP に対応します。TAG 欄の `△` は TAG METADATA だけに対応し、TAG DATA の通常列は ALTER で追加できないことを示します。Cluster Edition は LOG だけに対応します。詳細な構文と既存行に対する DEFAULT の規則は [DDL 構文](/ja/dbms/sql/syntax/ddl-syntax/#add-column)と[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

## 主な制約の詳細 {#main-constraints}

### TAG テーブルの UPDATE 制約 (△, Standard Edition) {#tag-table-update-constraints-standard-edition}

8.7 以降の Standard Edition では、時間軸 TAG テーブルで次の条件をすべて満たす場合に測定値を変更できます。

- `WHERE` 句にタグ選択条件（`name =`、`name IN`、`name LIKE`）を含める
- `WHERE` 句に BASETIME 列の条件を含める
- SET 対象は実際のデータ列
- `time`（BASETIME）列、`name` 列、メタデータ列はデータ UPDATE で変更不可
- SET の右辺には定数、バインド値、既存行の列を参照しない式だけを使う

以下の例は **9.0 Standard の実習用 TAG テーブル** だけで実行します。ほかの実習で作成した `SENSOR_DATA` が LOG なら、`UPDATE` 自体が許可されず `ERR-02278` が発生します。テーブル名が同じでも、種類を先に確認してください。

次の準備用 SQL は空の実習環境で 1 回だけ実行します。`scope_sensor_tag` がすでにある場合は、既存テーブルを変更せず、新しい実習名に置き換えて始めてください。

```sql
CREATE TAG TABLE scope_sensor_tag (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2024-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100);
```

まず `SELECT name, time, value FROM scope_sensor_tag ORDER BY time;` で 2 行を確認します。2024 年の 20 と 2026 年の 100 の両方が見える場合だけ続けてください。期待どおりでなければ[入力直後の照会](/ja/dbms/architecture/visibility/)を確認し、データは再投入しないでください。次はタグ名と時刻で範囲を限定し、2 行目だけを修正します。

```sql
UPDATE scope_sensor_tag
   SET value = 101
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

SELECT name, time, value FROM scope_sensor_tag ORDER BY time;
```

2024 年の測定値は 20 のままで、2026 年の測定値だけが 100 から 101 に変わります。下の[時間範囲の参照](#tag-latest-value-and-time-range-queries)までこのテーブルを残してください。

次の文は **変更できない BASETIME を指定してエラーを確認する例** です。`WHERE` にタグと時刻を両方指定しても、`SET` では時間軸を変更できません。成功する文だけを実行するスクリプトからは、この例を外してください。

```sql
UPDATE scope_sensor_tag
   SET time = SYSDATE
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

詳細は[TAG データ UPDATE サポート表](/ja/dbms/reference/support-scope-constraints/tag-data-update/)を参照してください。

### LOOKUP と VOLATILE のトランザクション範囲 {#transaction-scope-of-lookup-and-volatile}

LOOKUP と VOLATILE テーブルの各 DML は文単位で反映されます。複数の DML を `BEGIN` と `COMMIT`/`ROLLBACK` でまとめる TRANSACTION テーブルのトランザクションには参加しません。

再起動後に行が残るかどうかも確認してください。次は新しいテーブルで自動番号 1 と 2 を発行し、サーバー再起動後に新しい行を 1 行追加する例です。

| テーブル | 再起動直後の既存行 | 次の自動番号 |
|---|---:|---:|
| LOOKUP | 2 行 | 3 |
| TRANSACTION | 2 行 | 3 |
| VOLATILE | 定義だけが残り、0 行 | 1 |

VOLATILE では[元データからキャッシュを再投入する手順](/ja/dbms/tables/volatile/operations-lifecycle/)が必要です。再起動前後で同じ番号が発行される場合があるため、[自動番号](/ja/dbms/sql/syntax/auto-increment-syntax/)だけで再起動前後のレコードを結び付けないでください。

### JSON 列のサポート範囲 {#json-column-support}

JSON 列は TAG、LOG、LOOKUP、TRANSACTION テーブルでサポートします。VOLATILE では JSON 型列を作成できません。LOOKUP の JSON 列は通常の列として使用できますが、主キーには使用できません。詳細は[JSON 型のテーブルタイプ別サポート範囲](/ja/dbms/sql/types/table-types-type-support-scope-json/)を参照してください。

## TAG テーブルの最新値と時間範囲の参照 {#tag-latest-value-and-time-range-queries}

先ほど作成した `scope_sensor_tag` を引き続き使います。逆方向のスキャンで対象タグの最新行を最大 5 行読み、2 番目の照会では 2024 年 1 月 1 日の観測を確認します。

```sql
-- 特定のタグの最新 5 件を照会
SELECT /*+ SCAN_BACKWARD(scope_sensor_tag) */ *
  FROM scope_sensor_tag
 WHERE name = 'sensor01'
 LIMIT 5;

-- 時間範囲の参照
SELECT * FROM scope_sensor_tag
WHERE name = 'sensor01'
  AND time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-01-02','YYYY-MM-DD');
```

上記の実習データだけなら、最初の照会は 2 行、次は測定値 20 の 1 行です。2 番目の `BETWEEN` は 1 月 2 日の午前 0 時ちょうども含みます。日別レポートで翌日の先頭行を二重集計しないように、開始時刻以上、翌日の午前 0 時未満で絞り込んでください。実習後は、自分で作成したテーブルだけを `DROP TABLE scope_sensor_tag` で削除します。

## 新しい列型 {#new-column-types}

{{< dbms_since "v9.0.0" >}}

TAG、LOG、LOOKUP、VOLATILE、TRANSACTION の通常列に BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE を指定できます。TAG の BASETIME は DATETIME を使います。TRANSACTION は Standard で利用します。

[型の範囲と制約](/ja/dbms/sql/types/)
