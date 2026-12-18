---
type: dbms-v2
title: TOP_K
weight: 314
toc: true
hiddenNav: true
funcgroup: 집계
description: 데이터 중 가장 자주 발생한 값과 빈도를 확인합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT TOP_K(v, 2)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `20:2,10:1`

20은 두 번 발생합니다. 빈도가 같은 후보는 값이 작은 10이 먼저 선택됩니다.

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`TOP_K(value, k)`는 가장 자주 등장한 `k`개의 숫자 값을 `value:count` 형식의 문자열로 반환합니다.

```sql
TOP_K(value, k)
```

- `value`는 숫자형이어야 합니다.
- `k`는 양의 정수 상수여야 합니다.
- `NULL` 값은 무시합니다.
- 반환 타입은 `VARCHAR`입니다.
- 정렬 기준은 빈도 내림차순이며, 빈도가 같으면 값 오름차순입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT TOP_K(alarm_code, 3)
FROM V2F_EVENT_LOG;
```

여섯 행의 경보 코드는 1, 2, 2, 3, 2, 1입니다. 빈도가 높은 코드부터 표시됩니다.

```text
2:3,1:2,3:1
```

예를 들어 `2:3`은 코드 2가 세 번 발생했다는 뜻입니다. 코드 101이 532회,
205가 317회, 301이 90회 발생한 다른 입력에서는 `101:532,205:317,301:90`으로 표시됩니다.
