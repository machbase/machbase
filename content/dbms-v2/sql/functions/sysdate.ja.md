---
type: dbms-v2
title: SYSDATE
weight: 311
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 括弧なしの擬似列を使い、現在時刻を DATETIME として取得します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SYSDATE;
```

**この入力の結果型**  `DATETIME`

結果は接続ユーザー、セッション、実行時刻に応じて変わります。

関連項目 · [NOW](/ja/dbms-v2/sql/functions/now/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

SYSDATE は関数ではなく疑似列で、現在のシステム時刻を返します。

NOW は SYSDATE と同じ機能で、利便性のために提供します。

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW;

SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```
