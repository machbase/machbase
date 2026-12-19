---
type: dbms
title: NTILE
weight: 276
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 並べ替えた行を指定数のグループにできるだけ均等に割り振ります。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, NTILE(2) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `INTEGER`

| ID | 結果 |
|---:|---:|
| 1 | 1 |
| 2 | 1 |
| 3 | 1 |
| 4 | 2 |
| 5 | 2 |

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms/query/rows/)
