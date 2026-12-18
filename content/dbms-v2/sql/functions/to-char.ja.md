---
type: dbms-v2
title: TO_CHAR
weight: 315
toc: true
hiddenNav: true
funcgroup: 変換
description: 日付や数値をレポート用の書式に合わせて文字列に変換します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_CHAR(TO_DATE('2026-05-02'), 'YYYY-MM-DD');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `2026-05-02`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

指定データ型を文字列型へ変換します。型に応じて format_string を指定できますが、バイナリ型には使用できません。

```sql
TO_CHAR(column)
```

**基本データ型の TO_CHAR**

基本データ型は次のように文字列へ変換します。

```sql
Mach> CREATE LOG TABLE fixed_table (id1 SHORT, id2 INTEGER, id3 LONG, id4 FLOAT, id5 DOUBLE, id6 IPV4, id7 IPV6, id8 VARCHAR (128));
Created successfully.

Mach> INSERT INTO fixed_table values(200, 19234, 1234123412, 3.14, 7.8338, '192.168.0.1', '::127.0.0.1', 'log varchar');
1 row(s) inserted.

Mach> SELECT '[ ' || TO_CHAR(id1) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id1) || ' ]'
------------------------------------------------------------------------------------
[ 200 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id2) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id2) || ' ]'
------------------------------------------------------------------------------------
[ 19234 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id3) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id3) || ' ]'
------------------------------------------------------------------------------------
[ 1234123412 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id4) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id4) || ' ]'
------------------------------------------------------------------------------------
[ 3.140000 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id5) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id5) || ' ]'
------------------------------------------------------------------------------------
[ 7.833800 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id6) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id6) || ' ]'
------------------------------------------------------------------------------------
[ 192.168.0.1 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id7) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id7) || ' ]'
------------------------------------------------------------------------------------
[ 0000:0000:0000:0000:0000:0000:7F00:0001 ]
[1] row(s) selected.

Mach> SELECT '[ ' || TO_CHAR(id8) || ' ]' FROM fixed_table;
'[ ' || TO_CHAR(id8) || ' ]'
------------------------------------------------------------------------------------
[ log varchar ]
[1] row(s) selected.
```

**浮動小数点数の TO_CHAR**

* バージョン 5.5.6 以降でサポート

float と double 値を文字列へ変換します。書式指定子は繰り返して使用できず、'[letter][number]'形式で指定します。

| 書式指定子 | 説明 |
|--|--|
|F / f|列値の小数桁数を指定します。最大値は 30 です。|
|N / n|小数桁数を指定し、整数部の 3 桁ごとにカンマ（,）を挿入します。最大値は 30 です。|

```sql
Mach> create table float_table (i1 float, i2 double);
Created successfully.

Mach> insert into float_table values (1.23456789, 1234.5678901234567890);
1 row(s) inserted.

Mach> select TO_CHAR(i1, 'f8'), TO_CHAR(i2, 'N9') from float_table;
TO_CHAR(i1, 'f8')       TO_CHAR(i2, 'N9')
--------------------------------------------------------------
1.23456788              1,234.567890123
[1] row(s) selected.
```

**DATETIME の TO_CHAR**

datetime 列の値を指定形式の文字列へ変換する関数です。さまざまな文字列を生成し、組み合わせることができます。

`format_string` を省略すると、デフォルトの `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn` が使用されます。

| 書式指定子 | 説明 |
|--|--|
|YYYY|年を 4 桁の数値へ変換します。|
|YY|年を 2 桁の数値へ変換します。|
|MM|月を 2 桁の数値へ変換します。|
|MON|月を英語 3 文字の略称へ変換します（例 JAN, FEB, MAY, ...）。|
|DD|日を 2 桁の数値へ変換します。|
|DAY|曜日を英語 3 文字の略称へ変換します（例 SUN, MON, ...）。|
|IW|ISO 8601 に従い、曜日を考慮して年内の週番号を `1~53` へ変換します。<br> - 週は月曜日から始まります。<br> - 最初の週を前年の最終週とみなす場合があります。同様に、最終週を翌年の最初の週とみなす場合もあります。<br>詳細は ISO 8601 を参照してください。|
|WW|曜日にかかわらず年内の週番号を `1～53` で返します。<br>つまり `1月1日～1月7日` は 1 になります。|
|W|曜日にかかわらず月内の週番号を `1～5` で返します。<br>つまり `3月1日～3月7日` は 1 になります。|
|HH|時を 2 桁の数値へ変換します。|
|HH12|時を `1~12` の範囲の 2 桁の数値へ変換します。|
|HH24|時を `00~23` の範囲の 2 桁の数値へ変換します。|
|HH2, HH3, HH6|HH の後の数値単位で時を切り捨てます。<br><br>例えば HH6 では `0~5` を 0、`6~11` を 6 と表示します。<br>時系列統計の計算に便利です。<br>24 時間制で表示します。|
|MI|分を 2 桁の数値で表示します。|
|MI2, MI5, MI10, MI20, MI30|MI の後の数値単位で分を切り捨てます。<br><br>例えば MI30 では `0~29` 分を 0、`30~59` 分を 30 と表示します。<br>時系列統計の計算に便利です。|
|SS|秒を 2 桁の数値で表示します。|
|SS2, SS5, SS10, SS20, SS30|SS の後の数値単位で秒を切り捨てます。<br><br>例えば SS30 では `0~29` 秒を 0、`30~59` 秒を 30 と表示します。<br>時系列統計の計算に便利です。|
|AM|時刻を AM/PM で表示します。|
|mmm|ミリ秒を 3 桁の数値で表示します。<br><br>範囲は `0~999` です。|
|uuu|マイクロ秒を 3 桁の数値で表示します。<br><br>範囲は `0~999` です。|
|nnn|ナノ秒を 3 桁の数値で表示します。<br><br>範囲は `0~999` です。|

```sql
Mach> CREATE LOG TABLE datetime_table (id integer, dt datetime);
Created successfully.

Mach> INSERT INTO  datetime_table values(1, TO_DATE('1999-11-11 1:2:3 4:5:6'));
1 row(s) inserted.

Mach> INSERT INTO  datetime_table values(2, TO_DATE('2012-11-11 1:2:3 4:5:6'));
1 row(s) inserted.

Mach> INSERT INTO  datetime_table values(3, TO_DATE('2013-11-11 1:2:3 4:5:6'));
1 row(s) inserted.

Mach> INSERT INTO  datetime_table values(4, TO_DATE('2014-12-30 11:22:33 444:555:666'));
1 row(s) inserted.

Mach> SELECT id, dt FROM datetime_table WHERE dt > TO_DATE('2000-11-11 1:2:3 4:5:0');
id          dt
-----------------------------------------------
4           2014-12-30 11:22:33 444:555:666
3           2013-11-11 01:02:03 004:005:006
2           2012-11-11 01:02:03 004:005:006
[3] row(s) selected.

Mach> SELECT id, dt FROM datetime_table WHERE dt > TO_DATE('2013-11-11 1:2:3') and dt < TO_DATE('2014-11-11 1:2:3');
id          dt
-----------------------------------------------
3           2013-11-11 01:02:03 004:005:006
[1] row(s) selected.

Mach> SELECT id, TO_CHAR(dt) FROM datetime_table;
id          TO_CHAR(dt)
-------------------------------------------------------------------------------------------------
4           2014-12-30 11:22:33 444:555:666
3           2013-11-11 01:02:03 004:005:006
2           2012-11-11 01:02:03 004:005:006
1           1999-11-11 01:02:03 004:005:006
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY')
-------------------------------------------------------------------------------------------------
4           2014
3           2013
2           2012
1           1999
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY-MM') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY-MM')
-------------------------------------------------------------------------------------------------
4           2014-12
3           2013-11
2           2012-11
1           1999-11
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY-MM-DD') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY-MM-DD')
-------------------------------------------------------------------------------------------------
4           2014-12-30
3           2013-11-11
2           2012-11-11
1           1999-11-11
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY-MM-DD TO_CHAR') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY-MM-DD TO_CHAR')
-------------------------------------------------------------------------------------------------
4           2014-12-30 TO_CHAR
3           2013-11-11 TO_CHAR
2           2012-11-11 TO_CHAR
1           1999-11-11 TO_CHAR
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS')
-------------------------------------------------------------------------------------------------
4           2014-12-30 11:22:33
3           2013-11-11 01:02:03
2           2012-11-11 01:02:03
1           1999-11-11 01:02:03
[4] row(s) selected.

Mach> SELECT id, TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS mmm.uuu.nnn') FROM datetime_table;
id          TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS mmm.
-------------------------------------------------------------------------------------------------
4           2014-12-30 11:22:33 444.555.666
3           2013-11-11 01:02:03 004.005.006
2           2012-11-11 01:02:03 004.005.006
1           1999-11-11 01:02:03 004.005.006
[4] row(s) selected.
```

**TO_CHAR がサポートしない型**

現在 TO_CHAR はバイナリ型をサポートしません。

バイナリを UTF-8 文字に変換するには CAST または[BLOB_TO_TEXT](/ja/dbms-v2/sql/functions/blob-to-text/)を使います。UTF-8 以外の入力には BLOB_TO_TEXT で文字セットを指定します。小さい値の 16 進表記には TO_HEX を使い、バイナリの画面表示と文字セット変換を区別します。
