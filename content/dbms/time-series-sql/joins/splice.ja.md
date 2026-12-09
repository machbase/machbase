---
type: docs
title: '13.1.8 SPLICE JOIN: 両側の観測の変化時点を並べる'
weight: 80
toc: true
aliases:
  - /dbms-8.9/time-series-sql/joins/splice/
---

{{< dbms_since "v8.9.0" >}}

ここまでのJOINは左行を基準に結果を作ってきました。
SPLICE JOINは片側を基準にせず、**両側の時刻を合わせた時間軸**を作ります。
どちらかに新しい観測が現れるたびに1行を作り、反対側はその時点の直前の状態を保持します。

2つの信号を同じ時間軸に並べ、変化のたびに両側がどの状態だったかを確認できます。
同時刻の変化は1行にまとめます。

このため、**同じeventが複数行に繰り返し現れます**。
21秒のイベントはmotorが22、24、28秒で変化するたびに再登場します（例3）。
左の行数と結果行数が一致しない点に注意してください。

実習データではmotorの観測時刻が18個、eventが6個あります。
10秒と30秒は両側に存在して1行にまとまるので、時刻の和集合は `18 + 4 = 22` 行です（例1）。

motorは0秒からありますが、最初のeventは10秒です。
0、4、8秒の行ではevent側がNULLになります（例5）。
この3行を除くと19行になります（例2）。**19行はフィルター後の件数であり、SPLICEの固定件数ではありません。**

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [全変化時点の22行を取得する](#example-1) | 正常系 |
| 2 | [eventがある区間の19行を取得する](#example-2) | 正常系 |
| 3 | [21秒のイベントが持ち越される区間を確認する](#example-3) | 正常系 |
| 4 | [右側がない変化時点を確認する](#example-4) | 正常系 |
| 5 | [最初のeventより前のmotorを確認する](#example-5) | 正常系 |
| 6 | [最後のイベントと直前のmotor状態を確認する](#example-6) | 正常系 |
| 7 | [ONキーに不等号は使えない](#example-7) | エラー確認 |
| 8 | [明示的な時間軸のない入力は使えない](#example-8) | エラー確認 |

## 1. 全変化時点の22行を取得する {#example-1}

フィルターを付けず、時刻の和集合全体を取得します。
先頭3行は最初のevent（10秒）より前のmotor観測で、EVENT_IDはNULLです。
event 1（10秒）はmotor 104、105、106、107と対応して4行に現れます。
10秒のevent発生後にmotorが12、16、18秒でさらに3回変化するためです。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/01.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**22行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |

## 2. eventがある区間の19行を取得する {#example-2}

`e.ID IS NOT NULL` により、eventのない先頭3行を除くと19行になります。
「イベントが一度でも発生した後」の区間を調べる場合に使います。
両側の全区間を確認するなら、例1のようにフィルターなしで取得してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NOT NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**19行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |

## 3. 21秒のイベントが持ち越される区間を確認する {#example-3}

event 2（21秒）だけを取得すると4行になります。
21秒ではmotorの直前の状態、18秒の324が付き、その後motorが22、24、28秒で変わるたびに
**同じevent 2が再び現れます**。
結果のevent行数を発生件数として数えると重複して過大になります。
発生件数は元のテーブルを直接集計してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=2 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**4行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |

## 4. 右側がない変化時点を確認する {#example-4}

`m.ID IS NULL` の行は0行です。
motorは0秒から記録され、すべてのevent時刻ですでに直前の状態が存在するためです。
片側の記録が遅く始まる場合は、その前の区間がNULLになります（例5）。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**0行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |

## 5. 最初のeventより前のmotorを確認する {#example-5}

`e.ID IS NULL` で取得すると、motorだけがある0、4、8秒の3行が返ります。
SPLICEは両側の時刻を合わせるため、片側だけが存在する区間も残します。
この3行は「まだイベントがなかった」ことを示しています。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**3行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |

## 6. 最後のイベントと直前のmotor状態を確認する {#example-6}

event 6（60秒）は1行だけです。60秒以降にmotorの観測がないためです。
値は最後のmotor観測、50秒の2500を保持しています。
10秒前の値が現在の状態として見えるので、時間軸の末尾ではmotor側の時刻も取得し、
状態がどれだけ古いかを確認してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=6 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**1行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 6 | 118 | 2500 |

## 7. ONキーに不等号は使えない {#example-7}

`ON e.VALUE>m.VALUE` のような不等号条件は拒否されます。
SPLICEのONは、どの系列同士を組み合わせるかを決める等価比較である必要があります。
値の条件で候補を絞る場合は、右入力サブクエリーのWHEREに記述してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```

## 8. 明示的な時間軸のない入力は使えない {#example-8}

TS13_LとTS13_RはLOGテーブルで、時間軸が自動では決まりません。
両側に `TIMESTAMP(TIME)` を指定してください。
SPLICEは両入力の時刻を合わせるため、片側だけの指定では足りません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/splice/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
