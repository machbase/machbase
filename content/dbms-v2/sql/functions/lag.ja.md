---
type: dbms-v2
title: LAG
weight: 255
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 前の行の値を読み取り、現在の行との差を計算します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, LAG(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `DOUBLE`

| ID | 結果 |
|---:|---:|
| 1 | NULL |
| 2 | 10 |
| 3 | 20 |
| 4 | 20 |
| 5 | 50 |

ID 1 には前の行がありません。ID 5 は自身の値が NULL でも、直前の ID 4 の値 50 を読み取れます。

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms-v2/query/rows/)
