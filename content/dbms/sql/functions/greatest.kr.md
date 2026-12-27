---
type: dbms
title: GREATEST
weight: 246
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 한 행에서 읽은 여러 채널 중 최댓값을 구합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT GREATEST(3, 9, 4);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `9`

함께 보기 · [LEAST](/kr/dbms/sql/functions/least/)

## 인자와 제약

같은 계열의 [LEAST](/kr/dbms/sql/functions/least/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.

인자 순서를 바꿔도 공통 숫자 타입은 같습니다. 하나라도 NULL이면 결과는 NULL입니다.

| 입력 조합 | 결과 |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + 숫자 | DECIMAL |
| 부호 있는 정수 + 부호 없는 정수 | 양쪽 범위를 담는 정수형, 없으면 DECIMAL |

`9007199254740993` 같은 LONG의 끝자리도 보존합니다. DECIMAL로 바꾸면서 값이 달라지면 오류가 납니다. [CASE의 결정 규칙](/kr/dbms/sql/syntax/select-syntax/#case-number)과 비교하세요.

SELECT에서 타입을 알 수 없는 `GREATEST(NULL, NULL)` 같은 호출은 오류가 날 수 있습니다. `GREATEST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))`처럼 타입을 정하면 결과는 NULL입니다.
