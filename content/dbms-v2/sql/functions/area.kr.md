---
type: dbms-v2
title: AREA
weight: 208
toc: true
hiddenNav: true
funcgroup: 집계
description: 관측값과 축을 함께 사용해 구간의 면적을 구합니다. 단순히 값을 더한 SUM과 단위가 다릅니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT AREA(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `70`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`AREA(y, x)`는 숫자형 `(x, y)` 점들로 이루어진 곡선 아래 면적을 정확하게 계산하는 집계 함수입니다.

```sql
AREA(y, x)
```

- 두 인자는 모두 숫자형이어야 합니다.
- 둘 중 하나라도 `NULL`인 행은 무시합니다.
- 유효한 점이 2개 미만이면 결과는 `NULL`입니다.
- 반환 타입은 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT AREA(power_kw, sample_sec)
FROM V2F_POWER_LOG;
```
