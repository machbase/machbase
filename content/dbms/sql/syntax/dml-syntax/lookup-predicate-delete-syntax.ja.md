---
type: dbms
title: LOOKUP で条件に合う行を削除する
weight: 40
toc: true
description: 装置の状態、更新日、JSON 属性で削除対象を絞り、件数を確かめてから削除結果を確認します。
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
---

{{< dbms_since "v8.7.0" >}}

登録期限が切れた装置だけを削除するには `WHERE status = 'EXPIRED'` を使います。主キーが分からなくても通常の列や JSON の値を比較できます。条件に合う行はすべて一度に削除されます。

<a id="syntax"></a>

## 構文 {#syntax-2}

```text
DELETE FROM table_name [ WHERE predicate ];
```

> **全件削除に注意** `WHERE` を省略するとすべての行が削除されます。
> LOOKUP には TRANSACTION テーブルの `ROLLBACK` を適用できません。
> 復旧用のコピーと[削除前の件数](#operational-considerations)を先に確認してください。

## サポートする条件の例 {#supported-predicate-examples}

`device_lookup` には文字列の状態、更新時刻、点数、JSON 属性の列があるとします。各例は独立しています。2 番目の例は `OR` を使うため、日付と点数のうち一方の条件に合うだけで削除されます。

```sql
-- 一般列の条件
DELETE FROM device_lookup
WHERE status = 'EXPIRED';

-- 日付と範囲の条件
DELETE FROM device_lookup
WHERE updated_at < TO_DATE('2026-01-01 00:00:00')
   OR score < 10;

-- JSONパス条件
DELETE FROM device_lookup
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') < 2;
```

## 条件のサポート範囲 {#supported-predicates}

| 条件 | 対応 |
|------|:---:|
| `pk_col = value` | O |
| `non_pk_col = value` | O |
| `<`, `<=`, `>`, `>=`, `<>` | O |
| `BETWEEN` | O |
| `IN`, `NOT IN` | O |
| `LIKE`, `NOT LIKE` | O |
| `AND`, `OR`, `NOT` | O |
| `IS NULL`, `IS NOT NULL` | O |
| `TO_DATE(...)` による日付条件 | O |
| JSON `->`, `JSON_EXTRACT_*`, `JSON_IS_VALID` | O |
| WHERE 句なしの全件削除 | O |

## 運用上の注意事項 {#operational-considerations}

1. `device_lookup` の `EXPIRED` 行の件数が廃止する登録件数と一致するか確認します。

```sql
SELECT COUNT(*)
FROM device_lookup
WHERE status = 'EXPIRED';
```

2. 想定より多い場合や 0 件の場合は条件を見直してください。範囲が正しいことを確認してから、別途削除を実行します。

```sql
DELETE FROM device_lookup
WHERE status = 'EXPIRED';
```

3. 最初の検索を繰り返します。同時変更がなければ、削除行数は最初に数えた件数と一致し、残った対象は 0 件です。異なる場合は、他のアプリが状態を変更したり新規登録したりしていないか確認します。

[テーブルの作成から条件付き更新・削除まで](/ja/dbms/tables/lookup/predicate-update-delete/)を順に実習できます。

## 関連文書 {#related-documentation}

- [LOOKUP の条件付き UPDATE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)
- [LOOKUP SQL/JSON 対応表](/ja/dbms/reference/support-scope-constraints/lookup-sql-json/)
