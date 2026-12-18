---
type: dbms-v2
title: MODE
weight: 271
toc: true
hiddenNav: true
funcgroup: 집계
description: 가장 자주 나타난 측정값을 찾습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT MODE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `20`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`MODE(value)`는 입력 집합에서 가장 자주 나타나는 숫자 값을 반환합니다.

```sql
MODE(value)
```

- `value`는 숫자형이어야 합니다.
- `NULL` 값은 무시합니다.
- 최빈값이 여러 개면 더 작은 값을 반환합니다.
- 반환 타입은 `DOUBLE`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT MODE(alarm_code)
FROM V2F_EVENT_LOG;
```
