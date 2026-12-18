---
type: dbms-v2
title: STDDEV_POP
weight: 306
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 測定した母集団全体の標準偏差を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT STDDEV_POP(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `15`

関連項目 · [STDDEV](/ja/dbms-v2/sql/functions/stddev/)

## 引数と制約 {#arguments-and-restrictions}

[STDDEV](/ja/dbms-v2/sql/functions/stddev/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
