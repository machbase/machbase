---
type: docs
title: '14.1.3 NEAREST JOIN・最も近い観測'
weight: 30
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/nearest/
---

{{< dbms_since "v9.0.0" >}}

[ASOF](../asof/)・[LT](../lt/)が過去だけを見るのに対し、NEARESTは**前後の時間差が最小**の
実測を選びます。未来の観測を待つ必要があるため、即時判定には使えません。
データがそろった後に、イベント時刻の近傍にある観測を調べる用途に使います。

同距離では**過去を優先**します（例6）。これは時刻の選択規則で、同時刻の複数行を
選ぶTIE（例7・8）とは別です。TOLERANCE 5sは前後それぞれ5秒以内を許可し、
省略時は差を制限しません。実際のNULL値と未一致は
[SOURCEとPROVENANCE](../../provenance/)で区別できます。

記述順と引数制約の全定義は、
[時系列JOIN・TIMESTAMP・TIEの全BNF](../../../reference/sql/syntax/time-series-join-syntax/)を参照してください。

先に[共通の準備と後片付け](../../#실습-준비)を確認します。以下はsetup.sql実行後に使います。

基準時刻の前後1秒に実測があると、`TOLERANCE 1s` では過去の値を選びます。観測間は2秒なので `INTERPOLATE JOIN` の `MAX GAP 1s` では NULL です。
[結果を比較](../interpolate/#nearest-or-interpolate)

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データで許容差5秒](#example-1) | 正常系 |
| 2 | [同時刻だけを許可する0秒の許容差](#example-2) | 正常系 |
| 3 | [許容差2秒の境界を含む](#example-3) | 正常系 |
| 4 | [許容差を省略する](#example-4) | 正常系 |
| 5 | [最終WHEREで選択結果を絞る](#example-5) | 正常系 |
| 6 | [同距離では過去の観測を選ぶ](#example-6) | 正常系 |
| 7 | [同時刻の候補から論理順序でFIRSTを選ぶ](#example-7) | 正常系 |
| 8 | [同時刻の候補から論理順序でLASTを選ぶ](#example-8) | 正常系 |
| 9 | [既定のTIE ERRORで重複を検出](#example-9) | エラー確認 |
| 10 | [時間軸のないLOG入力を拒否](#example-10) | エラー確認 |

## 1. 共通データで許容差5秒 {#example-1}

[ASOF例1](../asof/#example-1)と比較すると、21秒では過去18秒の3秒差より近い未来22秒の
1秒差を選び、値は484です。41秒も未来42秒の1764です。46秒は44・48秒が同じ2秒差なので
過去44秒の1936を選びます。60秒は最寄りが50秒で10秒差となりNULLです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 108 | 22 | 484 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 115 | 42 | 1764 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |

## 2. 同時刻だけを許可する0秒の許容差 {#example-2}

0秒の許容差では10秒・30秒だけが同時刻の観測を選び、残りはNULLです。
NEARESTは同時刻を許可するため、[LT例2](../lt/#example-2)のような全行NULLにはなりません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |

## 3. 許容差2秒の境界を含む {#example-3}

境界を含むため46秒は2秒差の44秒を選びます。21・41秒は未来側が1秒差なので上限以内です。
60秒だけは10秒差でNULLになります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |

## 4. 許容差を省略する {#example-4}

距離制限を外すと60秒も50秒の2500を選び、全イベントに値が付きます。どれだけ離れていても
最寄りの観測を使うため、距離自体に意味がある分析では許容差を指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |

## 5. 最終WHEREで選択結果を絞る {#example-5}

例4で選んだイベント1の100、イベント2の484がm.VALUE>500で除外され、4行になります。
他の候補を再選択しないので、この2イベントは結果から消えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

結果は**4行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |

## 6. 同距離では過去の観測を選ぶ {#example-6}

46秒だけを照会し、前後の同距離を確認します。44秒と48秒がいずれも2秒差で、
過去44秒の1936を選びます。同距離時の結果はこの規則で判断してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=5 ORDER BY e.ID;
```

結果は**1行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 5 | 116 | 1936 |

## 7. 同時刻の候補から論理順序でFIRSTを選ぶ {#example-7}

18秒にはSEQ 1の324とSEQ 2の325があります。21秒から最寄り時刻18秒を決めた後も、
その中から行を選ぶ必要があります。FIRSTは324です。最寄り時刻の選択と、
同時刻内で1行を選ぶ処理は別の段階です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |

## 8. 同時刻の候補から論理順序でLASTを選ぶ {#example-8}

TIE LAST BY r.SEQは同じ18秒グループからSEQの大きい325を選びます。
VALUEの大小やINSERT順には依存しません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |

## 9. 既定のTIE ERRORで重複を検出 {#example-9}

TIE省略時はERRORです。同時刻の2候補を任意に選ばず診断します。
例7・8のFIRST/LASTと一意な順序キーを指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/09.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: NEAREST JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

前後が等距離なら過去を優先します。選択時刻に複数の観測がある場合は `TIE LAST BY r.SEQ` などで1行を選びます。
[同順位の解消方法](../../../troubleshooting/tie-conflict/#resolve)

<details>
<summary>旧診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](../../../troubleshooting/tie-conflict/#compatibility)

</details>

## 10. 時間軸のないLOG入力を拒否 {#example-10}

TIMEという列名だけではLOGの時間軸は決まりません。LOGと派生入力には
TIMESTAMP(TIME)を指定します。例7のように宣言すれば正常に実行できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/10.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e NEAREST JOIN TS13_TIES r ON e.NAME=r.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
