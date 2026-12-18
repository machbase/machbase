---
type: dbms-v2
title: ARG_MAX
weight: 209
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 最大の測定値を記録した行の ID を求めます。最大値が複数あるときの選択規則も確認してください。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT ARG_MAX(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `4`

最大の測定値は 50 です。第 1 引数に ID を指定しているため、該当する行の ID である 4 を返します。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_max_call> ::= "ARG_MAX" "(" <value> "," <key> ")"
```

NULL と NaN を除く key が最大の行の value を返します。同じ key では先に入力された行を保持します。

value の型を保持し、DECIMAL の精度・scale と ARRAY のペイロードも維持します。空の入力は NULL です。選択した行の value が NULL なら、そのまま返します。key には整数、浮動小数点、DECIMAL、
DATETIME、VARCHAR、IPv4/IPv6 を使えます。BOOL、TEXT、BINARY、JSON、VECTOR、ARRAY key はエラーです。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ARG_MAX(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は NULL です。
