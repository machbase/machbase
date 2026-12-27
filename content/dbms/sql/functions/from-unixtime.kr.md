---
type: dbms
title: FROM_UNIXTIME
weight: 245
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: Unix 초 단위로 기록된 시각을 DATETIME으로 읽습니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT TO_TIMESTAMP(FROM_UNIXTIME(1));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `1000000000`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

UTC 1970-01-01부터 `0`~`4294967294`초까지 허용합니다. `-1`과 `4294967295`는 NULL이고 다른 음수와 `4294967296` 이상은 범위 초과입니다. 밀리초 값은 초로 변환해서 전달하세요.

정수로 입력된 32비트 UNIXTIME 값을 datetime 타입으로 변환합니다. (UNIX_TIMESTAMP는 datetime 데이터를 32비트 UNIXTIME 정수로 변환합니다.)

아래 예제의 날짜와 시각은 UTC+09:00 기준입니다.

```sql
FROM_UNIXTIME(unix_timestamp_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
FROM_UNIXTIME(315540671)
----------------------------------
1980-01-01 11:11:11 000:000:000

Mach> SELECT FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'));
FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'))
------------------------------------------
2001-01-01 00:00:00 000:000:000
```
