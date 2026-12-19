---
type: dbms
title: LAST
weight: 256
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 時刻が最も遅い行、または連番が最も大きい行の値を選びます。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT LAST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `NULL`

最後の ID 5 の値は NULL です。最後に値があった行を選びたい場合は[LAST_NOT_NULL](/ja/dbms/sql/functions/last-not-null/)と比較してください。

関連項目 · [FIRST](/ja/dbms/sql/functions/first/)

## 引数と制約 {#arguments-and-restrictions}

[FIRST](/ja/dbms/sql/functions/first/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
