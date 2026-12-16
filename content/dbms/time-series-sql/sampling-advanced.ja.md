---
type: docs
title: '14.5 サンプリングの追加機能'
weight: 50
toc: true
aliases:
  - /dbms-9.0/time-series-sql/sampling-advanced/
---

{{< dbms_since "v9.0.0" >}}

この節では3つの機能を扱います。

- **EXPECT KEYS**: 観測がない装置も共通の出力軸に含めます。今日1件もデータが届いていない設備などを探せます。
- **相互参照するPREV**: 空のバケットを、同じSELECTの別の集計出力の直前値で埋めます。
- **SUBSAMPLEのウィンドウ形式**: 直接行を除かず、選択されたかをBOOLで取得して外側で絞ります。

## EXPECT KEYSと相互参照するPREV

EXPECT KEYSは観測済みのキー集合に期待するキーを**追加**します。
出力をその一覧に制限する条件ではありません。
`EXPECT KEYS('A','Z')` でも、入力にCがあればCも出力します。
対象を限定するには、以下の例のようにWHEREで入力も絞ってください。

明示的なFROM/TOと、**1つ**の系列キーが必要です（例7）。NULLの期待キーは使えません。
FILL(NONE)は空の行を作らないため、期待キーを指定しても効果はありません（例3）。

`PREV(alias) MAX AGE 期間` は同じSELECTの**別の集計別名**を参照します。
Aの方針にPREV(B)を指定すると、Aの空バケットをBの直前値で埋めます（例5）。
両方の型が対応している必要があります。期間は値を受ける側の方針に指定します。
存在しない別名は指定できません（例8）。

## SUBSAMPLEのウィンドウ形式

[SUBSAMPLE句](../subsample/)が直接行を間引くのに対し、ウィンドウ形式は元の行ごとに選択結果をBOOLで返します。
外側のSELECTでその値をWHERE条件にすると同じ結果になります（例6）。
非選択行も確認したい場合や、別の条件と組み合わせる場合に便利です。

OVERにはORDER BYが必要です。
lttb、minmax、m4、sdtには時刻引数を追加します。
uniformとcadenceはOVERの順序をそのまま使います。
PARTITION BYをサポートするのはsdtだけで、別のROWS/RANGEフレームとは組み合わせられません。

構文は[SUBSAMPLE句とウィンドウ形式のBNF](../../reference/sql/syntax/subsample-syntax/)を参照してください。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [観測がない装置Zを共通軸に含める](#example-1) | 正常系 |
| 2 | [観測のないバケットを定数で表す](#example-2) | 正常系 |
| 3 | [EXPECT KEYSでもNONEは空の行を作らない](#example-3) | 正常系 |
| 4 | [キー別のLINEARとFROM/TO](#example-4) | 正常系 |
| 5 | [相互参照するPREVに出力別の期間を指定する](#example-5) | 正常系 |
| 6 | [SUBSAMPLEのウィンドウ形式で選択結果を絞る](#example-6) | 正常系 |
| 7 | [EXPECT KEYSには出力範囲が必要](#example-7) | エラー確認 |
| 8 | [PREVの参照先別名が必要](#example-8) | エラー確認 |

## 1. 観測がない装置Zを共通軸に含める {#example-1}

入力を `WHERE NAME='A'` に限定しても、結果にはZも含まれます。
EXPECT KEYS('A','Z')がZを追加するためです。AとZが各6バケットで計12行になります。

Zには観測がなく、全バケットがNULLです。根拠のない値を作らず、
データが届かない設備も画面から消さずに示すことができます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は**12行**です。先頭8行を示します。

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

## 2. 観測のないバケットを定数で表す {#example-2}

FILL(0)ではZの全バケットが0です。
件数なら0で適切ですが、この例のMAXでは「測定値が0だった」と誤認されることがあります。
未観測キーを0で埋める場合は、その意味が用途に合うか確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は**12行**です。先頭8行を示します。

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

## 3. EXPECT KEYSでもNONEは空の行を作らない {#example-3}

FILL(NONE)は空バケットの行を作りません。
EXPECT KEYSにZを指定してもZは現れず、Aも観測のある0、2、5秒の3行だけです。
EXPECT KEYSで未観測キーを見せるには、空の行を作るFILL方針を使ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

結果は**3行**です。

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |

## 4. キー別のLINEARとFROM/TO {#example-4}

AとBの入力に期待キーを加え、3キー×6バケットの18行を返します。
補間は**キーごと**に行います。
Aは0秒の観測があり20〜30を埋められますが、Bの最初の観測は1秒で、0秒は左端点がなくNULLです。
同じ問い合わせでも、補間できる範囲はキーによって異なります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME IN('A','B') SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
 EXPECT KEYS('A','B','Z')) s ORDER BY NAME,B;
```

結果は**18行**です。先頭8行を示します。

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

## 5. 相互参照するPREVに出力別の期間を指定する {#example-5}

TS13_MIXの0秒には10と30があり、AVGは20、MAXは30です。
空の1秒には `FILL(PREV(B) ..., PREV(A) ...)` を指定し、値を**相互に参照**します。

- AはPREV(B)により、直前バケットのBの**30**になります。
- BはPREV(A)により、直前バケットのAの**20**になります。

2秒は観測40があって両方40、空の3秒も相互参照して両方40です。
出力ごとに異なるMAX AGEを指定できます。補完した値が新しい根拠時刻になることはありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.json)

```sql
SELECT CAST((TO_TIMESTAMP(BUCKET)-1798729200000000000)/1000000000 AS LONG) AS SECOND,A,B
FROM (SELECT TIME AS BUCKET,AVG(V) AS A,MAX(V) AS B FROM TS13_MIX TIMESTAMP(TIME)
 SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729204000000000)
 FILL(PREV(B) MAX AGE 2s,PREV(A) MAX AGE 1s)) s ORDER BY BUCKET;
```

結果は**4行**です。

| SECOND | A | B |
| --- | --- | --- |
| 0 | 20 | 30 |
| 1 | 30 | 20 |
| 2 | 40 | 40 |
| 3 | 40 | 40 |

## 6. SUBSAMPLEのウィンドウ形式で選択結果を絞る {#example-6}

`lttb(TIME,V,4) OVER(ORDER BY TIME)` が行ごとの選択結果をBOOLで返し、外側のWHERE KEEPで絞ります。
ID 0、3、4、7は[LTTB句の例1](../subsample/lttb/#example-1)と同じです。

KEEPで絞らず取得すれば、全行について選択されたかを確認できます。
アルゴリズムの選択結果の検証にも使えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.json)

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

結果は**4行**です。

| ID | V |
| --- | --- |
| 0 | 0 |
| 3 | 7 |
| 4 | -1 |
| 7 | 3 |

### 抽出後に条件を適用する {#keep-filter}

共通の `TS13_SUB` は ID 0～7 の8行です。全体から4点を抽出すると 0、2、5、7 です。その後に ID が5未満の行に絞ると **0、2** が残ります。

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

ID 条件をウィンドウ関数と同じ SELECT 内に置くと入力は5行です。この5行から4点を選ぶと **0、1、3、4** が残ります。

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB WHERE ID < 5
) q WHERE KEEP ORDER BY ID;
```

## 7. EXPECT KEYSには出力範囲が必要 {#example-7}

FROMとTOなしでEXPECT KEYSを指定するとエラーになります。
観測がないキーには軸を決める根拠がないため、埋める区間を明示する必要があります。
系列キーも1つにしてください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.json)

```sql
SELECT NAME,TIME,MAX(VALUE) FROM TS13_FILL SAMPLE BY 1s FILL(NULL) EXPECT KEYS('A','Z');
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (EXPECT KEYS requires one key and FROM/TO).
```

## 8. PREVの参照先別名が必要 {#example-8}

PREV(MISSING)が参照するMISSINGという別名がSELECTにないため、エラーになります。
参照できるのは同じSELECTに公開した集計別名です。
診断に問題の別名が表示されるので、入力ミスも確認できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.json)

```sql
SELECT TIME,AVG(V) AS A FROM TS13_MIX TIMESTAMP(TIME) SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV(MISSING) MAX AGE 2s);
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2374 - Invalid FILL PREV reference (MISSING). The alias does not exist in the SELECT outputs.
```

## 暦による集計

{{< dbms_since "v9.0.0" >}}

Standard の `ALIGN TO CALENDAR TIME ZONE` で地域を指定すると現地の暦に合わせます。夏時間の切り替え日は23時間または25時間になる場合があります。

[1日と24時間](../date-arithmetic/)

## ソウルの午前0時から1日を集計

{{< dbms_since "v9.0.0" >}}

Standard の実習用接続を使います。入力の解釈と暦の境界に地域を指定します。2件は同じ日になり平均は15です。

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
DROP TABLE MB90_motor;
```
