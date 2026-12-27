---
type: dbms
title: LEAST
weight: 260
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 같은 행의 여러 값 가운데 가장 작은 값을 구합니다. 여러 행의 최솟값에는 MIN을 사용합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT LEAST(3, 9, 4);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `3`

함께 보기 · [GREATEST](/kr/dbms/sql/functions/greatest/)

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

SELECT에서 타입을 알 수 없는 `LEAST(NULL, NULL)` 같은 호출은 오류가 날 수 있습니다. `LEAST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))`처럼 타입을 정하면 결과는 NULL입니다.

인자 순서를 바꿔도 공통 숫자 타입은 같습니다. 하나라도 NULL이면 결과는 NULL입니다.

| 입력 조합 | 결과 |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + 숫자 | DECIMAL |
| 부호 있는 정수 + 부호 없는 정수 | 양쪽 범위를 담는 정수형, 없으면 DECIMAL |

`9007199254740993` 같은 LONG의 끝자리도 보존합니다. DECIMAL로 바꾸면서 값이 달라지면 오류가 납니다. [CASE의 결정 규칙](/kr/dbms/sql/syntax/select-syntax/#case-number)과 비교하세요.

여러 컬럼/값을 입력하면 LEAST는 최소값, GREATEST는 최대값을 반환합니다.

입력 값이 1개이거나 없으면 오류로 처리됩니다. 입력 값이 NULL이면 NULL을 반환합니다. 따라서 입력이 컬럼인 경우 함수로 미리 변환해야 합니다.
비교할 수 없는 컬럼(BLOB, TEXT 등)이 포함되거나 비교를 위한 타입 변환이 불가능하면 오류로 처리됩니다.

```sql
LEAST(value_list, value_list,...)
GREATEST(value_list, value_list,...)
```

```sql
Mach> CREATE LOG TABLE lgtest_table(c1 INTEGER, c2 LONG, c3 VARCHAR(10), c4 VARCHAR(5));
Created successfully.

Mach> INSERT INTO lgtest_table VALUES (1, 2, 'abstract', 'ace');
1 row(s) inserted.

Mach> INSERT INTO lgtest_table VALUES (null, 100, null, 'bag');
1 row(s) inserted.

Mach> SELECT LEAST (c1, c2) FROM lgtest_table;
LEAST (c1, c2)
-----------------------
NULL
1
[2] row(s) selected.

Mach> SELECT LEAST (c1, c2, -1) FROM lgtest_table;
LEAST (c1, c2, -1)
-----------------------
NULL
-1
[2] row(s) selected.

Mach> SELECT GREATEST(c3, c4) FROM lgtest_table;
GREATEST(c3, c4)
--------------------
NULL
ace
[2] row(s) selected.

Mach> SELECT LEAST(c3, c4) FROM lgtest_table;
LEAST(c3, c4)
-----------------
NULL
abstract
[2] row(s) selected.

Mach> SELECT LEAST(NVL(c3, 'aa'), c4) FROM lgtest_table;
LEAST(NVL(c3, 'aa'), c4)
----------------------------
aa
abstract
[2] row(s) selected.
```
