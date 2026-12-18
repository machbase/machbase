---
type: dbms-v2
title: VAR_POP
weight: 332
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 母集団全体の分散を計算します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT VAR_POP(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `225`

関連項目 · [VARIANCE](/ja/dbms-v2/sql/functions/variance/)

## 引数と制約 {#arguments-and-restrictions}

[VARIANCE](/ja/dbms-v2/sql/functions/variance/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
