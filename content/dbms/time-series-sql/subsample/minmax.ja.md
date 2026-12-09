---
type: docs
title: '13.4.2 MINMAX: 区間ごとの極値を保つ'
weight: 20
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/minmax/
---

{{< dbms_since "v8.9.0" >}}

振動や電流のように上下動の速い信号を平均すると、ピークが見えなくなります。
MINMAXは時間区間ごとに**最小値の行と最大値の行**を残し、振幅を保ちます。

[M4](../m4/)と異なり、区間の先頭と末尾を保持する規則はありません。
区間ごとに2行で済みますが、最後の観測が外れることがあります（例2）。
線を区間の末尾まで描く必要があればM4を使ってください。
引数の形式は `minmax(value, target)` です。

## 動作

全体の時間範囲を **target / 2個の区間**に分割し、区間ごとに最小値行と最大値行を選びます。
割り算の商を使い、0なら1区間にします。同じ行が最小と最大を兼ねる場合は1回だけ残します。

分割は行数ではなく時刻に基づきます。収集間隔が不規則なら、区間ごとの行数も異なります。

## 引数と制約

| 項目 | 内容 |
|---|---|
| value | 大小を比較する数値式。DECIMAL引数はサポートしません。 |
| target | 2〜2147483647の整数。 |
| 除外する入力 | NULL時刻と、NULL、NaN、Infの値は候補から除外します。 |
| 保持する列 | 選択した行のDECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使わない[UNIFORM](../uniform/)と[CADENCE](../cadence/)は、値にかかわらず行を数えるため、
NULLやNaNの行も候補に含めます。句の順序と引数の制約は、
[SUBSAMPLE句とウィンドウ形式のBNF](../../../reference/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列をSELECTに直接含める必要があります（例5）。
以下のTIME_NSは、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号とMINMAXの選択点](/assets/dbms-8.9/time-series-sql/plots/minmax.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [2区間から最小値と最大値を選ぶ](#example-1) | 正常系 |
| 2 | [全区間から最高点と最低点を選ぶ](#example-2) | 正常系 |
| 3 | [3区間に分けて選ぶ](#example-3) | 正常系 |
| 4 | [無効なアルゴリズム引数](#example-4) | エラー確認 |
| 5 | [時刻を出力しない句形式は使えない](#example-5) | エラー確認 |

## 1. 2区間から最小値と最大値を選ぶ {#example-1}

target=4では `4 / 2 = 2` 区間です。
7秒の範囲を半分に分けると、前半はID 0〜3、後半はID 4〜7になります。
前半では最小のID 0（V=0）と最大のID 3（V=7）、後半では最小のID 4（V=−1）と最大のID 5（V=5）を選びます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/minmax/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4) ORDER BY TIME;
```

結果は**4行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |

## 2. 全区間から最高点と最低点を選ぶ {#example-2}

target=2では1区間なので、全体の最大ID 3（V=7）と最小ID 4（V=−1）だけが残ります。
先頭のID 0と末尾のID 7はありません。
MINMAXは両端を保持しないため、この結果で線を描くと3秒から4秒までしか表示されません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/minmax/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,2) ORDER BY TIME;
```

結果は**2行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |

## 3. 3区間に分けて選ぶ {#example-3}

target=6では `6 / 2 = 3` 区間です。
各区間の最小と最大としてID 0と1、ID 3と4、ID 5と6の計6行を選びます。
区間を増やすと変化を細かく追えますが、この場合も最後のID 7は外れます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/minmax/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,6) ORDER BY TIME;
```

結果は**6行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |

## 4. 無効なアルゴリズム引数 {#example-4}

targetは2以上です。1では最小と最大を指定できずエラーになります。
MINMAX、M4、LTTBのtargetは2以上、CADENCEのstrideは1以上、SDTの許容偏差は有限の0以上です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/minmax/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,1);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```

## 5. 時刻を出力しない句形式は使えない {#example-5}

TIMESTAMP()で指定した時刻列がSELECTに含まれていないためエラーになります。
結果から選択時刻を確認できないためです。例1のようにTIMEをSELECTに含めてください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/minmax/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
