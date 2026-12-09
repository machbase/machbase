---
type: docs
title: '13.3.3 LINEARとMAX GAP'
weight: 30
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/linear-gap/
---

{{< dbms_since "v8.9.0" >}}

LINEARは空のバケットを前後の値を結ぶ直線上の値で埋めます。
MAX GAPは「どれだけ離れた区間まで補間してよいか」の上限です。
長く途切れた区間まで直線で結ぶと、存在しない測定があるように見えるため、
上限を超える区間はNULLのままにします。

MAX GAPは、**出力バケットから片側の観測までの距離ではなく、前後の実観測バケット間の間隔全体**です。
例3の3秒バケットは2秒の観測から1秒しか離れていませんが、NULLになります。
2秒と5秒の間隔3秒が `MAX GAP 2s` を超えるためです。

[INTERPOLATE JOIN](../../joins/interpolate/)との違いにも注意してください。
LINEARはバケットごとの集計後に**バケット間**を補間します。
INTERPOLATE JOINは**元の観測行の時刻間**を直接補間します。

片側の端点がない場合や端点がNULLの場合は補間せず、両端の外側へ外挿もしません（例5）。
実際の観測があって値がNULLのバケットは、空のバケットとして上書きしません（例6）。
未測定とNULLの測定結果を区別して保持します。
NULLの例では、NULL測定値を許可するLOGテーブルTS13_NULLを使います。

数値スカラーと数値ARRAYを補間します。整数と浮動小数点はDOUBLE系に昇格し、
DECIMALは整数桁を保持する拡張型を使います。
MAX GAPは `ns`、`us`、`ms`、`s`、`m`、`h`、`d`、`w` と複合期間を受け付けます。
長さが一定でない `mo`、`y` は指定できません（例8）。
LINEARの系列キーは、非表示のGROUPキーを含め最大1つです。

以下のAの観測は0、2、5秒の20、24、30で、出力バケットは0〜5秒です。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [3秒の端点間隔を許可する](#example-1) | 正常系 |
| 2 | [最大間隔の境界を含める](#example-2) | 正常系 |
| 3 | [間隔を超える区間はNULLになる](#example-3) | 正常系 |
| 4 | [補間が必要な全区間が上限を超える](#example-4) | 正常系 |
| 5 | [両端の外へ外挿しない](#example-5) | 正常系 |
| 6 | [実測のNULLを上書きしない](#example-6) | 正常系 |
| 7 | [LINEARの期間は省略できない](#example-7) | エラー確認 |
| 8 | [固定期間に月は指定できない](#example-8) | エラー確認 |

## 1. 3秒の端点間隔を許可する {#example-1}

`MAX GAP 4s` は両方の間隔を許可します。
0秒と2秒の間隔2秒では1秒が22、2秒と5秒の間隔3秒では3秒が26、4秒が28になり、6行すべてが埋まります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/01.json)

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

## 2. 最大間隔の境界を含める {#example-2}

`MAX GAP 3s` は2秒と5秒の間隔3秒と**ちょうど同じ**です。
上限を含むため結果は例1と同じになります。境界値の扱いを確認する基準として使えます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 3s)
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

## 3. 間隔を超える区間はNULLになる {#example-3}

`MAX GAP 2s` に縮めると3秒と4秒がNULLになります。
2秒と5秒の間隔全体が3秒で、上限を超えるためです。

3秒バケットは2秒の観測から1秒しか離れていなくてもNULLです。
MAX GAPが出力点までの距離ではなく、**2つの観測バケット間の間隔**であることを確認できます。
0秒と2秒の間隔2秒は許可されるので、1秒の22は残ります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 2s)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |

## 4. 補間が必要な全区間が上限を超える {#example-4}

`MAX GAP 1s` では2秒と3秒の両方の間隔が上限を超え、補間は行われません。
観測のある0、2、5秒だけに値があり、それ以外はNULLです。
MAX GAPを収集周期より小さくすると、実質的に `FILL(NULL)` と同じになります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1s)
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

## 5. 両端の外へ外挿しない {#example-5}

出力範囲を−1秒から6秒まで広げています。
−1秒には左端点がなく、6秒には右端点がないため、どちらもNULLです。
LINEARが埋めるのは2つの観測の間だけで、外側へ直線を延ばすことはありません。
最終観測以降の傾向を予測したい場合は、別途計算してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は**8行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| A | 6 | NULL |

## 6. 実測のNULLを上書きしない {#example-6}

TS13_NULLの0秒には観測がありますが、値はNULLです。
このNULLを補間値で置き換えず、保持します。
1秒も左端点がNULLなので補間できずNULLになります。
NULLの端点を飛び越えて、さらに遠い観測を探すことはありません。
3秒と4秒は2秒（24）と5秒（30）の間で、26と28に補間されます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_NULL TIMESTAMP(TIME)
WHERE NAME='N'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は**6行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| N | 0 | NULL |
| N | 1 | NULL |
| N | 2 | 24 |
| N | 3 | 26 |
| N | 4 | 28 |
| N | 5 | 30 |

## 7. LINEARの期間は省略できない {#example-7}

`FILL(LINEAR)` のようにMAX GAPを省略するとエラーになります。
無制限に補間する既定値はなく、セッション設定で代用される値もないため、毎回明示してください。
この制約により、長時間の欠測区間が意図せず補間されることを防ぎます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR)
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2369 - Specify a duration in the FILL policy, for example FILL(LINEAR MAX GAP 2s).
```

## 8. 固定期間に月は指定できない {#example-8}

MAX GAPには固定長の期間が必要なので月単位は使えません。
同じ `1mo` でも月によって28〜31日になるためです。
`30d` のような固定期間を指定してください。
SAMPLE BYの間隔はmoを受け付けますが、MAX GAPは受け付けません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/linear-gap/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1mo)
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
