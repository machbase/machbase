---
type: dbms-v2
title: NOW
weight: 274
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 括弧なしの擬似列 NOW と、トランザクションの基準時刻を返す NOW() を区別します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT NOW, NOW();
```

**この入力の結果型**  `DATETIME`, `DATETIME`

結果は接続ユーザー、セッション、実行時刻に応じて変わります。

最初の式は括弧なしの擬似列で、2 番目の式は現在のトランザクションの基準時刻を返します。

関連項目 · [SYSDATE](/ja/dbms-v2/sql/functions/sysdate/)

## 引数と制約 {#arguments-and-restrictions}

[SYSDATE](/ja/dbms-v2/sql/functions/sysdate/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。
