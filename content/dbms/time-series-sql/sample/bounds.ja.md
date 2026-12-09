---
type: docs
title: '13.3.4 入力範囲と出力範囲'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/bounds/
---

{{< dbms_since "v8.9.0" >}}

時間範囲の指定箇所は2つあり、役割が異なります。

| 句 | 役割 |
|---|---|
| WHERE | 集計や補完に**使用する元の観測**を選ぶ |
| FROM / TO | **出力するバケット範囲**を指定する。`[FROM, TO)` でTOを含まない |

両者が自動的にそろうことはありません。
WHEREの終了時刻を広げても出力軸はその時刻まで伸びず（例1）、
FROMを広げても、その区間の元の観測が自動的に入力に入るわけではありません。

実務では、**入力を広く確保し、出力は必要な区間に絞る**組み合わせを使います。
これにより、最初の出力バケットを補完するための根拠を確保できます（例3）。

最初のバケットの補間には、FROMより**前**の実測が必要です。
その実測がWHEREを通過していれば、出力範囲外でも補間に使えます（例3）。
WHEREで除外した実測をFILLが読み直すことはなく、その場合はNULLになります（例4）。
2つの例を比較してください。

FROMとTOが等しければ空の範囲で0行です（例5）。逆順はエラーです（例7）。
明示的なFROM/TOはCALENDARまたは既定の整列でのみ使え、
`ALIGN TO FIRST OBSERVATION` とは併用できません（例8）。
最初の観測に合わせる基準と出力範囲を直接指定する基準が異なるためです。

日付文字列のセッション依存の解釈を避けるため、以下ではFROM_TIMESTAMPに絶対ナノ秒を指定します。
TS13_FILLのAの観測は0、2、5秒の20、24、30です。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](../../../reference/sql/syntax/sample-fill-syntax/)を参照してください。
[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [WHEREだけでは出力軸は広がらない](#example-1) | 正常系 |
| 2 | [出力のTOは含まれない](#example-2) | 正常系 |
| 3 | [FROMの外の実測で最初の出力を補間する](#example-3) | 正常系 |
| 4 | [WHEREで除いた端点は読み直さない](#example-4) | 正常系 |
| 5 | [空の出力範囲](#example-5) | 正常系 |
| 6 | [左側にPREVの根拠がなければNULL](#example-6) | 正常系 |
| 7 | [逆順の出力範囲は指定できない](#example-7) | エラー確認 |
| 8 | [FIRST OBSERVATIONと明示範囲は併用できない](#example-8) | エラー確認 |

## 1. WHEREだけでは出力軸は広がらない {#example-1}

FROMとTOがなければ、出力軸は観測があるバケットから作られます。
そのため0、2、5秒の3行だけが返り、1、3、4秒はありません。
照会区間をそのまま結果に示したい場合は、FROMとTOを明示してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s  FILL(NONE)
) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |

## 2. 出力のTOは含まれない {#example-2}

FROMを0秒、TOを5秒にすると、0〜4秒の5行になります。
TOは**含まれない**ため5秒バケットはなく、その観測値30も出力されません。
5秒を含めるにはTOを6秒にします。
最後の時刻が欠けたように見える場合は、この半開区間の規則を確認してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は**5行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |

## 3. FROMの外の実測で最初の出力を補間する {#example-3}

出力は1秒からですが、最初の1秒バケットは22になります。
WHEREが0秒の観測を除外していないため、出力範囲外の0秒の20も補間に使われ、
20と24の間の22が計算されます。
これが入力を広く、出力を狭く指定する理由です。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は**4行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |

## 4. WHEREで除いた端点は読み直さない {#example-4}

出力範囲は例3と同じですが、WHEREに2秒以降という条件を加えています。
0秒の観測が入力から外れ、1秒バケットの左端点がなくなるためNULLになります。
FILLはWHEREで除いた観測を読み直しません。
最初の出力が想定外にNULLなら、まずWHEREの入力範囲を確認してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A' AND TIME>=FROM_TIMESTAMP(1798729202000000000)
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は**4行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |

## 5. 空の出力範囲 {#example-5}

FROMもTOも2秒です。`[2, 2)` は空なので0行になります。
TOを含まない規則による正常な結果です。
1バケットを出力するには、TOを間隔分だけ後に指定してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729202000000000) TO FROM_TIMESTAMP(1798729202000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は**0行**です。

| NAME | BUCKET | V |
| --- | --- | --- |

## 6. 左側にPREVの根拠がなければNULL {#example-6}

FROMを最初の観測より前の−1秒にしています。
−1秒には引き継ぐ直前の観測がなくNULLです。
0秒以降は実測とPREVにより20、20、24になります。
出力範囲をデータ開始より前へ広げても、その区間の値が自動で得られるわけではありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

結果は**4行**です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |

## 7. 逆順の出力範囲は指定できない {#example-7}

FROMが6秒、TOが0秒のように開始が終了より後だとエラーになります。
空の区間を表すFROM = TO（例5）とは異なります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729206000000000) TO FROM_TIMESTAMP(1798729200000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2229 - Invalid argument value for function (SAMPLE FROM/TO).
```

## 8. FIRST OBSERVATIONと明示範囲は併用できない {#example-8}

`ALIGN TO FIRST OBSERVATION` は最初の観測をバケットの原点にします。
一方FROM/TOは境界を直接指定するため、両方の基準は併用できません。
FROM/TOを使う場合は `ALIGN TO CALENDAR` または既定の整列を使ってください。
違いは[バケットの整列](../alignment/)を参照してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/sample/bounds/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL) ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2384 - SAMPLE BY FROM/TO requires ALIGN TO CALENDAR or the default alignment.
```
