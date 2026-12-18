---
type: dbms-v2
title: RANK
weight: 289
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 같은 값에 공동 순위를 부여하고 다음 순위에 동률인 행 수를 반영합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, RANK() OVER (ORDER BY v NULLS LAST)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `LONG`

| ID | 결과 |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 2 |
| 4 | 4 |
| 5 | 5 |

ID 2와 3이 공동 2위이므로 다음 행은 4위입니다.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
