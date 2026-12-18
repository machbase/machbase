---
type: dbms-v2
title: WHERE の入力範囲と FROM・TO の出力範囲
weight: 40
toc: true
original: /ja/dbms/time-series-sql/sample/bounds/
description: 表示期間の境界で直前の値を引き継いだり欠測を埋めたりする際に、入力と出力の範囲を使い分けます。
---

午前 0 時前の実測値で 0 時直後を埋めるには、前日の観測を入力に残す必要があります。`WHERE` で 0 時以降だけに絞ると、補完の前に候補が消えることがあります。

{{< dbms_since "v9.0.0" >}}

ここでの `FROM` は入力テーブルを指定する `FROM テーブル名` と区別してください。時間範囲は `SAMPLE BY 間隔` の後に指定します。

| 節 | 役割 |
|---|---|
| `WHERE` | 集計や補完に**使用する元の観測**を選ぶ |
| `FROM` / `TO` | **出力するバケット範囲**を指定する。`[FROM, TO)` でTOを含まない |

期間内に実際に受信した値だけを集計する場合は `WHERE` で元の時刻を制限します。期間が始まる前の状態を引き継ぐ場合や最初の区間を補間する場合は、**計算に使う入力を広めに残します**。`WHERE` で除外した観測を FILL が読み直すことはできません。

次の 2 例はどちらも出力範囲が 1 秒以上 5 秒未満で、`LINEAR MAX GAP 4s` を使います。

| 入力に残した測定時刻 | 1秒 | 2 秒 | 3 秒 | 4 秒 |
|---|---:|---:|---:|---:|
| [0、2、5 秒](#example-3) | 22 | 24 | 26 | 28 |
| [2、5 秒](#example-4) | NULL | 24 | 26 | 28 |

0 秒の 20 を除くと、1 秒の区間より前の根拠がなくなります。一方、**5 秒を表示しなくても** 入力に残った 5 秒の 30 は、3 秒と 4 秒の補間に使われます。

`FROM` と `TO` が同じ場合、範囲は空で 0 行です（例 5）。逆順の範囲はエラーです（例 7）。明示的な `FROM`、`TO` は CALENDAR または既定の整列でのみ使用でき、`ALIGN TO FIRST OBSERVATION` とは併用できません（例 8）。最初の観測を起点にする方法と出力範囲を直接指定する方法では基準が異なるためです。

次の例ではセッションごとの日付文字列の解釈の違いを避けるため、`FROM_TIMESTAMP` に絶対時刻のナノ秒値を使います。入力 TS13_FILL の A は 0、2、5 秒にそれぞれ 20、24、30 を測定しています。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYSのBNF](/ja/dbms-v2/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [WHEREだけでは出力軸は広がらない](#example-1) | 正常終了 |
| 2 | [出力のTOは含まれない](#example-2) | 正常終了 |
| 3 | [FROMの外の実測で最初の出力を補間する](#example-3) | 正常終了 |
| 4 | [WHEREで除いた端点は読み直さない](#example-4) | 正常終了 |
| 5 | [空の出力範囲](#example-5) | 正常終了 |
| 6 | [左側にPREVの根拠がなければNULL](#example-6) | 正常終了 |
| 7 | [逆順の出力範囲は指定できない](#example-7) | エラーの確認 |
| 8 | [FIRST OBSERVATIONと明示範囲は併用できない](#example-8) | エラーの確認 |

## 1. WHEREだけでは出力軸は広がらない {#example-1}

次の例では `FROM` と `TO` を指定せず、`FILL(NONE)` で観測があるバケットだけを表示します。0、2、5 秒の 3 行だけが返り、その間の 1、3、4 秒はありません。開始から終了直前までの空の区間も残すには、[例 2](#example-2) のように `FROM`、`TO`、`FILL(NULL)` を一緒に指定します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/01.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/01.json)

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

FROMを0秒、TOを5秒にすると、0〜4秒の5行になります。 TOは**含まれない**ため5秒バケットはなく、その観測値30も出力されません。 5秒を含めるにはTOを6秒にします。 最後の時刻が欠けたように見える場合は、この半開区間の規則を確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/02.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/02.json)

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

出力は1秒からですが、最初の1秒バケットは22になります。 WHEREが0秒の観測を除外していないため、出力範囲外の0秒の20も補間に使われ、 20と24の間の22が計算されます。 これが入力を広く、出力を狭く指定する理由です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/03.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/03.json)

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

出力範囲は例3と同じですが、WHEREに2秒以降という条件を加えています。 0秒の観測が入力から外れ、1秒バケットの左端点がなくなるためNULLになります。 FILLはWHEREで除いた観測を読み直しません。 最初の出力が想定外にNULLなら、まずWHEREの入力範囲を確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/04.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/04.json)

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

`FROM` と `TO` が共に 2 秒です。`[2, 2)` は空の区間なので結果は 0 行です。`TO` を含めないという規則どおりで、エラーではありません。1 バケットだけ表示するには `TO` を間隔の分だけ先に指定します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/05.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/05.json)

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

FROMを最初の観測より前の−1秒にしています。 −1秒には引き継ぐ直前の観測がなくNULLです。 0秒以降は実測とPREVにより20、20、24になります。 出力範囲をデータ開始より前へ広げても、その区間の値が自動で得られるわけではありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/06.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/06.json)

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

FROMが6秒、TOが0秒のように開始が終了より後だとエラーになります。 空の区間を表すFROM = TO（例5）とは異なります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/07.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/07.json)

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

`ALIGN TO FIRST OBSERVATION` は最初の観測をバケットの原点にします。 一方FROM/TOは境界を直接指定するため、両方の基準は併用できません。 FROM/TOを使う場合は `ALIGN TO CALENDAR` または既定の整列を使ってください。 違いは[バケットの整列](/ja/dbms-v2/query/sample/alignment/)を参照してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/08.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/bounds/08.json)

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
