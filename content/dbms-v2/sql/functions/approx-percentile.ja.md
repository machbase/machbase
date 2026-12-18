---
type: dbms-v2
title: APPROX_PERCENTILE
weight: 207
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 大量の測定値から指定した分位点を近似します。正確な境界が必要な場合は PERCENTILE_CONT や PERCENTILE_DISC と比べます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT APPROX_PERCENTILE(v, 0.95)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `45.5`

小さな標本でも厳密な分位点と異なることがあります。入力データの分布に合わせて近似値を比較してください。

関連項目 · [APPROX_MEDIAN](/ja/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/ja/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/ja/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/ja/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/ja/dbms-v2/sql/functions/approx-p95/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

```
APPROX_PERCENTILE
APPROX_MEDIAN
APPROX_P05
APPROX_P10
APPROX_P90
APPROX_P95
```

これらの関数は、元の値をすべてソートせず、サイズを制限した要約情報を保持して分位点を近似します。入力データ量が非常に多く、わずかな誤差を許容できる場合に便利です。

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P05(value)
APPROX_P10(value)
APPROX_P90(value)
APPROX_P95(value)
```

- `value` は数値型である必要があります。
- `ratio` は `0.0` 以上 `1.0` 以下の定数である必要があります。
- 戻り値の型は `DOUBLE` です。
- `NULL` 値は無視します。

`APPROX_MEDIAN(value)` は近似中央値です。`APPROX_P05`、`APPROX_P10`、`APPROX_P90`、`APPROX_P95` はよく使う分位点の短縮形です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms) AS amedian,
       APPROX_P05(latency_ms) AS ap05
FROM V2F_API_LOG;
```
