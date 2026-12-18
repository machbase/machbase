---
type: dbms-v2
title: REGEXP_SUBSTR
weight: 293
toc: true
hiddenNav: true
funcgroup: 정규식
description: 센서 이름에서 숫자 부분만 추출합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT REGEXP_SUBSTR('MOTOR-07','[0-9]+');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `07`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`REGEXP_SUBSTR`는 정규식과 일치하는 부분 문자열을 반환합니다.

```sql
REGEXP_SUBSTR(source, pattern[, position[, occurrence[, match_param]]])
```

- `source`는 `VARCHAR`여야 합니다.
- `pattern`은 상수 `VARCHAR` 정규식이어야 합니다.
- `position`과 `occurrence`는 `1` 이상의 상수 정수입니다.
- `match_param`은 `c` 또는 `i`를 사용할 수 있습니다. 기본값은 `c`입니다.

```sql
SELECT REGEXP_SUBSTR('TechOnTheNet', 'a|e|i|o|u', 1, 2, 'i');
```
