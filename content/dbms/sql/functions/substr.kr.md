---
type: dbms
title: SUBSTR
weight: 307
toc: true
hiddenNav: true
funcgroup: 문자열
description: 경로에서 위치와 길이를 지정해 일부 문자열을 꺼냅니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT SUBSTR('line07',5,2);
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `07`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

유효한 UTF-8의 `SUBSTR` 위치와 길이, `LPAD`·`RPAD`의 목표 길이는 유니코드 코드 포인트 단위입니다. `LENGTH`는 저장 바이트 수입니다. [문자 위치 예제](/kr/dbms/sql/functions/instr/#reference)
잘못된 UTF-8은 바이트 기준으로 처리합니다. 문자 수를 맞춰도 VARCHAR 결과는 32,768바이트를 넘을 수 없습니다.

문자열 컬럼에서 START 위치부터 SIZE 길이만큼 잘라 반환합니다.

* START는 1부터 시작하며 0이면 NULL을 반환합니다.
* SIZE가 START 위치부터 남은 문자열 길이보다 크면 START 위치부터 문자열 끝까지 반환합니다.
SIZE는 선택 사항이며 생략하면 문자열 길이가 사용됩니다.

```sql
SUBSTRING(column_name, start, [length])
```

```sql
Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> INSERT INTO substr_table values('abstract');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
a
A
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
str
CDE
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
bstract
BCDEFG
[2] row(s) selected.

Mach> drop table substr_table;
Dropped successfully.

Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
A
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
CDE
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
BCDEFG
[1] row(s) selected.
```
