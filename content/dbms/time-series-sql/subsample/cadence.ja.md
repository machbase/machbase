---
type: docs
title: '13.4.5 CADENCE: 一定の行間隔で選ぶ'
weight: 50
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/cadence/
---

{{< dbms_since "v8.9.0" >}}

CADENCEは「n行に1行」の固定間隔で間引きます。
値や時刻の大きさではなく行順を数える単純な方式で、ログの概観や一定比率の標本抽出に適しています。

[UNIFORM](../uniform/)は総件数を指定しますが、CADENCEは何行ごとに選ぶかを指定します。
データが増えてもUNIFORMの目標件数は変わらず、CADENCEの結果件数は入力とともに増えます。

## 動作

`cadence(stride[, seed])` は次の手順で選びます。

1. 最初の行を残します。
2. stride + seedの位置を選び、以降stride行ごとに選びます。
3. 最後の行を残します。

結果はstrideの倍数位置だけではありません。両端も含めるため、末尾の区間がstrideより短い場合は、
最後に選んだ位置と末尾が連続することもあります（例1）。
ただし、strideが入力件数より大きい場合は最初の1行だけになります。

seedは乱数の種ではなく、**最初の選択位置を後ろへずらすオフセット**です。
省略時は0で、同じ入力と引数には同じ結果を返します。

## 引数と制約

| 項目 | 内容 |
|---|---|
| stride | 1〜2147483647の整数。 |
| seed | 省略可能な整数オフセット。既定は0。 |
| 数える行 | 値によらず行を数え、NULLやNaNの値も候補に含めます。 |
| 保持する列 | 選択した行のDECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使う[LTTB](../lttb/)、[MINMAX](../minmax/)、[M4](../m4/)は、
NULL時刻とNULL、NaN、Infの値を候補から除外します。

句の順序と引数の制約は、[SUBSAMPLE句とウィンドウ形式のBNF](../../../reference/sql/syntax/subsample-syntax/)を参照してください。
句形式では、指定した時刻列をSELECTに直接含める必要があります（例5）。
以下のTIME_NSは、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号とCADENCEの選択点](/assets/dbms-8.9/time-series-sql/plots/cadence.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [3行間隔で選び、末尾も残す](#example-1) | 正常系 |
| 2 | [seed=0を明示して2行間隔で選ぶ](#example-2) | 正常系 |
| 3 | [stride=1なら全行を選ぶ](#example-3) | 正常系 |
| 4 | [無効なアルゴリズム引数](#example-4) | エラー確認 |
| 5 | [時刻を出力しない句形式は使えない](#example-5) | エラー確認 |
| 6 | [stride=3とseed=1を指定する](#example-6) | 正常系 |

## 1. 3行間隔で選び、末尾も残す {#example-1}

最初のID 0を残し、3行ごとにID 3、ID 6を選びます。
次の位置9は範囲を超えるため、最後のID 7を追加して4行になります。
ID 6とID 7が連続するのは、末尾も保持するためです。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3) ORDER BY TIME;
```

結果は**4行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 2. seed=0を明示して2行間隔で選ぶ {#example-2}

seed=0は省略時と同じです。2行ごとにID 0、2、4、6を選び、最後のID 7も加わって5行になります。
strideを小さくすると結果の件数は増えます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(2,0) ORDER BY TIME;
```

結果は**5行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 3. stride=1なら全行を選ぶ {#example-3}

stride=1は1行ごとの選択なので、入力8行がすべて残ります。
間引かない場合と同じで、行数は減りません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(1) ORDER BY TIME;
```

結果は**8行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 4. 無効なアルゴリズム引数 {#example-4}

strideは1以上です。0では間隔がなく、エラーになります。
CADENCEのstrideは1以上、LTTB、MINMAX、M4、UNIFORMのtargetは2以上、SDTの許容偏差は有限の0以上です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(0);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```

## 5. 時刻を出力しない句形式は使えない {#example-5}

TIMESTAMP()で指定した時刻列がSELECTにないためエラーになります。
結果から選択時刻を確認できないためです。例1のようにTIMEをSELECTに含めてください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 6. stride=3とseed=1を指定する {#example-6}

seed=1は最初の選択位置を `stride + seed = 4` にずらします。
ID 3の代わりにID 4を選び、次の位置は末尾に到達するため、両端ID 0とID 7を合わせて3行です。
例1と比較すると、seedが選択位置をずらす効果を確認できます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/subsample/cadence/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3,1) ORDER BY TIME;
```

結果は**3行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |
