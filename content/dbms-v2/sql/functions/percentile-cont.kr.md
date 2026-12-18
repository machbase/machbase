---
type: dbms-v2
title: PERCENTILE_CONT
weight: 282
toc: true
hiddenNav: true
funcgroup: 집계
description: 두 값 사이를 보간할 수 있는 연속 분위값을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT PERCENTILE_CONT(v, 0.75)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `27.5`

함께 보기 · [PERCENTILE_DISC](/kr/dbms-v2/sql/functions/percentile-disc/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

이 함수들은 숫자형 입력에 대해 정확한 분위값을 계산하는 집계 함수입니다.

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

- `value`는 숫자형이어야 합니다.
- `ratio`는 `0.0` 이상 `1.0` 이하의 상수여야 합니다.
- `PERCENTILE_CONT`는 필요하면 인접한 정렬 값 사이를 보간합니다.
- `PERCENTILE_DISC`는 목표 순위에 해당하는 실제 관측값 중 하나를 선택합니다.
- 두 함수 모두 반환 타입은 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS pcont95,
       PERCENTILE_DISC(latency_ms, 0.95) AS pdisc95
FROM V2F_API_LOG;
```
