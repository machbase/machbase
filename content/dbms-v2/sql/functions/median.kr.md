---
type: dbms-v2
title: MEDIAN
weight: 268
toc: true
hiddenNav: true
funcgroup: 집계
description: 유효값을 크기순으로 놓았을 때 중앙값을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT MEDIAN(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `20`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`MEDIAN(value)`는 숫자식의 정확한 중앙값을 반환하며 `PERCENTILE_CONT(value, 0.5)`와 같은
방식으로 동작합니다.

```sql
MEDIAN(value)
```

- `value`는 숫자형이어야 합니다.
- `NULL` 값은 무시합니다.
- 반환 타입은 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT MEDIAN(temp_c)
FROM V2F_SENSOR_LOG;
```
