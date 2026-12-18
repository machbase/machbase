---
type: dbms-v2
title: LAST_VALUE
weight: 258
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 現在のウィンドウフレームの末尾の値を読み取ります。パーティションの最後の値とは異なる場合があります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT id, LAST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**この入力の結果型**  `INTEGER`, `DOUBLE`

| ID | 結果 |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 20 |
| 4 | 50 |
| 5 | NULL |

既定の累積フレームは現在行で終わるので、各結果は現在行の値です。パーティション全体を対象にするには終了境界を明示してください。

## フレームと並べ替え条件 {#frames-and-sort-order}

[ウィンドウ関数と OVER](/ja/dbms-v2/sql/syntax/window-function-over-syntax/)・[行ごとの累積計算](/ja/dbms-v2/query/rows/)
