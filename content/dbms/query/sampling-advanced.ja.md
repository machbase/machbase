---
type: dbms
title: EXPECT KEYS・別の列の PREV・標本の絞り込み
weight: 50
toc: true
description: 観測のない機器の表示、別の集計列の直前値による補完、標本の選択後に表示範囲だけを絞る方法を比較します。
aliases:
  - /dbms/time-series-sql/sampling-advanced/
  - /dbms-9.0/time-series-sql/sampling-advanced/
---

{{< dbms_since "v9.0.0" >}}

画面に機器自体が現れない場合と、時間軸の途中で値だけが抜けた場合では、確認する場所が異なります。

| 症状や目的 | 使う機能 |
|---|---|
| 機器 Z が期間中に 1 件も送信していない | [EXPECT KEYS と明示的な出力期間](#example-1) |
| 機器 A の空の区間を確認する | [FILL の補完規則](/ja/dbms/query/sample/fill/) |
| 空の区間に別の集計列の直前値を使う | [PREV(別名) と MAX AGE](#example-5) |
| 元のどの行が選ばれ、どの行が落ちたかを確認する | [ウィンドウ関数で選択の有無を計算](#example-6) |
| 全体から選んだ後で表示範囲だけを制限する | [選択後に外側の WHERE を適用](#keep-filter) |

## EXPECT KEYS と相互参照する PREV {#expect-keys-and-cross-prev}

EXPECT KEYS は観測済みのキー集合に期待するキーを**追加**します。出力をその一覧に制限する条件ではありません。 `EXPECT KEYS('A','Z')` でも、入力に C があれば C も出力します。対象を限定するには、以下の例のように WHERE で入力も絞ってください。

明示的な `FROM`、`TO` と **1 つ** の系列キーが必要です（例 7）。期待するキーには NULL を指定できません。`FILL(NONE)` は空の区間の行を作りません。同じ `EXPECT KEYS('A','Z')` でも、[例 1](#example-1) は 2 台 × 6 時点で 12 行、[例 3](#example-3) は A の実測 3 行のみです。

`PREV(別名) MAX AGE 期間` は同じ SELECT の **別の** 集計列の別名を参照します。A の規則に `PREV(B)` を指定すると、A の空のバケットが B の直前値で埋まります（例 5）。参照元と補完先の型が適合する必要があります。期間は **値を受け取る側** の出力列の規則に指定します。存在しない別名を指定するとエラーになります（例 8）。

## SUBSAMPLE のウィンドウ形式 {#the-subsample-window-form}

[SUBSAMPLE 句](/ja/dbms/query/subsample/)が直接行を間引くのに対し、ウィンドウ形式は元の行ごとに選択結果を BOOL で返します。外側の SELECT でその値を WHERE 条件にすると同じ結果になります（例 6）。非選択行も確認したい場合や、別の条件と組み合わせる場合に便利です。

OVER には ORDER BY が必要です。lttb、minmax、m4、sdt には時刻引数を追加します。uniform と cadence は OVER の順序をそのまま使います。PARTITION BY をサポートするのは sdt だけで、別の ROWS/RANGE フレームとは組み合わせられません。

構文は[SUBSAMPLE 句とウィンドウ形式の BNF](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [未観測の機器 Z にも共通の時間軸を作る](#example-1) | 正常終了 |
| 2 | [未観測のバケットを定数で埋める](#example-2) | 正常終了 |
| 3 | [EXPECT KEYS を指定しても NONE で空の行が現れない理由](#example-3) | 正常終了 |
| 4 | [FROM と TO の範囲でキー別に LINEAR を適用](#example-4) | 正常終了 |
| 5 | [列ごとに異なる MAX AGE で別の列の直前値を使う](#example-5) | 正常終了 |
| 6 | [SUBSAMPLE のウィンドウ関数で選択した行を絞る](#example-6) | 正常終了 |
| 7 | [EXPECT KEYS で出力範囲を省略した場合](#example-7) | エラーの確認 |
| 8 | [PREV に存在しない別名を指定した場合](#example-8) | エラーの確認 |

## 1. 未観測の機器 Z にも共通の時間軸を作る {#example-1}

入力は `WHERE NAME='A'` で A だけに絞りましたが、結果には Z も現れます。`EXPECT KEYS('A','Z')` が出力キーに Z を追加したためです。A が 6 バケット、Z が 6 バケットで計 12 行です。

Z には観測がなく、全バケットが NULL です。根拠のない値を作らず、データが届かない設備も画面から消さずに示すことができます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は **12 行** です。先頭 8 行を示します。

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |
| Z | 0 | NULL |
| Z | 1 | NULL |


## 2. 未観測のバケットを定数で埋める {#example-2}

`FILL(0)` に変えると Z のバケットはすべて 0 になります。件数なら 0 は妥当ですが、ここでの MAX に使うと「実測値が 0 だった」と誤解されるおそれがあります。未観測のキーを 0 で埋める場合は、その意味が業務に合うか確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は **12 行** です。先頭 8 行を示します。

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |
| Z | 0 | 0 |
| Z | 1 | 0 |


## 3. EXPECT KEYS を指定しても NONE で空の行が現れない理由 {#example-3}

FILL(NONE)は空バケットの行を作りません。EXPECT KEYS に Z を指定しても Z は現れず、A も観測のある 0、2、5 秒の 3 行だけです。EXPECT KEYS で未観測キーを見せるには、空の行を作る FILL 方針を使ってください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 4. FROM と TO の範囲でキー別に LINEAR を適用 {#example-4}

A と B の入力に期待キーを加え、3 キー×6 バケットの 18 行を返します。補間は**キーごと**に行います。A は 0 秒の観測があり 20〜30 を埋められますが、B の最初の観測は 1 秒で、0 秒は左端点がなく NULL です。同じ問い合わせでも、補間できる範囲はキーによって異なります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME IN('A','B') SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
 EXPECT KEYS('A','B','Z')) s ORDER BY NAME,B;
```

結果は **18 行** です。先頭 8 行を示します。

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| B | 0 | NULL |
| B | 1 | 10 |


## 5. 列ごとに異なる MAX AGE で別の列の直前値を使う {#example-5}

ここでの `A` と `B` は `TS13_MIX` から計算した 2 つの集計列の別名で、`A` は平均、`B` は最大値です。前の例の機器名とは区別します。0 秒のバケットには 10 と 30 が入り、AVG は 20、MAX は 30 です。1 秒のバケットは空ですが、`FILL(PREV(B) ..., PREV(A) ...)` の指定により、**互いの直前値** を使って補完されます。

- A は PREV(B)により、直前バケットの B の**30**になります。
- B は PREV(A)により、直前バケットの A の**20**になります。

2 秒は観測 40 があって両方 40、空の 3 秒も相互参照して両方 40 です。出力ごとに異なる MAX AGE を指定できます。補完した値が新しい根拠時刻になることはありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/05.json)

```sql
SELECT CAST((TO_TIMESTAMP(BUCKET)-1798729200000000000)/1000000000 AS LONG) AS SECOND,A,B
FROM (SELECT TIME AS BUCKET,AVG(V) AS A,MAX(V) AS B FROM TS13_MIX TIMESTAMP(TIME)
 SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729204000000000)
 FILL(PREV(B) MAX AGE 2s,PREV(A) MAX AGE 1s)) s ORDER BY BUCKET;
```

結果は **4 行** です。

| SECOND | A | B |
| --- | --- | --- |
| 0 | 20 | 30 |
| 1 | 30 | 20 |
| 2 | 40 | 40 |
| 3 | 40 | 40 |


## 6. SUBSAMPLE のウィンドウ関数で選択した行を絞る {#example-6}

`lttb(TIME,V,4) OVER(ORDER BY TIME)` が行ごとの選択結果を BOOL で返し、外側の WHERE KEEP で絞ります。ID 0、3、4、7 は[LTTB 句の例 1](/ja/dbms/query/subsample/lttb/#example-1)と同じです。

KEEP で絞らず取得すれば、全行について選択されたかを確認できます。アルゴリズムの選択結果の検証にも使えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/06.json)

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

結果は **4 行** です。

| ID | V |
| --- | --- |
| 0 | 0 |
| 3 | 7 |
| 4 | -1 |
| 7 | 3 |

### 抽出後に条件を適用する {#keep-filter}

共通実習の `TS13_SUB` で今度は LTTB の代わりに `UNIFORM(4)` を使います。ID 0～7 の 8 行から選んだ場合と、先に 5 行だけを残してから選んだ場合で結果は異なります。

| ID 条件の位置 | 選択する入力 | 選択後に画面に残る ID |
|---|---|---|
| 外側の SELECT | 0～7 から 0、2、5、7 を選び、5 以上を除外 | 0, 2 |
| 内側の SELECT | 0～4 から 4 行を選択 | 0, 1, 3, 4 |

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
) q WHERE KEEP AND ID < 5 ORDER BY ID;
```

抽出と範囲条件を別々に確認するには次のように分けます。結果は同じです。

```sql
SELECT ID FROM (
    SELECT ID FROM (
        SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
    ) q WHERE KEEP
) picked WHERE ID < 5 ORDER BY ID;
```

ウィンドウ関数と同じ SELECT 内に ID 条件を入れると、入力が 5 行になります。この 5 行から 4 点を選ぶので **0、1、3、4** が残ります。

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB WHERE ID < 5
) q WHERE KEEP ORDER BY ID;
```

## 7. EXPECT KEYS で出力範囲を省略した場合 {#example-7}

`FROM` と `TO` を指定せず `EXPECT KEYS` だけを書いたため、エラーになります。観測のないキーはバケットを作る根拠がないため、どの区間を埋めるかを出力範囲で明示する必要があります。系列キーも 1 つに限ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/07.json)

```sql
SELECT NAME,TIME,MAX(VALUE) FROM TS13_FILL SAMPLE BY 1s FILL(NULL) EXPECT KEYS('A','Z');
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (EXPECT KEYS requires one key and FROM/TO).
```


## 8. PREV に存在しない別名を指定した場合 {#example-8}

PREV(MISSING)が参照する MISSING という別名が SELECT にないため、エラーになります。参照できるのは同じ SELECT に公開した集計別名です。診断に問題の別名が表示されるので、入力ミスも確認できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/advanced/sampling/08.json)

```sql
SELECT TIME,AVG(V) AS A FROM TS13_MIX TIMESTAMP(TIME) SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV(MISSING) MAX AGE 2s);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2374 - Invalid FILL PREV reference (MISSING). The alias does not exist in the SELECT outputs.
```

## 暦による集計 {#calendar-buckets}

{{< dbms_since "v9.0.0" >}}

Standard の `ALIGN TO CALENDAR TIME ZONE` で地域を指定すると現地の暦に合わせます。夏時間の切り替え日は 23 時間または 25 時間になる場合があります。

[暦上の 1 日と 24 時間](/ja/dbms/query/date-arithmetic/)

## ソウルの午前 0 時から 1 日を集計する {#daily-aggregation-from-midnight-in-seoul}

{{< dbms_since "v9.0.0" >}}

共通実習とは別です。Standard の専用接続で `MB90_motor` がないことを確認します。セッションのタイムゾーンは入力時刻の解釈に、`ALIGN TO CALENDAR TIME ZONE` は集計する日付の境界に使います。以下はどちらもソウルです。

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
CREATE TAG TABLE MB90_motor (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 08:00:00',10);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 12:00:00',20);
EXEC TABLE_FLUSH(MB90_motor);
SELECT NAME, TIME, AVG(VALUE)
FROM MB90_motor
WHERE NAME = 'tag1'
  AND TIME >= '2020-01-01 00:00:00'
  AND TIME <  '2020-01-02 00:00:00'
SAMPLE BY 1d
ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
ORDER BY TIME;
```

タグ `tag1` の 2020 年 1 月 1 日 08 時と 12 時の測定は同じ日に入ります。結果はソウルの午前 0 時として表示される 1 行で、平均は `(10 + 20) ÷ 2 = 15` です。結果を確認したら今回作成したテーブルだけを削除し、実習用の接続を閉じます。

```sql
DROP TABLE MB90_motor;
```
