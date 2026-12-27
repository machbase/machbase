---
type: dbms
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: 문자열
description: 센서 경로 문자열에서 구분자가 처음 나타나는 위치를 찾습니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT INSTR('line/motor','/');
```

**이 입력의 결과 타입**  `UINTEGER`

**예상 결과**  `5`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

유효한 UTF-8에서는 첫 문자를 1로 세며, `SUBSTR`와 같은 문자 위치를 사용합니다. `LENGTH`는 바이트 수입니다.

```sql
SELECT INSTR('문자X', 'X'), LENGTH('문자X'), SUBSTR('문자X', 1, 2);
```

| 문자 | 문 | 자 | X |
|---|---:|---:|---:|
| 위치 | 1 | 2 | 3 |
| UTF-8 | 1–3 | 4–6 | 7 |

결과는 `3`, `7`, `문자`입니다. 잘못된 UTF-8 입력에서는 바이트 위치를 사용합니다.

대상 문자열에서 패턴 문자열이 시작하는 위치를 반환합니다. 위치는 1부터 시작합니다.

* 패턴이 없으면 0을 반환합니다.
* VARCHAR의 빈 패턴은 NULL로 처리합니다. TEXT 입력에서 NULL과 실제 길이 0인 값은 다릅니다. NULL 패턴은 NULL이고, 길이 0인 비NULL 패턴은 1입니다.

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
