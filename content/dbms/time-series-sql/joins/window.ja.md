---
type: docs
title: '14.1.5 WINDOW JOIN: イベントの時間窓を集計する'
weight: 50
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/window/
---

{{< dbms_since "v9.0.0" >}}

前のJOINはイベントごとに観測を**1行**返します。
WINDOW JOINは、イベント時刻を基準とした時間窓の観測を**すべて集めて集計**します。
「アラームの直前1分間の平均回転数」のように、ある時点ではなく区間の特性を調べるときに使います。

`RANGE BETWEEN 60s PRECEDING AND CURRENT ROW` は
`[イベント時刻 − 60秒, イベント時刻]` を表し、**両端を含みます**。

窓には複数行が入るため、右入力の列は集計を通して取得します（例8）。
代表行を1つ選ぶ機能ではなく、TIE方針も使いません。
同時刻に複数行があれば、重複を除かずにそれぞれ集計します。

空の窓では `COUNT(*)` と `COUNT(expr)` は0、AVGとSUMは各関数の空入力規則に従いNULLになります。
値がNULLの実在行は `COUNT(*)` に数えられ、`COUNT(expr)` には数えられません。
「観測がなかった」と「観測はあったが値がNULLだった」を区別するには、両方のCOUNTを取得してください。
右側の時刻などの元の列も、`MAX(m.TIME)` のように集計して取得します。

窓内の同時刻の行はそれぞれ集計します。窓の直前の代表を選ぶ際に `ERR-02391` が出たら、`INCLUDE PREVAILING TIE LAST BY r.SEQ`
のように順序を指定します。 [同順位の解消方法](../../../troubleshooting/tie-conflict/#tie-policies)

## 窓の境界と直前の状態

境界にはPRECEDING、CURRENT ROW、FOLLOWINGを使います。WINDOW JOINはUNBOUNDEDをサポートしません。
NULL境界は空の窓になり、負の幅は0に補正されます。上下限が逆の範囲はエラーです。

既定は `EXCLUDE PREVAILING` です。`INCLUDE PREVAILING` を指定すると、窓が空の場合に
下限直前の状態を1行追加します（例5）。値があまり変わらない信号について、
「窓内に記録はないが、その時点で有効な状態はあった」と表せます。
窓内に実在する行は維持します。取得対象の時刻に複数行がある場合は、別途TIE方針が必要です。

この窓は**時間範囲**に基づきます。行数で範囲を指定する[ROWSウィンドウフレーム](../../rows/)
とは別の機能です。句の順序と引数の制約は、
[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データの過去1分間を集計する](#example-1) | 正常系 |
| 2 | [両端が同じ時刻の窓](#example-2) | 正常系 |
| 3 | [3秒窓の下限を含める](#example-3) | 正常系 |
| 4 | [観測がない窓](#example-4) | 正常系 |
| 5 | [下限より前の状態を追加する](#example-5) | 正常系 |
| 6 | [4秒窓とCOUNT(expr)](#example-6) | 正常系 |
| 7 | [WINDOW JOINにUNBOUNDEDは指定できない](#example-7) | エラー確認 |
| 8 | [右入力の列を集計せずに選択できない](#example-8) | エラー確認 |

## 1. 共通データの過去1分間を集計する {#example-1}

60秒の広い窓なので、多くの観測が含まれます。
21秒のイベントには0、4、8、10、12、16、18秒の7行が入り、平均は `904 / 7 = 129.1428571` です。
イベント時刻が進むにつれ、行数は4 → 7 → 11 → 14 → 16 → 18と増えます。
窓の始点がデータの開始より前なら、存在する観測だけを集計します。
初期区間は標本が少ないため、平均とともにNも確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/01.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 4 | 45 |
| 2 | 7 | 129.1428571 |
| 3 | 11 | 331.6363636 |
| 4 | 14 | 529.4285714 |
| 5 | 16 | 694.5 |
| 6 | 18 | 884.2222222 |

## 2. 両端が同じ時刻の窓 {#example-2}

`0s PRECEDING` は、下限も上限もイベント時刻である1点の窓です。
同じ秒に観測がある10秒と30秒だけが1行を集計します。
それ以外の窓は空なので `COUNT(*)` は0、AVGはNULLになります。
0行とNULLの平均は、その時刻に観測がなかったことを示します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/02.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 0s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 1 | 100 |
| 2 | 0 | NULL |
| 3 | 1 | 900 |
| 4 | 0 | NULL |
| 5 | 0 | NULL |
| 6 | 0 | NULL |

## 3. 3秒窓の下限を含める {#example-3}

21秒のイベントの窓は `[18, 21]` で、下限を含むため18秒の観測が1行入ります。
10秒では `[7, 10]` に8秒と10秒が入り平均82、30秒では `[27, 30]` に28秒と30秒が入り平均842です。
下限を含むかどうかは、21秒のイベントで確認できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/03.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 3s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |

## 4. 観測がない窓 {#example-4}

窓を2秒に縮めると、21秒の窓は `[19, 21]` になり、18秒の観測が外れます。
21、41、60秒の窓は空で、`COUNT(*)` は0、平均はNULLになります。
窓幅が収集周期より狭いと、空の窓が増えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/04.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 0 | NULL |
| 3 | 2 | 842 |
| 4 | 0 | NULL |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |

## 5. 下限より前の状態を追加する {#example-5}

例4と同じ2秒窓に `INCLUDE PREVAILING` を追加しています。
空だった21秒の窓には下限直前の18秒の324、41秒には38秒の1444、60秒には50秒の2500が入り、
NULLがなくなります。すでに行があった10、30、46秒の結果は変わりません。
追加する観測は窓の外にあるため、区間平均の意味が変わる点に注意してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/05.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW
INCLUDE PREVAILING
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 1 | 2500 |

## 6. 4秒窓とCOUNT(expr) {#example-6}

4秒窓では46秒の範囲が `[42, 46]` になり、42秒と44秒の2行が入ります。
平均は `(1764 + 1936) / 2 = 1850` です。例4の2秒窓では1行だけで1936でした。
窓幅によって標本数も平均も変わるため、Nを併せて確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/06.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 4s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 2 | 1850 |
| 6 | 0 | NULL |

## 7. WINDOW JOINにUNBOUNDEDは指定できない {#example-7}

WINDOW JOINの境界はイベント時刻を基準とする有限範囲である必要があり、`UNBOUNDED` は使えません。
`60s PRECEDING` のような具体的な期間を指定してください。
先頭から累積したい場合は、[ROWSウィンドウフレーム](../../rows/)を使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/07.json)

```sql
SELECT COUNT(*) FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_WINDOW_UNBOUNDED).
```

## 8. 右入力の列を集計せずに選択できない {#example-8}

`m.VALUE` を集計せずに参照するとエラーになります。
窓に複数行があると、どの行の値を返すか決められないためです。
`AVG(m.VALUE)` や `MAX(m.VALUE)` で集計してください。
1行だけ必要なら[ASOF](../asof/)を使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/window/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN 1s PRECEDING AND CURRENT ROW;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_WINDOW_AGGREGATE).
```
