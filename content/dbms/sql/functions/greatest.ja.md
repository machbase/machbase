---
type: dbms
title: GREATEST
weight: 246
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 同じ行の複数チャネルの中から最大値を求めます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT GREATEST(3, 9, 4);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `9`

関連項目 · [LEAST](/ja/dbms/sql/functions/least/)

## 引数と制約 {#arguments-and-restrictions}

[LEAST](/ja/dbms/sql/functions/least/)で、このグループの関数の引数の範囲、戻り値、使用例を比較してください。

引数の順序を変えても共通の数値型は同じです。引数に NULL があれば結果は NULL です。

| 入力の組み合わせ | 結果 |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + 数値 | DECIMAL |
| 符号あり整数 + 符号なし整数 | 両方を表せる整数型、なければ DECIMAL |

`9007199254740993` のような LONG の末尾まで保持します。DECIMAL への変換で値が変わるとエラーになります。[CASE の規則](/ja/dbms/sql/syntax/select-syntax/#case-number)と比較してください。

SELECT で型を決められない `GREATEST(NULL, NULL)` などはエラーになる場合があります。`GREATEST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))` のように型を指定すると NULL になります。
