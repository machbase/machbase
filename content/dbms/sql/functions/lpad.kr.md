---
type: dbms
title: LPAD
weight: 265
toc: true
hiddenNav: true
funcgroup: 문자열
description: 장비 번호의 왼쪽을 채워 고정 폭 식별자를 만듭니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT LPAD('72',4,'0');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `0072`

함께 보기 · [RPAD](/kr/dbms/sql/functions/rpad/)

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

유효한 UTF-8의 `SUBSTR` 위치와 길이, `LPAD`·`RPAD`의 목표 길이는 유니코드 코드 포인트 단위입니다. `LENGTH`는 저장 바이트 수입니다. [문자 위치 예제](/kr/dbms/sql/functions/instr/#reference)
잘못된 UTF-8은 바이트 기준으로 처리합니다. 문자 수를 맞춰도 VARCHAR 결과는 32,768바이트를 넘을 수 없습니다.

입력 문자열이 지정 길이가 될 때까지 왼쪽(LPAD) 또는 오른쪽(RPAD)에 문자를 채웁니다.

마지막 파라미터 char는 생략할 수 있으며, 생략 시 공백(' ')으로 채웁니다.
입력 값이 지정 길이보다 길면 문자를 덧붙이지 않고 앞에서부터 지정 길이만큼만 반환합니다.

```sql
LPAD(str, len, padstr)
RPAD(str, len, padstr)
```

```sql
Mach> CREATE LOG TABLE pad_table (c1 integer, c2 varchar(15));
Created successfully.

Mach> INSERT INTO pad_table VALUES (1, 'Antonio');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (25, 'Johnathan');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (30, 'M');
1 row(s) inserted.

Mach> SELECT LPAD(to_char(c1), 5, '0') FROM pad_table;
LPAD(to_char(c1), 5, '0')
-----------------------------
00030
00025
00001
[3] row(s) selected.

Mach> SELECT RPAD(to_char(c1), 5, '0') FROM pad_table;
RPAD(to_char(c1), 5, '0')
-----------------------------
30000
25000
10000
[3] row(s) selected.

Mach> SELECT LPAD(c2, 5) FROM pad_table;
LPAD(c2, 5)
---------------
    M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 5) FROM pad_table;
RPAD(c2, 5)
---------------
M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 10, '***') FROM pad_table;
RPAD(c2, 10, '***')
-----------------------
M*********
Johnathan*
Antonio***
[3] row(s) selected.
```
