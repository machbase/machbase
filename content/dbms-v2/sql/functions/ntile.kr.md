---
type: dbms-v2
title: NTILE
weight: 276
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 정렬한 행을 가능한 한 고르게 지정한 수의 그룹에 배정합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, NTILE(2) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `INTEGER`

| ID | 결과 |
|---:|---:|
| 1 | 1 |
| 2 | 1 |
| 3 | 1 |
| 4 | 2 |
| 5 | 2 |

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
