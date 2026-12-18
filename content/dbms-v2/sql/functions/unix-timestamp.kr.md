---
type: dbms-v2
title: UNIX_TIMESTAMP
weight: 329
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: DATETIME의 Unix 시각을 초 단위로 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT UNIX_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**이 입력의 결과 타입**  `UINTEGER`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

UNIX_TIMESTAMP는 유닉스 time() 시스템 콜 기준으로 date 타입 값을 32비트 정수로 변환하는 함수입니다. (FROM_UNIXTIME은 반대로 정수 값을 date 타입으로 변환합니다.)

```sql
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> CREATE table unix_table (c1 int);
Created successfully.

Mach> INSERT INTO unix_table VALUES (UNIX_TIMESTAMP('2001-01-01'));
1 row(s) inserted.

Mach> SELECT * FROM unix_table;
C1
--------------
978274800
[1] row(s) selected.
```
