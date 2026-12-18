---
type: dbms-v2
title: TO_DATE_SAFE
weight: 317
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 잘못된 날짜 표기가 섞였을 때 변환할 수 없는 입력을 식별합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_DATE_SAFE('not-a-date');
```

**이 입력의 결과 타입**  `DATETIME`

**예상 결과**  `NULL`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

TO_DATE()와 유사하지만 변환에 실패하면 오류 없이 NULL을 반환합니다.

```sql
TO_DATE_SAFE(date_string [, format_string])
```

```sql
Mach> CREATE LOG TABLE date_table (ts DATETIME);
Created successfully.

Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-01', 'YYYY-MM-DD'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-02', 'YYYY'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD'));
1 row(s) inserted.

Mach> SELECT ts FROM date_table;
ts
----------------------------------
NULL
NULL
2016-01-01 00:00:00 000:000:000
[3] row(s) selected.
```
