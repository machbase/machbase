---
type: docs
title: '13.1.4 INTERPOLATE JOIN: 実測値の間を線形補間する'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/joins/interpolate/
---

{{< dbms_since "v8.9.0" >}}

前の3種類のJOINは、保存された観測を1つ**選択**します。
INTERPOLATE JOINは、基準時刻を挟む2つの実測値から値を**計算**します。
温度や圧力のように連続的に変化する信号について、イベント発生時の値を推定できます。

返される値は実測値ではありません。元の観測と混在させると、測定していない値を
測定済みと誤認しやすくなります。補間した行を区別するには
[SOURCEとPROVENANCE](../../provenance/)を併用してください。
状態コードやバルブの開閉など、中間値に意味がない信号にはASOFまたはLTを使います。

21秒の値は `324 + (484 - 324) × (21 - 18) / (22 - 18) = 444` です。

`MAX GAP` は、**左右の実測時刻の間隔全体**に対する上限です。
基準時刻から各実測時刻までの許容半径ではありません。21秒から左右が3秒と1秒離れていても、
判定する間隔は4秒です。上限と等しい間隔は許可されます（例2）。

同じ時刻の実測値があれば、その値を使い、もう一方の実測値は必要ありません。
完全一致がなく、片側の実測値がない場合や間隔が上限を超える場合はNULLになります。
端の値を延長する外挿は行いません。

## 型と入力範囲

数値スカラーと、実際の長さが等しい数値ARRAYを補間します。
整数、FLOAT、DOUBLEの結果はDOUBLEに、数値ARRAYはDOUBLE ARRAYに昇格します。
DECIMALは整数桁を維持しながら補間用の精度を拡張します。文字列は補間しません。
端点の値がNULLの場合、その値は補間できません。

右入力から直接参照できる出力は、`COLUMNS` に指定した列に限られます（例8）。
補間しない列を暗黙に取得することはありません。
入力範囲を絞る場合は、最終WHEREで `m.TIME` を条件にするのではなく、
右入力のサブクエリー内で絞ってください。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

ARRAYの両端点は、実際の要素数が等しくなければなりません。
宣言上限が同じでも実際の長さが異なると補間エラーになります。
長さが等しい配列は要素ごとに補間し、NULL要素の位置を維持します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データの実測値を補間する](#example-1) | 正常系 |
| 2 | [MAX GAPと等しい間隔を許可する](#example-2) | 正常系 |
| 3 | [最大間隔を超える補間はNULLになる](#example-3) | 正常系 |
| 4 | [完全一致にはもう一方の端点が不要](#example-4) | 正常系 |
| 5 | [ARRAYとDECIMALを補間する](#example-5) | 正常系 |
| 6 | [右入力が空でも左の行を残す](#example-6) | 正常系 |
| 7 | [0のMAX GAPは指定できない](#example-7) | エラー確認 |
| 8 | [COLUMNSにない右入力の列は直接選択できない](#example-8) | エラー確認 |

## 1. 共通データの実測値を補間する {#example-1}

10秒と30秒には同時刻の実測があり、100と900をそのまま使います。
21秒は18秒（324）と22秒（484）から444、41秒は38秒（1444）と42秒（1764）から1684、
46秒は44秒（1936）と48秒（2304）から2120になります。
60秒は右側の実測がなくNULLです。最後の値を延長して外挿することはありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 120s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | EVENT_S | INTERPOLATED_VALUE |
| --- | --- | --- |
| 1 | 10 | 100 |
| 2 | 21 | 444 |
| 3 | 30 | 900 |
| 4 | 41 | 1684 |
| 5 | 46 | 2120 |
| 6 | 60 | NULL |

## 2. MAX GAPと等しい間隔を許可する {#example-2}

補間に使う3組は18〜22秒、38〜42秒、44〜48秒で、いずれも間隔は4秒です。
`MAX GAP 4s` は境界を含むため、例1と同じ結果になります。
上限値を含むことを確認する際の基準として使えます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | 444 |
| 3 | 900 |
| 4 | 1684 |
| 5 | 2120 |
| 6 | NULL |

## 3. 最大間隔を超える補間はNULLになる {#example-3}

`MAX GAP 3s` に縮めると、4秒間隔の3組はすべて上限を超え、21、41、46秒はNULLになります。
10秒と30秒には同時刻の実測があり、もう一方の実測が不要なため値が残ります。
観測の少ない区間を無理に補間しないよう、`MAX GAP` は実際の収集周期に合わせて指定してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 3s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | NULL |
| 3 | 900 |
| 4 | NULL |
| 5 | NULL |
| 6 | NULL |

## 4. 完全一致にはもう一方の端点が不要 {#example-4}

`MAX GAP` を1ナノ秒まで縮めても10秒のイベントは100を返します。
同時刻の実測があれば補間は不要で、もう一方の実測を探さないためです。
`MAX GAP` は補間が必要な場合に適用されます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

結果は**1行**です。

| ID | VALUE |
| --- | --- |
| 1 | 100 |

## 5. ARRAYとDECIMALを補間する {#example-5}

数値スカラーだけでなく、数値ARRAYとDECIMALも補間できます。
ID 1は0秒と2秒の中間なので、Vは20と24の間の22、ARRAYは `[0,10]` と `[2,12]` を
要素ごとに補間した `[1.0, 11.0]`、DECIMALは20.50と24.50の間の22.5になります。
ID 2は2秒と5秒の間の3秒地点で、Vは26です。

ID 3は最後の実測である5秒より後の9秒なので右端点がなく、ID 4はKが2で対応する右入力がないため、
どちらもNULLになります。整数とARRAYはDOUBLE系に昇格し、DECIMALは整数桁を維持して精度を拡張します。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/05.json)

```sql
SELECT l.ID,r.V,r.AR,r.D FROM TS13_REF l TIMESTAMP(TIME) WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_RAW r TIMESTAMP(TIME) WITH SOURCE(ID(ID)) ON l.K=r.K COLUMNS(r.V,r.AR,r.D) MAX GAP 4s ORDER BY l.ID;
```

結果は**4行**です。

| ID | V | AR | D |
| --- | --- | --- | --- |
| 1 | 22 | [1.0, 11.0] | 22.500000000000000 |
| 2 | 26 | [3.0, 13.0] | 26.500000000000000 |
| 3 | NULL | NULL | NULL |
| 4 | NULL | NULL | NULL |

## 6. 右入力が空でも左の行を残す {#example-6}

右入力を `ID<0` で絞り、0行にしています。
左のイベントは残り、値だけがNULLになります。
補間の根拠がない値を0や直前値で自動的に置き換えることはありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

結果は**1行**です。

| ID | VALUE |
| --- | --- |
| 2 | NULL |

## 7. 0のMAX GAPは指定できない {#example-7}

`MAX GAP` は0より大きい値が必要です。0では補間を許可する区間がなく、指定は拒否されます。
`5m` のような正の固定期間、または括弧内に正の整数ナノ秒式を指定してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```

## 8. COLUMNSにない右入力の列は直接選択できない {#example-8}

`COLUMNS(m.VALUE)` にVALUEだけを指定し、SELECTで `m.ID` も参照するとエラーになります。
補間値は2つの実測値から計算した値なので、出所を1つの元行IDで表せないためです。
状態コードなど補間できない列が必要な場合は、[ASOF](../asof/)または[LT](../lt/)で別に取得してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/joins/interpolate/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```
