---
type: dbms-v2
title: REGEXP_INSTR
weight: 290
toc: true
hiddenNav: true
funcgroup: 정규식
description: 문자열 안에서 패턴이 시작하는 위치를 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT REGEXP_INSTR('MOTOR-07','[0-9]+');
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `7`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`REGEXP_INSTR`는 정규식과 일치하는 위치를 1부터 시작하는 값으로 반환합니다. 일치하는
값이 없으면 `0`을 반환합니다.

```sql
REGEXP_INSTR(source, pattern[, position[, occurrence[, return_pos[, match_param]]]])
```

- `source`는 `VARCHAR`여야 합니다.
- `pattern`은 상수 `VARCHAR` 정규식이어야 합니다.
- `position`과 `occurrence`는 `1` 이상의 상수 정수입니다.
- `return_pos`는 상수 정수입니다. `0`은 시작 위치를 반환하고, `1`은 일치한 문자열
  다음 위치를 반환합니다.
- `match_param`은 `c` 또는 `i`를 사용할 수 있습니다. 기본값은 `c`입니다.

```sql
SELECT REGEXP_INSTR('TechOnTheNet', 'The', 1, 1, 1, 'i');
```
