---
type: dbms-v2
title: TO_TIMESTAMP
weight: 326
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: DATETIME을 Unix 기준 나노초로 변환합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `1000000000`

1초는 1,000,000,000나노초입니다. 초 단위의 [UNIX_TIMESTAMP](/kr/dbms-v2/sql/functions/unix-timestamp/)와 구별하세요.

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

datetime 타입을 UTC 기준 1970-01-01 00:00:00부터 경과한 나노초 값으로 변환합니다.

아래 예제의 날짜와 시각은 UTC+09:00 기준입니다.

```sql
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> create table datetime_tbl (c1 datetime);
Created successfully.

Mach> insert into datetime_tbl values ('2010-01-01 10:10:10');
1 row(s) inserted.

Mach> select to_timestamp(c1) from datetime_tbl;
to_timestamp(c1)
-----------------------
1262308210000000000
[1] row(s) selected.
```
