---
type: dbms-v2
title: APPROX_PERCENTILE
weight: 207
toc: true
hiddenNav: true
funcgroup: 집계
description: 대량의 측정값에서 지정한 분위값을 근사합니다. 정확한 경계가 필요하면 PERCENTILE_CONT 또는 PERCENTILE_DISC와
  비교합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT APPROX_PERCENTILE(v, 0.95)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `45.5`

표본이 작아도 정확한 분위값과 다를 수 있습니다. 근삿값은 입력 분포에 따라 비교하세요.

함께 보기 · [APPROX_MEDIAN](/kr/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/kr/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/kr/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/kr/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/kr/dbms-v2/sql/functions/approx-p95/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

```
APPROX_PERCENTILE
APPROX_MEDIAN
APPROX_P05
APPROX_P10
APPROX_P90
APPROX_P95
```

이 함수들은 원시 값을 모두 정렬하지 않고 제한된 크기의 summary를 유지해 분위값을 근사합니다. 입력 데이터가 매우 크고, 작은 오차를 허용할 수 있을 때 유용합니다.

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P05(value)
APPROX_P10(value)
APPROX_P90(value)
APPROX_P95(value)
```

- `value`는 숫자형이어야 합니다.
- `ratio`는 `0.0` 이상 `1.0` 이하의 상수여야 합니다.
- 반환 타입은 `DOUBLE`입니다.
- `NULL` 값은 무시합니다.

`APPROX_MEDIAN(value)`는 근사 중앙값이며, `APPROX_P05`, `APPROX_P10`, `APPROX_P90`, `APPROX_P95`는 자주 쓰는 분위값을 위한 축약형입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms) AS amedian,
       APPROX_P05(latency_ms) AS ap05
FROM V2F_API_LOG;
```
