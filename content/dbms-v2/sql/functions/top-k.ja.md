---
type: dbms-v2
title: TOP_K
weight: 314
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 出現頻度の高い値とその件数を調べます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT TOP_K(v, 2)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `20:2,10:1`

20 は 2 回出現します。出現頻度が同じ候補の中では、小さい値の 10 が先に選ばれます。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`TOP_K(value, k)` は、頻度の高い `k` 個の数値を `value:count` 形式の文字列で返します。

```sql
TOP_K(value, k)
```

- `value` は数値型である必要があります。
- `k` は正の整数定数である必要があります。
- `NULL` 値は無視します。
- 戻り値の型は `VARCHAR` です。
- 頻度の降順、頻度が同じ場合は値の昇順でソートします。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT TOP_K(alarm_code, 3)
FROM V2F_EVENT_LOG;
```

6 行のアラームコードは 1、2、2、3、2、1 です。出現頻度の高いコードから表示されます。

```text
2:3,1:2,3:1
```

例えば `2:3` はコード 2 が 3 回出現したことを示します。別の入力でコード 101 が 532 回、205 が 317 回、301 が 90 回出現した場合は `101:532,205:317,301:90` と表示されます。
