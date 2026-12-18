---
type: dbms-v2
title: FIRST_NOT_NULL
weight: 241
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 並べ替えた測定値から最初の有効な観測値を選びます。先頭行が NULL でも利用できます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT FIRST_NOT_NULL(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `10`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

入力順で最初の NULL でない value を返します。時刻で自動ソートしません。

value の型を保持し、DECIMAL の精度と小数部の桁数、ARRAY のペイロードも維持します。入力が空の場合と、すべての value が NULL の場合は NULL を返します。FLOAT と DOUBLE の NaN や Inf は SQL の NULL と区別します。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は 20 です。
