---
type: dbms-v2
title: DENSE_RANK
weight: 232
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 同じ値に同じ順位を付け、その後の順位を飛ばさずに割り当てます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, DENSE_RANK() OVER (ORDER BY v NULLS LAST)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `LONG`

| ID | 結果 |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 2 |
| 4 | 3 |
| 5 | 4 |

同率 2 位の次の順位は 3 です。[RANK](/ja/dbms-v2/sql/functions/rank/)の結果と比較してください。

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms-v2/query/rows/)
