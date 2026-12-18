---
type: dbms-v2
title: LEAD
weight: 259
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 다음 행의 값을 현재 행과 나란히 놓습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, LEAD(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `DOUBLE`

| ID | 결과 |
|---:|---:|
| 1 | 20 |
| 2 | 20 |
| 3 | 50 |
| 4 | NULL |
| 5 | NULL |

ID 4의 다음 값은 실제 NULL이고 ID 5에는 다음 행이 없습니다. 식별자도 함께 비교해야 두 경우를 구분할 수 있습니다.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
