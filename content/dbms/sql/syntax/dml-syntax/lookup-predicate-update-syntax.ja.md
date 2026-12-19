---
type: dbms
title: LOOKUP で条件に合う行を更新する
weight: 30
toc: true
description: WHERE と SET を組み合わせ、拠点ごとの装置状態の変更、既存の得点への加算、JSON 属性の更新を行います。
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
---

{{< dbms_since "v8.7.0" >}}

同じ拠点の装置の状態を一括変更できます。`WHERE` で主キーを指定すると 1 行を選び、一般の条件式を指定すると一致するすべての行を変更します。

<a id="syntax"></a>

## 構文 {#syntax-2}

```text
UPDATE table_name
   SET column_name = expression [, column_name = expression ...]
 WHERE predicate;
```

LOOKUP の `UPDATE` には `WHERE` が必要です。省略すると `ERR-02190` が発生します。このエラーが出たら条件の指定漏れとテーブルの種類を先に確認してください。8.7.0 からは LOOKUP の主キー以外の列にも条件を指定できます。

## サポートする条件の例 {#supported-predicate-examples}

以下の `device_lookup` には拠点、状態、点数、メモ、JSON 属性の列があるとします。最初の例はソウルで待機中の装置だけが対象です。他の拠点の待機中の装置とソウルの稼働中の装置はそのまま残ります。

```sql
-- 一般列の条件
UPDATE device_lookup
SET status = 'ACTIVE'
WHERE site = 'SEOUL' AND status = 'READY';

-- 範囲と文字列の条件
UPDATE device_lookup
SET score = score + 10
WHERE score BETWEEN 10 AND 80
  AND note LIKE 'sensor-%';

-- JSONパス条件
UPDATE device_lookup
SET meta = JSON_SET(meta, '$.state', 'active')
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') >= 3;
```

`SET` の右辺では現在行の値を参照できます。以下の例ではグループ A と B の既存の点数に 1 ずつ加えます。再実行するとさらに 1 が加わるので、通信が切れたら保存済みの点数を確認してから再試行してください。

```sql
UPDATE device_lookup
SET score = score + 1
WHERE group_name IN ('A', 'B');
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

## 制約 {#constraints}

- 主キーは `SET` で変更できません。
- 条件に合う行が複数あればすべて更新されます。実行前に同じ条件で行数と値を確認します。
- JSON パス文字列は単一引用符（`'$.key'`）で記述します。二重引用符は SQL 識別子として解釈されます。
- 数値の JSON 値を比較する場合は、`JSON_EXTRACT_INTEGER`、`JSON_EXTRACT_DOUBLE` などの型別関数を推奨します。

## 関連文書 {#related-documentation}

- [テーブルの作成から条件付き変更の結果確認まで](/ja/dbms/tables/lookup/predicate-update-delete/)
- [LOOKUP の条件付き DELETE](/ja/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)
- [LOOKUP SQL/JSON 対応表](/ja/dbms/reference/support-scope-constraints/lookup-sql-json/)
