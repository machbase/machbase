---
type: dbms
title: UNIX_TIMESTAMP
weight: 329
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: DATETIME의 Unix 시각을 초 단위로 구합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT UNIX_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**이 입력의 결과 타입**  `UINTEGER`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

초 미만은 버립니다. UINTEGER 결과는 `0`~`4294967294`초입니다. `4294967295`초는 NULL 예약값이고 그보다 큰 초는 `ERR-02325`입니다. DATETIME NULL은 NULL입니다.

`UNIX_TIMESTAMP`는 시각을 1970년 1월 1일 00시 UTC부터 경과한 초로 변환합니다.
`FROM_UNIXTIME`은 이 정수 값을 DATETIME으로 변환합니다.

시차가 없는 문자열은 **현재 세션 시간대**에 따라 해석됩니다.
`2001-01-01`의 자정은 서울(UTC+09:00) 기준으로 978274800이고 UTC 기준으로는 978307200입니다.
아래 기록은 서울 시간대의 예입니다. [시간대별 표시 비교](/kr/dbms/query/time-zones/)에서 차이를 확인하세요.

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
