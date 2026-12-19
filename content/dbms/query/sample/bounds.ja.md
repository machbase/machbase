---
type: dbms
title: WHERE の入力範囲と FROM・TO の出力範囲
weight: 40
toc: true
description: 表示期間の境界で直前の値を引き継いだり欠測を埋めたりする際に、入力と出力の範囲を使い分けます。
aliases:
  - /dbms/time-series-sql/sample/bounds/
  - /dbms-9.0/time-series-sql/sample/bounds/
---

午前 0 時前の実測値で 0 時直後を埋めるには、前日の観測を入力に残す必要があります。`WHERE` で 0 時以降だけに絞ると、補完の前に候補が消えることがあります。

{{< dbms_since "v9.0.0" >}}

ここでの `FROM` は入力テーブルを指定する `FROM テーブル名` と区別してください。時間範囲は `SAMPLE BY 間隔` の後に指定します。

| 節 | 役割 |
|---|---|
| `WHERE` | 集計や補完に**使用する元の観測**を選ぶ |
| `FROM` / `TO` | **出力するバケット範囲**を指定する。`[FROM, TO)` で TO を含まない |

期間内に実際に受信した値だけを集計する場合は `WHERE` で元の時刻を制限します。期間が始まる前の状態を引き継ぐ場合や最初の区間を補間する場合は、**計算に使う入力を広めに残します**。`WHERE` で除外した観測を FILL が読み直すことはできません。

次の 2 例はどちらも出力範囲が 1 秒以上 5 秒未満で、`LINEAR MAX GAP 4s` を使います。

| 入力に残した測定時刻 | 1 秒 | 2 秒 | 3 秒 | 4 秒 |
|---|---:|---:|---:|---:|
| [0、2、5 秒](#example-3) | 22 | 24 | 26 | 28 |
| [2、5 秒](#example-4) | NULL | 24 | 26 | 28 |

0 秒の 20 を除くと、1 秒の区間より前の根拠がなくなります。一方、**5 秒を表示しなくても** 入力に残った 5 秒の 30 は、3 秒と 4 秒の補間に使われます。

`FROM` と `TO` が同じ場合、範囲は空で 0 行です（例 5）。逆順の範囲はエラーです（例 7）。明示的な `FROM`、`TO` は CALENDAR または既定の整列でのみ使用でき、`ALIGN TO FIRST OBSERVATION` とは併用できません（例 8）。最初の観測を起点にする方法と出力範囲を直接指定する方法では基準が異なるためです。

次の例ではセッションごとの日付文字列の解釈の違いを避けるため、`FROM_TIMESTAMP` に絶対時刻のナノ秒値を使います。入力 TS13_FILL の A は 0、2、5 秒にそれぞれ 20、24、30 を測定しています。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [WHERE だけでは出力範囲が広がらない理由](#example-1) | 正常終了 |
| 2 | [出力範囲の TO を除外する](#example-2) | 正常終了 |
| 3 | [FROM より前の実測値で先頭を補間する](#example-3) | 正常終了 |
| 4 | [WHERE で補間の端点を除いた場合](#example-4) | 正常終了 |
| 5 | [空の出力範囲で 0 行を返す](#example-5) | 正常終了 |
| 6 | [最初の観測より前は PREV が NULL を返す](#example-6) | 正常終了 |
| 7 | [FROM と TO を逆順に指定した場合](#example-7) | エラーの確認 |
| 8 | [FIRST OBSERVATION と明示的な範囲の競合](#example-8) | エラーの確認 |

## 1. WHERE だけでは出力範囲が広がらない理由 {#example-1}

次の例では `FROM` と `TO` を指定せず、`FILL(NONE)` で観測があるバケットだけを表示します。0、2、5 秒の 3 行だけが返り、その間の 1、3、4 秒はありません。開始から終了直前までの空の区間も残すには、[例 2](#example-2) のように `FROM`、`TO`、`FILL(NULL)` を一緒に指定します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s  FILL(NONE)
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. 出力範囲の TO を除外する {#example-2}

FROM を 0 秒、TO を 5 秒にすると、0〜4 秒の 5 行になります。TO は**含まれない**ため 5 秒バケットはなく、その観測値 30 も出力されません。5 秒を含めるには TO を 6 秒にします。最後の時刻が欠けたように見える場合は、この半開区間の規則を確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は **5 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |


## 3. FROM より前の実測値で先頭を補間する {#example-3}

出力は 1 秒からですが、最初の 1 秒バケットは 22 になります。WHERE が 0 秒の観測を除外していないため、出力範囲外の 0 秒の 20 も補間に使われ、20 と 24 の間の 22 が計算されます。これが入力を広く、出力を狭く指定する理由です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は **4 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 4. WHERE で補間の端点を除いた場合 {#example-4}

出力範囲は例 3 と同じですが、WHERE に 2 秒以降という条件を加えています。0 秒の観測が入力から外れ、1 秒バケットの左端点がなくなるため NULL になります。FILL は WHERE で除いた観測を読み直しません。最初の出力が想定外に NULL なら、まず WHERE の入力範囲を確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A' AND TIME>=FROM_TIMESTAMP(1798729202000000000)
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は **4 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 5. 空の出力範囲で 0 行を返す {#example-5}

`FROM` と `TO` が共に 2 秒です。`[2, 2)` は空の区間なので結果は 0 行です。`TO` を含めないという規則どおりで、エラーではありません。1 バケットだけ表示するには `TO` を間隔の分だけ先に指定します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729202000000000) TO FROM_TIMESTAMP(1798729202000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は **0 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |


## 6. 最初の観測より前は PREV が NULL を返す {#example-6}

FROM を最初の観測より前の−1 秒にしています。 −1 秒には引き継ぐ直前の観測がなく NULL です。0 秒以降は実測と PREV により 20、20、24 になります。出力範囲をデータ開始より前へ広げても、その区間の値が自動で得られるわけではありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

結果は **4 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |


## 7. FROM と TO を逆順に指定した場合 {#example-7}

FROM が 6 秒、TO が 0 秒のように開始が終了より後だとエラーになります。空の区間を表す FROM = TO（例 5）とは異なります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729206000000000) TO FROM_TIMESTAMP(1798729200000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2229 - Invalid argument value for function (SAMPLE FROM/TO).
```


## 8. FIRST OBSERVATION と明示的な範囲の競合 {#example-8}

`ALIGN TO FIRST OBSERVATION` は最初の観測をバケットの原点にします。一方 FROM/TO は境界を直接指定するため、両方の基準は併用できません。FROM/TO を使う場合は `ALIGN TO CALENDAR` または既定の整列を使ってください。違いは[バケットの整列](/ja/dbms/query/sample/alignment/)を参照してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/bounds/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/bounds/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL) ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2384 - SAMPLE BY FROM/TO requires ALIGN TO CALENDAR or the default alignment.
```
