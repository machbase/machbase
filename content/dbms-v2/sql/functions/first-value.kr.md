---
type: dbms-v2
title: FIRST_VALUE
weight: 242
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 윈도 프레임의 첫 번째 값을 읽습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, FIRST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `DOUBLE`

| ID | 결과 |
|---:|---:|
| 1 | 10 |
| 2 | 10 |
| 3 | 10 |
| 4 | 10 |
| 5 | 10 |

모든 프레임의 첫 행이 ID 1이므로 반환값은 10입니다.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
