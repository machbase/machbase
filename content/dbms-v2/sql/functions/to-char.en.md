---
type: dbms-v2
title: TO_CHAR
weight: 315
toc: true
hiddenNav: true
funcgroup: Conversion
description: Format a date or number as a string for use in a report.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_CHAR(TO_DATE('2026-05-02'), 'YYYY-MM-DD');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `2026-05-02`

## Syntax and usage {#reference}

{{< v2-cut >}}

Converts the input data type to a string. format_string is available depending on type, but cannot
be used for binary types.

```sql
TO_CHAR(column)
```

**TO_CHAR for basic data types**

Basic data types convert to strings as shown below.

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

**TO_CHAR for floating-point values**

* Supported from 5.5.6

Converts float and double values to strings.
The format expression cannot be repeated and must have the form '[letter][number]'.

| Format | Description |
|--|--|
|F / f|Set the number of decimal places up to a maximum of 30.|
|N / n|Specify the decimal places and insert a comma (,) every three digits in the integer part. The maximum accepted value is 30.|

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

**TO_CHAR for DATETIME**

Converts datetime column values to formatted strings that can be generated and combined as needed.

If you omit `format_string`, the default is `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`.

| Format | Description |
|--|--|
|YYYY|Format the year with four digits.|
|YY|Format the year with two digits.|
|MM|Format the month with two digits.|
|MON|Format the month as a three-letter English abbreviation (JAN, FEB, MAY, ...).|
|DD|Format the day of the month with two digits.|
|DAY|Format the weekday as a three-letter English abbreviation (SUN, MON, ...).|
|IW|Return the ISO 8601 week number (`1–53`), taking the weekday into account.<br>The week starts on Monday.<br>Days at the beginning of the year can fall in the final week of the previous year. Likewise, days at the end can fall in the first week of the next year.<br>See ISO 8601 for details.|
|WW|Return the week number within the year (`1–53`) regardless of weekday.<br>`January 1–7` is week 1.|
|W|Return the week number within the month (`1–5`) regardless of weekday.<br>`March 1–7` is week 1.|
|HH|Format the hour with two digits.|
|HH12|Format the hour with two digits in the range `1–12`.|
|HH24|Format the hour with two digits in the range `00–23`.|
|HH2, HH3, HH6|Truncate the hour to a multiple of the number following HH.<br><br>With HH6, hours `0–5` display as 0 and `6–11` as 6.<br>Use this format for time-series statistics.<br>The display uses a 24-hour clock.|
|MI|Display the minute with two digits.|
|MI2, MI5, MI10, MI20, MI30|Truncate the minutes to a multiple of the number following MI.<br><br>With MI30, minutes `0–29` display as 0 and `30–59` as 30.<br>Use this format for time-series statistics.|
|SS|Display the seconds with two digits.|
|SS2, SS5, SS10, SS20, SS30|Truncate the seconds to a multiple of the number following SS.<br><br>With SS30, seconds `0–29` display as 0 and `30–59` as 30.<br>Use this format for time-series statistics.|
|AM|Display the time with an AM or PM indicator.|
|mmm|Display the millisecond component with three digits.<br><br>Its range is `0–999`.|
|uuu|Display the microsecond component with three digits.<br><br>Its range is `0–999`.|
|nnn|Display the nanosecond component with three digits.<br><br>Its range is `0–999`.|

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

**Types unsupported by TO_CHAR**

TO_CHAR currently does not support binary types.

To convert binary data to UTF-8 text, use CAST or [BLOB_TO_TEXT](/dbms-v2/sql/functions/blob-to-text/). Specify the source charset in BLOB_TO_TEXT for other encodings. Use TO_HEX for the hexadecimal representation of small values. Displaying binary data and converting its character encoding are separate operations.
