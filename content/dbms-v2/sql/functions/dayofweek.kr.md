---
type: dbms-v2
title: DAYOFWEEK
weight: 230
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 측정일의 요일 번호를 확인합니다. 숫자와 요일의 대응을 확인한 뒤 근무일 필터를 만드세요.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT DAYOFWEEK(TO_DATE('2026-01-05'));
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `1`

2026년 1월 5일은 월요일입니다.

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

DATETIME 값의 요일을 정수로 반환합니다.

[TO_CHAR (time, 'DAY')](/kr/dbms-v2/sql/functions/to-char/)와 의미적으로 동일하지만, 여기서는 정수를 반환합니다.

```sql
DAYOFWEEK(date_val)
```

반환되는 자연수는 아래 표와 같이 요일을 나타냅니다.

|반환값|요일|
|--|--|
|0|일요일|
|1|월요일|
|2|화요일|
|3|수요일|
|4|목요일|
|5|금요일|
|6|토요일|
