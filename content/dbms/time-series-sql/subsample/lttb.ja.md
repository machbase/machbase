---
type: docs
title: '14.4.1 LTTB: 曲線の形を保つ'
weight: 10
toc: true
aliases:
  - /dbms-9.0/time-series-sql/subsample/lttb/
---

{{< dbms_since "v9.0.0" >}}

LTTBはチャートの線の**形**を保つためのアルゴリズムです。
Largest Triangle Three Bucketsの略で、各区間から見た目の曲がり方に大きく寄与する1点を選びます。

[MINMAX](../minmax/)や[M4](../m4/)のように極値を選ぶ規則ではなく、曲がる点を選びます。
緩やかな変化と鋭い変化が混在する信号に適し、両端は必ず保持します。

## 動作

`lttb(value, target[, gap])`

1. 有効な観測数 `N` が `target` 以下なら全点を返します。多ければ両端を残し、`target=2` ならここで終了します。
2. 中間点数 `N - 2` が `8 × (target - 2)` を超える場合は MinMax で候補を絞ります。以下なら全中間点を使います。
3. 中間候補を `target - 2` 区間に分けます。直前の選択点、現在の候補、次区間の平均点で作る三角形の面積が最大の候補を各区間で選びます。

### MinMax による候補の絞り込み {#preselection}

中間点を順番に `2 × (target - 2)` 区間に分け、各区間の最小値と最大値の行を元の順で残します。同一行は1回だけです。`gap` で分割した場合は各区間に割り当てた目標数で判定します。

1秒間隔の12行を使います。既存のテーブルと重ならない名前を指定してください。

```sql
CREATE LOG TABLE DOC_LTTB (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_LTTB VALUES (0, FROM_TIMESTAMP(0), 44);
INSERT INTO DOC_LTTB VALUES (1, FROM_TIMESTAMP(1000000000), 43);
INSERT INTO DOC_LTTB VALUES (2, FROM_TIMESTAMP(2000000000), 15);
INSERT INTO DOC_LTTB VALUES (3, FROM_TIMESTAMP(3000000000), 31);
INSERT INTO DOC_LTTB VALUES (4, FROM_TIMESTAMP(4000000000), 4);
INSERT INTO DOC_LTTB VALUES (5, FROM_TIMESTAMP(5000000000), 40);
INSERT INTO DOC_LTTB VALUES (6, FROM_TIMESTAMP(6000000000), 13);
INSERT INTO DOC_LTTB VALUES (7, FROM_TIMESTAMP(7000000000), 17);
INSERT INTO DOC_LTTB VALUES (8, FROM_TIMESTAMP(8000000000), 48);
INSERT INTO DOC_LTTB VALUES (9, FROM_TIMESTAMP(9000000000), 27);
INSERT INTO DOC_LTTB VALUES (10, FROM_TIMESTAMP(10000000000), 43);
INSERT INTO DOC_LTTB VALUES (11, FROM_TIMESTAMP(11000000000), 9);
SELECT id, tm, v FROM DOC_LTTB TIMESTAMP(tm) SUBSAMPLE LTTB(v, 3) ORDER BY tm;
DROP TABLE DOC_LTTB;
```

`N=12`、`target=3` では中間10点が基準の8点を超えます。2区間で次の候補が残ります。

| ID | 最小 ID（値） | 最大 ID（値） |
|---|---|---|
| 1–5 | 4 (4) | 1 (43) |
| 6–10 | 6 (13) | 8 (48) |

全点で面積が最大の ID 10 は予備選択で外れます。残った 1、4、6、8 のうち ID 8 の面積が最大で、結果は **0、8、11** です。

## gap: 途切れた区間を分ける

収集が止まった区間を直線で結ぶと、観測があるように見えてしまいます。
gapは、指定間隔より離れた隣接観測を連続信号として扱わないための省略可能な引数です。
上限を超えると区間を分割し、区間ごとに両端を保持するため、最終行数がtargetを超えることがあります（例7）。

`'2s'` のように正の整数と1文字単位s/m/h/dを続けた文字列で指定します。
ms/us/nsは使えず、SAMPLE BYの単位とは異なります（例8）。

## 引数と制約

| 項目 | 内容 |
|---|---|
| value | 大小を比較する数値式。DECIMAL引数はサポートしません。 |
| target | 2〜2147483647の整数。 |
| gap | 省略可能。正の整数とs/m/h/dを続けた文字列。 |
| 除外する入力 | NULL時刻と、NULL、NaN、Infの値は候補から除外します。 |
| 保持する列 | 選択した行のDECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使わない[UNIFORM](../uniform/)と[CADENCE](../cadence/)は、値にかかわらず行を数えるため、
NULLやNaNの行も候補に含めます。句の順序と引数の制約は、
[SUBSAMPLE句とウィンドウ形式のBNF](../../../reference/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列をSELECTに直接含める必要があります（例5）。
以下のTIME_NSは、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号とLTTBの選択点](/assets/dbms-9.0/time-series-sql/plots/lttb.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データからtarget=4で選ぶ](#example-1) | 正常系 |
| 2 | [両端の2点だけを選ぶ](#example-2) | 正常系 |
| 3 | [入力より大きいtargetを指定する](#example-3) | 正常系 |
| 4 | [無効なアルゴリズム引数](#example-4) | エラー確認 |
| 5 | [時刻を出力しない句形式は使えない](#example-5) | エラー確認 |
| 6 | [目標件数を変えて選択位置を比較する](#example-6) | 正常系 |
| 7 | [gapの境界で元の区間を分ける](#example-7) | 正常系 |
| 8 | [gapにミリ秒文字列は使えない](#example-8) | エラー確認 |

## 1. 共通データからtarget=4で選ぶ {#example-1}

両端のID 0、ID 7に加え、最高点ID 3（V=7）と最低点ID 4（V=−1）を選びます。
このデータでは[M4の例1](../m4/#example-1)と同じ結果ですが、選び方は異なります。
M4は区間の先頭・末尾・最小・最大を選び、LTTBは三角形の面積が最大の点を探します。
より緩やかなデータでは結果が異なります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```

結果は**4行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 2. 両端の2点だけを選ぶ {#example-2}

targetが2なら中間区間は `2 - 2 = 0` 個で、両端だけが残ります。
指定できる最小値ですが、曲線の変化はすべて失われます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,2) ORDER BY TIME;
```

結果は**2行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 3. 入力より大きいtargetを指定する {#example-3}

targetの12は入力8行より大きく、間引く必要がないため8行すべてを返します。
行数を減らすには、targetを実際の入力件数より小さく指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,12) ORDER BY TIME;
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

targetは2以上です。両端の2行を保持できない1は拒否されます。
LTTB、MINMAX、M4、UNIFORMのtargetの下限は2、CADENCEのstrideは1、
SDTの許容偏差は有限の0以上です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,1);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```

## 5. 時刻を出力しない句形式は使えない {#example-5}

TIMESTAMP()で指定した時刻列がSELECTに含まれていないためエラーになります。
結果から選択時刻を確認できないためです。例1のようにTIMEをSELECTに含めてください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 6. 目標件数を変えて選択位置を比較する {#example-6}

targetを3にすると中間区間は `3 - 2 = 1` 個で、中間点は1つだけです。
最高点ID 3（V=7）が選ばれ、例1で残った最低点ID 4（V=−1）は外れます。
targetを小さくするとどの特徴が失われるか、結果を比較してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,3) ORDER BY TIME;
```

結果は**3行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |

## 7. gapの境界で元の区間を分ける {#example-7}

同じ値を2秒間隔に配置し直した入力にgap=1秒を指定します。
隣接観測はすべて2秒離れており、各地点で区間が途切れます。
区間ごとに両端を残すので、target=4でも8行すべてが返ります。
gapを通常の収集周期より小さくすると間引けなくなるため、正常な収集間隔より余裕のある値を選んでください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM (SELECT ID,FROM_TIMESTAMP(1798729200000000000+ID*2000000000) AS TIME,V FROM TS13_SUB) S TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'1s') ORDER BY TIME;
```

結果は**8行**です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:02 | 4 | 1798729202000000000 |
| 2 | 2027-01-01 00:00:04 | 2 | 1798729204000000000 |
| 3 | 2027-01-01 00:00:06 | 7 | 1798729206000000000 |
| 4 | 2027-01-01 00:00:08 | -1 | 1798729208000000000 |
| 5 | 2027-01-01 00:00:10 | 5 | 1798729210000000000 |
| 6 | 2027-01-01 00:00:12 | 1 | 1798729212000000000 |
| 7 | 2027-01-01 00:00:14 | 3 | 1798729214000000000 |

## 8. gapにミリ秒文字列は使えない {#example-8}

gapで使える単位はs/m/h/dだけで、`500ms` は拒否されます。
1msや1nsを受け付けるSAMPLE BYとは、単位の範囲が異なります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'500ms') ORDER BY TIME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```
