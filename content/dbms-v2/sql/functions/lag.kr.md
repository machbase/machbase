---
type: dbms-v2
title: LAG
weight: 255
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 현재 행보다 앞선 행의 값을 읽어 변화량을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, LAG(v,1) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `DOUBLE`

| ID | 결과 |
|---:|---:|
| 1 | NULL |
| 2 | 10 |
| 3 | 20 |
| 4 | 20 |
| 5 | 50 |

ID 1은 이전 행이 없습니다. ID 5는 자신의 값이 NULL이어도 이전 ID 4의 50을 읽습니다.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
