---
type: dbms
title: LENGTH
weight: 261
toc: true
hiddenNav: true
funcgroup: 문자열
description: 문자열이나 바이너리 값의 길이를 확인합니다. 한글은 글자 수와 바이트 수가 다를 수 있습니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT LENGTH('MOTOR');
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `5`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

유효한 UTF-8의 `SUBSTR` 위치와 길이, `LPAD`·`RPAD`의 목표 길이는 유니코드 코드 포인트 단위입니다. `LENGTH`는 저장 바이트 수입니다. [문자 위치 예제](/kr/dbms/sql/functions/instr/#reference)
잘못된 UTF-8은 바이트 기준으로 처리합니다. 문자 수를 맞춰도 VARCHAR 결과는 32,768바이트를 넘을 수 없습니다.

문자열 컬럼의 길이를 반환합니다. 반환 값은 영문(ASCII) 기준 바이트 수입니다.

```sql
LENGTH(column_name)
```

```sql
Mach> CREATE LOG TABLE length_table (id1 INTEGER, id2 DOUBLE, name VARCHAR(15));
Created successfully.

Mach> INSERT INTO length_table VALUES(1, 10, 'Around the Horn');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(NULL, 20, 'Alfreds Futterkiste');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(3, NULL, 'Antonio Moreno');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(4, 40, NULL);
1 row(s) inserted.

Mach> select * FROM length_table;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
3           NULL                        Antonio Moreno
NULL        20                          Alfreds Futterk
1           10                          Around the Horn
[4] row(s) selected.

Mach> select id1 * 10 FROM length_table;
id1 * 10
-----------------------
40
30
NULL
10
[4] row(s) selected.

Mach> select * FROM length_table Where id1 > 1 and id2 < 50;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
[1] row(s) selected.

Mach> select name || ' with null concat' FROM length_table;
name || ' with null concat'
------------------------------------
NULL
Antonio Moreno with null concat
Alfreds Futterk with null concat
Around the Horn with null concat
[4] row(s) selected.

Mach> select LENGTH(name) FROM length_table;
LENGTH(name)
---------------
NULL
14
15
15
[4] row(s) selected.
```
