---
type: dbms-v2
title: LAST_VALUE
weight: 258
toc: true
hiddenNav: true
funcgroup: 순번과 구간
description: 현재 윈도 프레임의 마지막 값을 읽습니다. 파티션의 마지막 행과는 다를 수 있습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms-v2/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms-v2/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT id, LAST_VALUE(v) OVER (ORDER BY id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S ORDER BY id;
```

**이 입력의 결과 타입**  `INTEGER`, `DOUBLE`

| ID | 결과 |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 20 |
| 4 | 50 |
| 5 | NULL |

기본 누적 프레임이 현재 행에서 끝나므로 각 결과는 현재 값입니다. 파티션 전체가 필요하면 끝 경계를 명시하세요.

## 프레임과 정렬 조건

[윈도 함수와 OVER](/kr/dbms-v2/sql/syntax/window-function-over-syntax/) · [행 단위 누적 계산](/kr/dbms-v2/query/rows/)
