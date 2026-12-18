---
type: dbms-v2
title: CUME_DIST
weight: 224
toc: true
hiddenNav: true
funcgroup: 집계
description: 임계값까지 누적된 데이터의 비율을 살펴봅니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT CUME_DIST(v, 20)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `0.75`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`CUME_DIST(value, threshold)`는 `value`가 `threshold` 이하인 행의 누적 비율을 반환합니다.

```sql
CUME_DIST(value, threshold)
```

- 윈도우 함수가 아닌 집계 함수입니다.
- 두 인자는 모두 숫자형이어야 합니다.
- `threshold`는 상수여야 합니다.
- 반환 값은 `0.0` 이상 `1.0` 이하의 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT CUME_DIST(latency_ms, 100)
FROM V2F_API_LOG;
```
