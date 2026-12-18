---
type: dbms-v2
title: PERCENTILE_DISC
weight: 283
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 並べ替えた実測値の中から指定した分位点の値を選びます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT PERCENTILE_DISC(v, 0.75)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `20`

関連項目 · [PERCENTILE_CONT](/ja/dbms-v2/sql/functions/percentile-cont/)

## 引数と制約 {#arguments-and-restrictions}

[PERCENTILE_CONT](/ja/dbms-v2/sql/functions/percentile-cont/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
