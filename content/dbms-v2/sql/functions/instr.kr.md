---
type: dbms-v2
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: 문자열
description: 센서 경로 문자열에서 구분자가 처음 나타나는 위치를 찾습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT INSTR('line/motor','/');
```

**이 입력의 결과 타입**  `UINTEGER`

**예상 결과**  `5`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

대상 문자열에서 패턴 문자열이 시작하는 위치를 반환합니다. 위치는 1부터 시작합니다.

* 패턴이 없으면 0을 반환합니다.
* 찾을 패턴의 길이가 0이거나 NULL이면 NULL을 반환합니다.

```sql
INSTR(target_string, pattern_string)
```

```sql
Mach> CREATE LOG TABLE string_table(c1 VARCHAR(20));
Created successfully.

Mach> INSERT INTO string_table VALUES ('abstract');
1 row(s) inserted.

Mach> INSERT INTO string_table VALUES ('override');
1 row(s) inserted.

Mach> SELECT c1, INSTR(c1, 'act') FROM string_table;
c1                    INSTR(c1, 'act')
------------------------------------------
override              0
abstract              6
[2] row(s) selected.
```
