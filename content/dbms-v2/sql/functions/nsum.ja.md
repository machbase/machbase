---
type: dbms-v2
title: NSUM
weight: 275
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 大きさの異なる測定値の合計を誤差補正付きで求め、同じ入力の単純な合計と比較します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT NSUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `100`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Neumaier アルゴリズムで、大きさの異なる値を加算するときの誤差を補正します。

入力の数値を DOUBLE に変換して累積し、結果も DOUBLE で返します。NULL と非有限値は除外します。有効な入力がない場合や、累積・最終結果が非有限値になる場合は NULL です。整数と DECIMAL も
DOUBLE への変換精度の制約を受けるため、すべての入力で正確な合計を保証するものではありません。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT は 1 です。
