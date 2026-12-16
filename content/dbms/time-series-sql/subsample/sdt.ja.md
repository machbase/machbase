---
type: docs
title: '14.4.6 SDT: 許容偏差で観測を圧縮する'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/subsample/sdt/
---

{{< dbms_since "v9.0.0" >}}

SDT（Swinging Door Trending）は、値が緩やかに変化する区間で中間の観測を減らします。`compdev` で圧縮時の許容偏差を指定します。残る行数は信号によって変わります。

**正の偏差では、保存した2点を直線で結んだとき、元の観測時刻での復元誤差は最大 `2 × compdev` です。** 温度の誤差を 0.5 °C 以内にするには `compdev` を 0.25
以下に設定します。

## 許容偏差compdev

compdevは、**値と同じ単位**の許容偏差です。
温度を摂氏で保存している場合、0.5は0.5度であり、比率ではありません。

- 大きくすると圧縮率は上がりますが、復元値の誤差も大きくなります。
- 0では直線上に正確に位置する観測だけを除きます（例3）。
  少しでも外れる値は残ります（例1、6）。

compdevは定数でなければならず、バインドパラメーターは使えません。

### 復元誤差を計算する {#linear-error}

1秒間隔の3点に `compdev=1` を適用します。同名のテーブルがある場合は例全体で未使用の名前に変更してください。

```sql
CREATE LOG TABLE DOC_SDT (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_SDT VALUES (0, FROM_TIMESTAMP(0), 0);
INSERT INTO DOC_SDT VALUES (1, FROM_TIMESTAMP(1000000000), 0);
INSERT INTO DOC_SDT VALUES (2, FROM_TIMESTAMP(2000000000), 2.5);
SELECT id, tm, v FROM DOC_SDT TIMESTAMP(tm) SUBSAMPLE SDT(v, 1) ORDER BY tm;
DROP TABLE DOC_SDT;
```

| ID | 元の値 | 保存 | 線形補間値 | 絶対誤差 |
|---|---:|:---:|---:|---:|
| 0 | 0 | ✓ | 0 | 0 |
| 1 | 0 | — | 1.25 | 1.25 |
| 2 | 2.5 | ✓ | 2.5 | 0 |

残るのは ID 0 と 2 です。圧縮では各観測の許容範囲を通る傾きがあるかを判定します。復元では保存した2点を結びます。中間値は `(0 + 2.5) / 2 = 1.25` で、誤差は偏差 1
を超えますが上限 2 以内です。

## NULLの扱い

| 指定 | 動作 |
|---|---|
| RESPECT NULLS（既定） | 無効な入力を区間の境界として残し、途切れを結果に示します。 |
| IGNORE NULLS | 無効な入力を飛ばし、前後を1つの区間として扱います。 |

## 引数と制約

| 項目 | 内容 |
|---|---|
| value | 大小を比較する数値式。DECIMAL引数はサポートしません。 |
| compdev | 有限の0以上の数値定数。 |
| 保持する列 | 選択した行のDECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

同じ問い合わせ階層のJOIN、GROUP BY、SAMPLE BY、DISTINCTと組み合わせる場合は、
先に派生問い合わせとして入力を構成してください。

句の順序と引数の制約は、[SUBSAMPLE句とウィンドウ形式のBNF](../../../reference/sql/syntax/subsample-syntax/)を参照してください。
句形式では、指定した時刻列をSELECTに直接含める必要があります（例5）。
以下のTIME_NSは、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号とSDTの選択点](/assets/dbms-9.0/time-series-sql/plots/sdt.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。
SDTの図は、許容偏差0で変化の大きい信号を処理した結果です。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [曲がりの多い信号に偏差0を指定する](#example-1) | 正常系 |
| 2 | [温度の許容偏差を0.5にする](#example-2) | 正常系 |
| 3 | [偏差0でも直線は両端だけになる](#example-3) | 正常系 |
| 4 | [無効なアルゴリズム引数](#example-4) | エラー確認 |
| 5 | [時刻を出力しない句形式は使えない](#example-5) | エラー確認 |
| 6 | [同じ温度入力で許容偏差を0にする](#example-6) | 正常系 |

## 1. 曲がりの多い信号に偏差0を指定する {#example-1}

値が0、4、2、7、−1、5、1、3と、各点で上下する信号です。
許容偏差0では直線で代用できる観測がなく、8行すべてが残ります。
変動の大きい信号では、SDTでほとんど圧縮できない場合があります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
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

## 2. 温度の許容偏差を0.5にする {#example-2}

20、21、22.25、23、24、30の温度から3行が残ります。
20から24まではほぼ一定の傾きで、途中の21、22.25、23は位置0と4を結ぶ直線から
0.5度以内で復元できるため除かれます。
24から30への急上昇は0.5度で説明できず、ID 5が残ります。
緩やかな上昇を圧縮し、急上昇を保持する動作です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5) ORDER BY TIME;
```

結果は**3行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |

## 3. 偏差0でも直線は両端だけになる {#example-3}

値が20、21、22、23、24、25と正確に1ずつ上がる直線です。
中間の観測はすべて両端を結ぶ直線上にあり、偏差0でも両端の2行だけになります。
例1と比べると、同じ偏差0でも信号の形によって結果が変わることが分かります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_LINE TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

結果は**2行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 5 | 2027-01-01 00:00:05 | 25 | 1798729205000000000 |

## 4. 無効なアルゴリズム引数 {#example-4}

許容偏差は0以上で、負数、無限大、NaNは指定できません。
SDTの偏差は有限の0以上、LTTB、MINMAX、M4、UNIFORMのtargetは2以上、CADENCEのstrideは1以上です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,-1);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_COMPDEV).
```

## 5. 時刻を出力しない句形式は使えない {#example-5}

TIMESTAMP()で指定した時刻列がSELECTにないためエラーになります。
選択時刻を結果から確認できないためです。例2のようにTIMEをSELECTに含めてください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 6. 同じ温度入力で許容偏差を0にする {#example-6}

例2の温度入力で偏差だけを0にすると、6行すべてが残ります。
22.25が20と23を結ぶ直線から少し外れており、偏差0では除けないためです。
同じデータでも偏差0.5では3行、偏差0では6行になります。
compdevを決める際は、このように複数の値で実際の圧縮率を比較してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

結果は**6行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 21 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 22.25 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 23 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |
