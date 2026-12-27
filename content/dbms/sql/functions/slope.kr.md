---
type: dbms
title: SLOPE
weight: 303
toc: true
hiddenNav: true
funcgroup: 집계
description: 측정 순번에 따른 값의 변화 추세를 직선의 기울기로 구합니다.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT SLOPE(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `12`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

누적 계량값이 `9007199254740992`부터 1씩 증가할 때 인접한 두 값이 DOUBLE에서는 같아질 수 있습니다.
작은 변화까지 분석할 때는 LONG 또는 ULONG 원본을 그대로 전달하세요. 미리 DOUBLE로 바꾸면 변동 폭이나 기울기가 왜곡될 수 있습니다.

`SLOPE(y, x)`는 숫자형 `(x, y)` 점들에 대한 선형 회귀 직선의 기울기를 계산합니다.

```sql
SLOPE(y, x)
```

- 두 인자는 모두 숫자형이어야 합니다.
- `NULL` 값은 무시합니다.
- 유효한 데이터가 부족하거나 `x` 분산이 0이면 결과는 `NULL`입니다.
- 반환 타입은 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms/sql/functions/sample-data/#sensors)

```sql
SELECT SLOPE(temp_c, sample_sec)
FROM V2F_SENSOR_LOG;
```
