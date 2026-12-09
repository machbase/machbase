---
type: docs
title: '13.3.2 FILL方針を比較する'
weight: 20
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/fill/
---

{{< dbms_since "v8.9.0" >}}

センサーの停止やネットワーク切断があると、その時間帯のバケットには観測がありません。
SAMPLE BYだけでは空のバケットが**結果から消える**ため、チャートの線が途切れたり、
データがなかった事実そのものが分からなくなったりします。
FILLは空のバケットをどの値で出力するかを指定します。
実際の観測の集計値がNULLのバケットと、観測そのものがないバケットは区別されます。

| 方針 | 空のバケットの扱い |
|---|---|
| 省略またはNONE | 行を出力しない |
| NULL | NULLで出力する |
| 定数 | 集計出力の型で検査した値を使う |
| PREV MAX AGE 2s | 元の観測バケットから2秒以内なら直前値を使う |
| LINEAR MAX GAP 3s | 前後の観測バケット間隔が3秒以内なら線形補間する |

方針が1つなら、すべての集計出力に適用します。
`AVG(VALUE), COUNT(*)` に `FILL(NULL,0)` を指定すると、空のバケットの平均はNULL、件数は0です。
複数方針は公開される集計出力の順序に対応します。時刻と系列キーは数に含めません。
NONEは他の方針と混在させないでください。

PREVで埋めたバケットは新しい観測とは見なしません。
最大経過時間は元の観測バケットから計算し、上限を含みます。
PREVにはMAX AGE、LINEARにはMAX GAPの正の固定期間が必須です。
期間の省略はERR-02369、0や月・年などの無効な固定期間はERR-02370になります。

全例で同じ入力を使います。Aの観測は0、2、5秒の20、24、30です。
照会範囲は0秒から6秒直前までで、バケットは0〜5秒の6個です。
観測のない1、3、4秒が、方針によってどう変わるかを比較してください。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [空のバケットを省く](#example-1) | 正常系 |
| 2 | [空のバケットをNULLで表す](#example-2) | 正常系 |
| 3 | [空のバケットを0で埋める](#example-3) | 正常系 |
| 4 | [元の観測から2秒まで保持する](#example-4) | 正常系 |
| 5 | [埋めた値で有効期間を更新しない](#example-5) | 正常系 |
| 6 | [バケット集計値の間を線形補間する](#example-6) | 正常系 |
| 7 | [集計出力ごとに方針を変える](#example-7) | 正常系 |
| 8 | [PREVの期間は省略できない](#example-8) | エラー確認 |
| 9 | [LINEARの最大間隔に0は指定できない](#example-9) | エラー確認 |

## 1. 空のバケットを省く {#example-1}

`FILL(NONE)` はFILLの省略と同じで、観測のある0、2、5秒の3行だけを返します。
1、3、4秒には行が作られないため、結果だけでは未観測なのか照会範囲外なのかを区別できません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |

## 2. 空のバケットをNULLで表す {#example-2}

`FILL(NULL)` は空のバケットも行として作り、値をNULLにします。6行すべてが返ります。
1、3、4秒に測定がなかったことが分かるため、欠測区間を確認する場合に適しています。
値を推測せず、バケットの集合を埋める方法です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |

## 3. 空のバケットを0で埋める {#example-3}

`FILL(0)` は空のバケットを0にします。
件数や発生量など「なければ0」が正しい値に適しています。
温度や圧力の平均に使うと、実測の0と区別できず、区間平均も実際より小さくなります。
定数は集計出力の型で検査されます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |

## 4. 元の観測から2秒まで保持する {#example-4}

`FILL(PREV MAX AGE 2s)` は直前の観測値を最大2秒まで持ち越します。
1秒は0秒の20、3秒と4秒は2秒の24を引き継ぎます。
4秒は元の観測バケットからちょうど2秒後ですが、**上限を含む**ため埋められます。
バルブ状態など、次の変化まで値を保持する信号に向いています。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | 24 |
| A | 5 | 30 |

## 5. 埋めた値で有効期間を更新しない {#example-5}

最大経過時間を1秒にすると、4秒はNULLになります。
3秒は2秒の値24で埋まりますが、その**埋めた値は新しい基準点になりません**。
4秒の経過時間は3秒ではなく元の観測バケットの2秒から測り、2秒になるため `MAX AGE 1s` を超えます。
この規則により、PREVが無期限に連鎖することはありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 1s)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | NULL |
| A | 5 | 30 |

## 6. バケット集計値の間を線形補間する {#example-6}

`FILL(LINEAR MAX GAP 4s)` は前後の観測バケットを直線で結び、中間の値を計算します。
1秒は20と24の中間の22、3秒と4秒は24から30への直線上の26、28になります。
2秒と5秒の間隔は3秒で、MAX GAPの4秒以内なので補間できます。
実測値と計算値を区別するには、[SOURCEとPROVENANCE](../../provenance/)を併用してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |

## 7. 集計出力ごとに方針を変える {#example-7}

`AVG(VALUE), COUNT(*)` に `FILL(NULL,0)` を指定すると、集計出力の順序で対応します。
空のバケットの平均はNULL、件数は0です。観測がなければ平均は不明ですが、件数は0と判断できるためです。
方針の個数に時刻列と系列キーは含めません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/07.json)

```sql
SELECT CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V,N FROM (
 SELECT TIME AS B,AVG(VALUE) AS V,COUNT(*) AS N FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL,0)
) s ORDER BY B;
```

結果は**6行**です。

| BUCKET | V | N |
| --- | --- | --- |
| 0 | 20 | 1 |
| 1 | NULL | 0 |
| 2 | 24 | 1 |
| 3 | NULL | 0 |
| 4 | NULL | 0 |
| 5 | 30 | 1 |

## 8. PREVの期間は省略できない {#example-8}

PREVには `MAX AGE` の期間を必ず指定します。
省略すると、いつまで保持してよいか決められずエラーになります。
無期限に直前値を保持する既定値はありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV)
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2369 - Specify a duration in the FILL policy, for example FILL(PREV MAX AGE 2s).
```

## 9. LINEARの最大間隔に0は指定できない {#example-9}

MAX GAPは0より大きい値が必要です。0では補間を許可する区間がなく、指定は拒否されます。
`2s` や `1m30s` のような正の固定期間を使ってください。
月と年は長さが一定でないため使えません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/fill/09.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/fill/09.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 0s)
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
