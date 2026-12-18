---
type: dbms-v2
title: YEAR
weight: 333
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 측정 시각에서 연도를 꺼냅니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT YEAR(TO_DATE('2026-05-02'));
```

**이 입력의 결과 타입**  `SHORT`

**예상 결과**  `2026`

함께 보기 · [MONTH](/kr/dbms-v2/sql/functions/month/) · [DAY](/kr/dbms-v2/sql/functions/day/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

입력 datetime 컬럼 값에서 각각 연, 월, 일을 추출해 정수로 반환합니다.

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> CREATE LOG TABLE extract_table(c1 DATETIME, c2 INTEGER);
Created successfully.

Mach> INSERT INTO extract_table VALUES (to_date('2001-01-01 12:30:00 000:000:000'), 1);
1 row(s) inserted.

Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM extract_table;
year(c1)    month(c1)   day(c1)
----------------------------------------
2001        1           1
```
