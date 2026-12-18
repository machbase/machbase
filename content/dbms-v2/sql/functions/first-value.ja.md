---
type: dbms-v2
title: FIRST_VALUE
weight: 242
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: ウィンドウフレームの先頭の値を読み取ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, FIRST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `DOUBLE`

| ID | 結果 |
|---:|---:|
| 1 | 10 |
| 2 | 10 |
| 3 | 10 |
| 4 | 10 |
| 5 | 10 |

すべてのフレームの先頭行が ID 1 なので、戻り値は 10 です。

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms-v2/query/rows/)
