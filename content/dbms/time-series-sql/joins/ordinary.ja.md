---
type: docs
title: '14.1.7 通常のJOINと時系列JOINを比較する'
weight: 70
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/ordinary/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} この章の演習は9.0 Standard Editionを使用します。通常のJOIN構文は8.5系でも利用できます。

通常のJOINで時系列JOINと同じ処理を試みたときの違いを説明します。
時系列データを結合する方法を選ぶための比較です。

**通常のJOINは1行を選択する処理ではありません。** ON条件を満たす**すべての組み合わせ**を返します。
`ON e.NAME=m.NAME` のようにキーだけを比較すると、イベント6行とmotorの18行がすべて対応し、
`6 × 18 = 108` 行になります（例4）。

同じデータで[ASOF JOIN](../asof/)を使うと、イベントごとに直前の観測を1つ選ぶため6行です。
この選択を時系列JOINなら1つの句で記述できます。
通常のJOINで同じ結果を得るには、グループごとの最大時刻を求めて再度結合する必要があります。

INNERは一致した組み合わせのみ、LEFTは左の未一致行も、RIGHTは右の未一致行も残します。
共通データでは全行のNAMEが同じで、いずれも108行になり違いが見えません。
そこで次の別データを使います。

| テーブル | 内容 |
|---|---|
| TS13_L | ID 1(K=A)、2(K=B)、3(K=NULL) |
| TS13_R | ID 101(K=A, V=5)、102(K=A, V=6)、103(K=C, V=7)、104(K=NULL, V=8) |

Aは両方、Bは左だけ、Cは右だけに存在します。NULLキーも両側に1行ずつあります。
条件をONとWHEREのどちらに置くかが、この節の要点です。

| 位置 | 効果 |
|---|---|
| ONに条件を追加 | 組み合わせの**候補**を減らします。保持側の未一致行は残ります。 |
| WHEREに条件を追加 | **完成した結果**を絞ります。NULLで補完した行が除外されます。 |

LEFT JOINの後で、右側の列がNULLでないことをWHEREで要求すると、NULL補完行が消え、
実質的にINNER JOINと同じ結果になります（例7）。LEFT JOINなのに左行が消える場合は、ここを確認してください。

**NULLキー同士は一致しません。** 通常の等価比較で `NULL = NULL` は真にならず、両側のNULLキー行は
それぞれ未一致のままです。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sqlを実行してから例を試します。

### 3つ以上のテーブルを結合する場合

Machbase 9.0 Standard Edition
の[複数の INNER JOIN](../../../reference/sql/syntax/select-syntax/#multi-inner-join)では複数の前の入力の列を使って新しいテーブルを結合できます。[範囲の自己結合](../../../reference/sql/syntax/select-syntax/#inner-self-range)は区間内の該当行をすべて返します。

時系列 JOIN は種類に応じて直前の観測の選択、補間、双方のイベント時刻の結合を行います。時間条件と `TIE`
の規則は[時系列 JOIN 構文](../../../reference/sql/syntax/time-series-join-syntax/)を参照してください。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [INNERで組み合わせと未一致を確認する](#example-1) | 正常系 |
| 2 | [INNERのONで候補値を絞る](#example-2) | 正常系 |
| 3 | [INNERの後にWHEREでNULLを除外する](#example-3) | 正常系 |
| 4 | [共通データをINNERで結合すると108行になる](#example-4) | 正常系 |
| 5 | [LEFTで組み合わせと未一致を確認する](#example-5) | 正常系 |
| 6 | [LEFTのONで候補値を絞る](#example-6) | 正常系 |
| 7 | [LEFTの後のWHEREでNULL補完行を除外する](#example-7) | 正常系 |
| 8 | [共通データではLEFTも108行になる](#example-8) | 正常系 |
| 9 | [RIGHTで組み合わせと未一致を確認する](#example-9) | 正常系 |
| 10 | [RIGHTのONで候補値を絞る](#example-10) | 正常系 |
| 11 | [RIGHTの後のWHEREでNULL補完行を除外する](#example-11) | 正常系 |
| 12 | [共通データではRIGHTも108行になる](#example-12) | 正常系 |

## 1. INNERで組み合わせと未一致を確認する {#example-1}

左のID 1（K=A）は右のID 101と102の両方に一致し、2行になります。
時系列JOINなら、この候補から1つを選ぶ場面です。
左のID 2（K=B）は対応先がなく、ID 3（K=NULL）も右のNULLキーと一致しないため、INNERの結果には入りません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は**2行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |

## 2. INNERのONで候補値を絞る {#example-2}

ONに `r.V>5` を加えると、V=5のID 101が候補から外れて1行になります。
INNERには未一致行を保持する側がないため、条件をONとWHEREのどちらに置いても結果は同じです。
LEFTとRIGHTでは違いが出ます（例6、10）。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は**1行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |

## 3. INNERの後にWHEREでNULLを除外する {#example-3}

INNER JOINはもともとNULL補完行を作らないため、WHEREで両側のIDがNULLでないことを要求しても例1と同じです。
この条件が結果を変えるのはLEFTとRIGHTです（例7、11）。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は**2行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |

## 4. 共通データをINNERで結合すると108行になる {#example-4}

共通データを `ON e.NAME=m.NAME` だけで結合すると108行になります。
イベント6行とmotorの18行はNAMEがすべて同じで、`6 × 18` の組み合わせがすべて生成されるためです。

同じデータの[ASOFの例1](../asof/#example-1)は6行です。
時系列JOINがイベントごとに1行を選ぶことによる違いです。
時刻条件を付けずキーだけで結合すると、結果行数は入力件数の積に増えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e INNER JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は**108行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |

## 5. LEFTで組み合わせと未一致を確認する {#example-5}

LEFT JOINは対応先がない左行も保持するため4行になります。
ID 1は101と102の2行に展開され、ID 2とID 3は右側がNULLになります。
ID 3（K=NULL）が右のNULLキーと一致しない点も確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は**4行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |

## 6. LEFTのONで候補値を絞る {#example-6}

ONに `r.V>5` を加えると101は候補から外れますが、**3行が残ります**。
ID 1は102だけに一致し、ID 2とID 3はNULL補完行として維持されます。
ONの条件は候補を絞るだけで、左行を消さないためです。
「条件を満たす右行があれば付け、なければ空にする」という処理です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は**3行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |

## 7. LEFTの後のWHEREでNULL補完行を除外する {#example-7}

同じLEFT JOINでも、WHEREで条件を付けると2行だけになります。
`r.ID IS NOT NULL` がNULL補完行を除外し、**INNER JOINと同じ結果**になるためです。

3行だった例6と比較してください。JOINの種類や条件が似ていても結果が変わります。
LEFT JOINで左行が消えた場合は、WHEREが右側の列に条件を付けていないか確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は**2行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |

## 8. 共通データではLEFTも108行になる {#example-8}

共通データではすべてのイベントに対応先があり、LEFTもINNERと同じ108行になります。
未一致がなければ、LEFTとINNERの違いは現れません。
違いを確かめるにはTS13_L、TS13_Rのように未一致を含むデータを使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e LEFT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は**108行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |

## 9. RIGHTで組み合わせと未一致を確認する {#example-9}

RIGHT JOINは右の未一致行を保持するため4行になります。
K=CのID 103とK=NULLのID 104は、左側がNULLの行として残ります。
例5のLEFTと比較すると、保持する側が入れ替わっていることが分かります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は**4行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 103 |
| NULL | 104 |
| 1 | 101 |
| 1 | 102 |

## 10. RIGHTのONで候補値を絞る {#example-10}

ONに `r.V>5` を加えても、**行数は4行のまま**ですが、内容が変わります。
V=5のID 101は条件を満たさず対応先を失います。それでもRIGHTが保持する側なので、
左がNULLの行として残ります。

保持側自身の値をONで制限すると、行は減らず対応関係だけが失われます。
右の行数を減らしたい場合は、WHEREまたは入力サブクエリーで絞ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は**4行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 101 |
| NULL | 103 |
| NULL | 104 |
| 1 | 102 |

## 11. RIGHTの後のWHEREでNULL補完行を除外する {#example-11}

WHEREで条件を付けると、左側がNULLの行はすべて除外され、2行になります。
RIGHT JOINでも、最終WHEREで左側の値を要求するとINNERと同じ結果になります。
4行だった例10と比較してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は**2行**です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |

## 12. 共通データではRIGHTも108行になる {#example-12}

共通データではRIGHTも108行で、INNER、LEFTと同じです。
これらの違いは未一致行がある場合に現れます。

時系列データをキーだけで結合すると、いずれの方式でも組み合わせは積で増えます。
「その時点の値を1つ」取得するなら[ASOF](../asof/)、[LT](../lt/)、[NEAREST](../nearest/)、
「区間を集計する」なら[WINDOW](../window/)を使ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e RIGHT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は**108行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |
