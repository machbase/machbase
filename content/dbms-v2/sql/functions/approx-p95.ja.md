---
type: dbms-v2
title: APPROX_P95
weight: 206
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 遅延時間の 95 パーセンタイルを近似します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT APPROX_P95(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `45.5`

関連項目 · [APPROX_PERCENTILE](/ja/dbms-v2/sql/functions/approx-percentile/) · [APPROX_MEDIAN](/ja/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/ja/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/ja/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/ja/dbms-v2/sql/functions/approx-p90/)

## 引数と制約 {#arguments-and-restrictions}

[APPROX_PERCENTILE](/ja/dbms-v2/sql/functions/approx-percentile/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
