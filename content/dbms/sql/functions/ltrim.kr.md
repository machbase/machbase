---
type: dbms
title: LTRIM
weight: 266
toc: true
hiddenNav: true
funcgroup: 문자열
description: 코드 왼쪽의 불필요한 채움 문자를 제거합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT LTRIM('007','0');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `7`

함께 보기 · [RTRIM](/kr/dbms/sql/functions/rtrim/)

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

유효한 UTF-8 패턴은 문자 집합입니다. 예를 들어 `LTRIM('ABBA7','BA')`과 `RTRIM('7ABBA','BA')`은 모두 `7`입니다. A와 B가 이어지는 동안 하나씩 제거하며 순서는 상관없습니다.

첫 번째 인자에서 패턴 문자열에 포함된 문자를 제거합니다. LTRIM은 왼쪽부터, RTRIM은 오른쪽부터 패턴에 포함된 문자를 검사하며, 패턴에 없는 문자를 만나면 멈춥니다. 모든 문자가 패턴에 포함되어 있으면 NULL을 반환합니다.

패턴을 지정하지 않으면 공백(' ')을 기준으로 공백을 제거합니다.

```sql
LTRIM(column_name, pattern)
RTRIM(column_name, pattern)
```

```sql
Mach> CREATE LOG TABLE trim_table1(name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table1 VALUES ('   smith   ');
1 row(s) inserted.

Mach> SELECT ltrim(name) FROM trim_table1;
ltrim(name)
---------------
smith
[1] row(s) selected.

Mach> SELECT rtrim(name) FROM trim_table1;
rtrim(name)
---------------
   smith
[1] row(s) selected.

Mach> SELECT ltrim(name, ' s') FROM trim_table1;
ltrim(name, ' s')
---------------------
mith
[1] row(s) selected.

Mach> SELECT rtrim(name, 'h ') FROM trim_table1;
rtrim(name, 'h ')
---------------------
   smit
[1] row(s) selected.

Mach> CREATE LOG TABLE trim_table2 (name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table2 VALUES ('ddckaaadkk');
1 row(s) inserted.

Mach> SELECT ltrim(name, 'dc') FROM trim_table2;
ltrim(name, 'dc')
---------------------
kaaadkk
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dk') FROM trim_table2;
rtrim(name, 'dk')
---------------------
ddckaaa
[1] row(s) selected.

Mach> SELECT ltrim(name, 'dckak') FROM trim_table2;
ltrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dckak') FROM trim_table2;
rtrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.
```
