---
type: dbms-v2
title: QUANTILE
weight: 287
toc: true
hiddenNav: true
funcgroup: 집계
description: 0과 1 사이의 비율로 지정한 위치의 분위값을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT QUANTILE(v, 0.5)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `20`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`QUANTILE(value, ratio)`는 숫자형 입력에 대해 정확한 연속 분위값을 계산합니다.

```sql
QUANTILE(value, ratio)
```

- `value`는 숫자형이어야 합니다.
- `ratio`는 `0.0` 이상 `1.0` 이하의 상수여야 합니다.
- 반환 타입은 `DOUBLE`입니다.
- `PERCENTILE_CONT`와 같은 연속 분위수 의미를 사용합니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT QUANTILE(cpu_usage, 0.75)
FROM V2F_HOST_METRIC;
```
