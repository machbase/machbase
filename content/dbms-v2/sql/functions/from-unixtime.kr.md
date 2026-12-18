---
type: dbms-v2
title: FROM_UNIXTIME
weight: 245
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: Unix 초 단위로 기록된 시각을 DATETIME으로 읽습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_TIMESTAMP(FROM_UNIXTIME(1));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `1000000000`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

정수로 입력된 32비트 UNIXTIME 값을 datetime 타입으로 변환합니다. (UNIX_TIMESTAMP는 datetime 데이터를 32비트 UNIXTIME 정수로 변환합니다.)

아래 예제의 날짜와 시각은 UTC+09:00 기준입니다.

```sql
FROM_UNIXTIME(unix_timestamp_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671) FROM TEST;
FROM_UNIXTIME(315540671)
----------------------------------
1980-01-01 11:11:11 000:000:000

Mach> SELECT FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01')) FROM unix_table;
FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'))
------------------------------------------
2001-01-01 00:00:00 000:000:000
```
