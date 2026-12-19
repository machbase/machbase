---
type: dbms
title: NEXTVAL
weight: 60
toc: true
funcgroup: セッション
description: LOOKUP テーブルの SEQUENCE 列に次の連番を挿入します。単独の SELECT では使えません。
aliases:
  - /dbms/reference/sql/functions/nextval/
  - /dbms-9.0/reference/sql/functions/nextval/
---

**Machbase 9.0 Standard での実行例**

空の実習用データベースに `V2_SEQ` がないことを確認し、順に実行してください。

```sql
CREATE LOOKUP TABLE V2_SEQ (
    id LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    name VARCHAR(16)
);
INSERT INTO V2_SEQ (id,name) VALUES (NEXTVAL(id), 'pump');
SELECT id, name FROM V2_SEQ;
```

最初の行は番号 1、名前 pump です。増分は INSERT 先のシーケンス列に適用されます。

実習が終わったら、自分で作成したテーブルだけを削除します。

```sql
DROP TABLE V2_SEQ;
```

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

{{< dbms_since "v8.5.0" >}}

`NEXTVAL` は、LOOKUP テーブルの SEQUENCE 列の次の自動増分値を `INT64` で返します。
`INSERT` の値の式でのみ使用できます。

### 構文 {#syntax}

```sql
NEXTVAL(sequence_column)
```

- `sequence_column` は `PROPERTY(SEQUENCE=...)` プロパティで作成された列である必要があります。
- `INSERT` 以外の文脈（SELECT、WHERE など）では使用できません。
- 引数は 1 つだけで、同じ INSERT 先テーブルの SEQUENCE 列を指定します。

---

### シーケンス列を作成する {#create-a-sequence-column}

SEQUENCE 列は、LOOKUP テーブルの `LONG` または `INT64` 列でサポートします。
`PROPERTY(SEQUENCE=1)` は開始値を 1 に指定します。

```sql
CREATE LOOKUP TABLE seq_lookup (
    id   LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    name VARCHAR(64)
);
```

---

### NEXTVAL を使う {#use-nextval}

```sql
-- NEXTVALで自動増分IDを挿入
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-a');
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-b');
INSERT INTO seq_lookup (id, name) VALUES (NEXTVAL(id), 'sensor-c');

-- 結果の確認
SELECT * FROM seq_lookup ORDER BY id;
```

| id | name |
|---:|---|
| 1 | sensor-a |
| 2 | sensor-b |
| 3 | sensor-c |

2 番目の例の実習用テーブルも、自分で作成した場合だけ削除します。

```sql
DROP TABLE seq_lookup;
```

---

### 注意事項 {#considerations}

- `NEXTVAL` は `INSERT` 文でのみ使用できます。
- SEQUENCE 列は**LOOKUP テーブル**専用です。TAG、LOG、VOLATILE、TRANSACTION テーブルでは使用できません。
- `LONG`・`INT64` 以外の型、通常の列、`SELECT`・`WHERE` からの呼び出しはエラーです。
- Sequence 番号はトランザクションのロールバックやエラー発生後も再利用されない場合があり、欠番が生じることがあります。
- DDL の詳細は[LOOKUP テーブルのシーケンス列](/ja/dbms/tables/lookup/sequence-column/)を参照してください。
