---
type: dbms-v2
title: TO_CHAR
weight: 315
toc: true
hiddenNav: true
funcgroup: 변환
description: 날짜나 숫자를 보고서에서 사용할 형식의 문자열로 변환합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_CHAR(TO_DATE('2026-05-02'), 'YYYY-MM-DD');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `2026-05-02`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

주어진 데이터 타입을 문자열 타입으로 변환합니다. 타입에 따라 format_string을 지정할 수 있지만, 바이너리 타입에는 사용할 수 없습니다.

```sql
TO_CHAR(column)
```

**TO_CHAR: 기본 데이터 타입**

기본 데이터 타입은 아래와 같이 문자열 형태로 변환됩니다.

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

**TO_CHAR: 부동소수점 숫자**

* 5.5.6 버전부터 지원

float와 double 값을 문자열로 변환합니다.
포맷 표현식은 반복해서 사용할 수 없으며 '[letter][number]' 형태로 입력해야 합니다.

|포맷 표현식|설명|
|--|--|
|F / f|컬럼 값의 소수점 자릿수를 지정합니다. 입력 가능한 최대 값은 30입니다.|
|N / n|소수점 자릿수를 지정하고 정수부 3자리마다 콤마(,)를 삽입합니다. 입력 가능한 최대 값은 30입니다.|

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

**TO_CHAR: DATETIME 타입**

datetime 컬럼 값을 임의의 문자열로 변환하는 함수입니다. 이를 이용해 다양한 문자열을 생성하고 조합할 수 있습니다.

format_string을 생략하면 기본값은 "YYYY-MM-DD HH24: MI: SS mmm: uuu: nnn"입니다.

|포맷 표현식|설명|
|--|--|
|YYYY|연도를 4자리 숫자로 변환합니다.|
|YY|연도를 2자리 숫자로 변환합니다.|
|MM|월을 2자리 숫자로 변환합니다.|
|MON|월을 3자리 영문 약어로 변환합니다. (예: JAN, FEB, MAY, ...)|
|DD|일을 2자리 숫자로 변환합니다.|
|DAY|요일을 3자리 영문 약어로 변환합니다. (예: SUN, MON, ...)|
|IW|ISO 8601 규칙에 따라 특정 연도의 주차를 `1~53`으로 변환합니다(요일 고려).<br> - 한 주의 시작은 월요일입니다.<br> - 첫 주는 전년도 마지막 주로 간주될 수 있습니다. 마찬가지로 마지막 주는 다음 해의 첫 주로 간주될 수 있습니다.<br>    자세한 내용은 ISO 8601을 참고하십시오.|
|WW|요일을 고려하지 않고 특정 연도의 주차를 `1~53`으로 변환합니다.<br>즉, `1월 1일~1월 7일`은 1로 변환됩니다.|
|W|요일을 고려하지 않고 특정 월의 주차를 `1~5`로 변환합니다.<br>즉, `3월 1일~3월 7일`은 1로 변환됩니다.|
|HH|시간을 2자리 숫자로 변환합니다.|
|HH12|시간을 `1~12` 범위의 2자리 숫자로 변환합니다.|
|HH24|시간을 `00~23` 범위의 2자리 숫자로 변환합니다.|
|HH2, HH3, HH6|HH 뒤 숫자 단위로 시간을 절단합니다.<br><br>예를 들어 HH6을 사용하면 `0~5`는 0, `6~11`은 6으로 표시합니다.<br>이 표현은 시간열 통계 계산에 유용합니다.<br>이 값은 24시간 기준으로 표시됩니다.|
|MI|분을 2자리 숫자로 표시합니다.|
|MI2, MI5, MI10, MI20, MI30|MI 뒤 숫자 단위로 분을 절단합니다.<br><br>예를 들어 MI30은 `0~29`분은 0, `30~59`분은 30으로 표시합니다.<br>이 표현은 시간열 통계 계산에 유용합니다.|
|SS|초를 2자리 숫자로 표시합니다.|
|SS2, SS5, SS10, SS20, SS30|SS 뒤 숫자 단위로 초를 절단합니다.<br><br>예를 들어 SS30은 `0~29`초는 0, `30~59`초는 30으로 표시합니다.<br>이 표현은 시간열 통계 계산에 유용합니다.|
|AM|시간을 AM/PM으로 표시합니다.|
|mmm|밀리초를 3자리 숫자로 표시합니다.<br><br>값 범위는 `0~999`입니다.|
|uuu|마이크로초를 3자리 숫자로 표시합니다.<br><br>값 범위는 `0~999`입니다.|
|nnn|나노초를 3자리 숫자로 표시합니다.<br><br>값 범위는 `0~999`입니다.|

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

**TO_CHAR: 지원하지 않는 타입**

현재 TO_CHAR는 바이너리 타입을 지원하지 않습니다.

바이너리를 UTF-8 문자로 변환하려면 CAST 또는 [BLOB_TO_TEXT](/kr/dbms-v2/sql/functions/blob-to-text/)를 사용합니다.
비 UTF-8 입력은 BLOB_TO_TEXT에 charset을 명시합니다. 작은 값의 HEX 표현은 TO_HEX를
사용하며 바이너리의 화면 표시와 문자셋 변환을 구분합니다.
