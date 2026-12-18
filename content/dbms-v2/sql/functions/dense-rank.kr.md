---
type: dbms-v2
title: DENSE_RANK
weight: 232
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 같은 값은 같은 순위로 두고 이후 순위에 빈 번호를 남기지 않습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, DENSE_RANK() OVER (ORDER BY v NULLS LAST)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `LONG`

| ID | 결과 |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 2 |
| 4 | 3 |
| 5 | 4 |

공동 2위 다음 번호는 3입니다. [RANK](/kr/dbms-v2/sql/functions/rank/)의 결과와 비교하세요.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
