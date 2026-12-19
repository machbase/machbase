---
type: dbms
title: TAG 更新時の WHERE と SET の制約
weight: 20
toc: true
description: 測定値を変更できないときは対象列の役割、タグの選択条件、時刻条件、SET の右辺の式を順に確認します。
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/
---

{{< dbms_since >}}

測定値の補正に失敗したら、最初に `DESC sensor_tag;` で列の役割を確認します。その後、[変更する値](#set-restrictions)と[変更する行](#where-restrictions)を個別に調べてください。同じ範囲を `SELECT` で検索できても、`UPDATE` で使える条件にはより厳しい制約があります。

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から利用できます

## SET 句の制約 {#set-restrictions}

| 列の役割 | SET 可否 | 説明 |
|-----------|:------------:|------|
| データ列 | O | `value`、補助の数値・文字列型の列など |
| `SUMMARIZED` データ列 | O | 元データだけを変更。既存のロールアップは別途再集計 |
| BASETIME 列 | X | 時間軸列は変更不可 |
| PRIMARY KEY 列（`name`） | X | タグ名は変更不可 |
| メタデータ列 | X | `UPDATE ... METADATA` で別途処理 |
| 隠し列・システム列 | X | 内部列は SET 対象外 |

SET 式には、定数、バインド変数、既存行の列を参照しない算術式・文字列式、`CASE`、使用可能な型変換関数、NULL を使えます。既存行の列を参照する式、サブクエリ、集約式は `SET` の右辺に書けません。

例えば `SET value = value + 1` は既存の値を参照するため拒否されます。変更後の値を先に求め、`SET value = 21` のように直接指定するかバインドします。タグと時刻が同じ行が複数あるとすべて同じ値に変わるため、事前に対象件数を確認してください。

## WHERE 句の制約 {#where-restrictions}

```text
UPDATE table_name
   SET col = expr
 WHERE name = 'tag-name'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

| WHERE 条件 | 対応 |
|-----------|:---------:|
| `name = '...'` | O |
| `name = ?`, `name = :tag_name` | O |
| `? = name`, `:tag_name = name` | O |
| `name IN ('...', '...')` | O |
| `name LIKE '...'` | O |
| `time = t1` | O |
| `time = ?`, `time = :base_time` | O |
| `? = time`, `:base_time = time` | O |
| `time BETWEEN t1 AND t2` | O |
| `time >= t1 AND time < t2` | O |
| `time >= ? AND time < ?` | O |
| 片側の時間条件 | O |
| データ列条件 | O |
| タグ選択のない条件 | X |
| 時間条件のない条件 | X |
| `OR` 条件 | X |
| `IN (SELECT ...)` | X |
| タグ・軸列を関数・演算式で包んだ式 | X |

バインドパラメーターは、条件の値の位置だけに使用します。タグ名列と BASETIME 列をマーカーに置き換えることはできず、バインドを使ってもタグ選択条件と時間条件は両方必要です。同じプリペアドステートメントを再実行すると、新しくバインドした値で対象を選択し、一致行がなければ影響行数 `0` で成功します。

NAME と TIME パラメーターの型情報と SDK 別 API は、
[TAG データ UPDATE のバインドパラメーター](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)および
[Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## メタデータの UPDATE {#metadata-update}

```text
UPDATE table_name METADATA
   SET meta_col = value
 WHERE condition;
```

メタデータの UPDATE はタグ属性を変更します。タグの設置場所を変更するときには時刻条件は不要です。

## 列の役割の確認 {#checking-column-roles}

`DESC` コマンドで列属性を確認します。

```sql
DESC sensor_tag;
```

システムテーブルで列の `FLAG` を検索することもできます。以下は `SENSOR_TAG` という名前のテーブルが 1 つだけある場合の例です。同名のテーブルが複数ある場合は、先にデータベースと所有者を確認します。

```sql
SELECT NAME, TYPE, FLAG
  FROM M$SYS_COLUMNS
 WHERE TABLE_ID = (
     SELECT ID FROM M$SYS_TABLES WHERE NAME = 'SENSOR_TAG'
 );
```

| FLAG 値 | 意味 |
|---------|------|
| 134217728 | Tag Name |
| 16777216 | Base Time / Base Distance |
| 33554432 | Summarized |
| 67108864 | Metadata |

## エラー例 {#error-examples}

次の 3 文は意図的にエラーを発生させる例です。変更したい内容に合わせて次のように修正します。

| 問題 | 修正方法 |
|---|---|
| `SET` に時刻を指定した | 時刻は行を探す条件に使い、`SET` には変更するデータ列だけを指定 |
| タグ条件だけを指定した | `AND` で 1 時点または開始・終了時刻を追加 |
| 2 つのタグを `OR` で結んだ | `name IN ('TEMP-01','TEMP-02')` でまとめて時刻条件も追加 |

```sql
-- エラー: BASETIME列をSET対象に指定
UPDATE sensor_tag
   SET time = TO_DATE('2026-07-01', 'YYYY-MM-DD')
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

-- エラー: 時間条件がない
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01';

-- エラー: OR条件の使用
UPDATE sensor_tag
   SET value = 0.0
 WHERE name = 'TEMP-01'
    OR name = 'TEMP-02';
```

## 関連文書 {#related-documentation}

- [TAG 測定値の補正例](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)
- [ROLLUP_REBUILD syntax](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)
