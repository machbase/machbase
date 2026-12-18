---
type: dbms-v2
title: LEAD
weight: 259
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 次の行の値を現在の行の値と並べて表示します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, LEAD(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `DOUBLE`

| ID | 結果 |
|---:|---:|
| 1 | 20 |
| 2 | 20 |
| 3 | 50 |
| 4 | NULL |
| 5 | NULL |

ID 4 の次の行には実際に NULL が入っています。ID 5 には次の行がありません。両者を区別するには ID も併せて比較します。

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms-v2/query/rows/)
