---
type: dbms-v2
title: APPROX_MEDIAN
weight: 202
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 値を並べて厳密な中央値を求める必要があるか、近似値で十分かを判断します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT APPROX_MEDIAN(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `20`

関連項目 · [APPROX_PERCENTILE](/ja/dbms-v2/sql/functions/approx-percentile/) · [APPROX_P05](/ja/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/ja/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/ja/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/ja/dbms-v2/sql/functions/approx-p95/)

## 引数と制約 {#arguments-and-restrictions}

[APPROX_PERCENTILE](/ja/dbms-v2/sql/functions/approx-percentile/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
