---
type: dbms-v2
title: REGEXP_REPLACE
weight: 292
toc: true
hiddenNav: true
funcgroup: 정규식
description: 장비 코드의 구분자를 통일합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT REGEXP_REPLACE('line-07','-', '_');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `line_07`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`REGEXP_REPLACE`는 정규식과 일치하는 문자열을 치환합니다.

```sql
REGEXP_REPLACE(source, pattern[, replacement[, position[, occurrence[, match_param]]]])
```

- `source`는 `VARCHAR`여야 합니다.
- `pattern`과 `replacement`는 상수 `VARCHAR` 값이어야 합니다.
- `replacement`를 생략하면 일치하는 문자열을 제거합니다.
- `position`은 `1` 이상의 상수 정수입니다.
- `occurrence`는 상수 정수입니다. `0`은 모든 일치 항목을 치환하고, `0`보다 큰 값은
  해당 번째 일치 항목만 치환합니다.
- `match_param`은 `c` 또는 `i`를 사용할 수 있습니다. 기본값은 `c`입니다.

```sql
SELECT REGEXP_REPLACE('TechOnTheNet', 'a|e|i|o|u', 'Z', 1, 2, 'i');
```
