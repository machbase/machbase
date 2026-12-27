---
type: dbms
title: REGEXP_REPLACE
weight: 292
toc: true
hiddenNav: true
funcgroup: 정규식
description: 장비 코드의 구분자를 통일합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT REGEXP_REPLACE('line-07','-', '_');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `line_07`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

문자를 소비하지 않는 `^`와 `$`도 일치합니다. 아래에서 시작과 끝 위치는 1과 4이고 치환 결과는 `xabc`와 `abcx`입니다. 일치가 없으면 위치는 0이고 원문이 유지됩니다.

```sql
SELECT REGEXP_INSTR('abc', '^'), REGEXP_INSTR('abc', '$'),
       REGEXP_REPLACE('abc', '^', 'x'), REGEXP_REPLACE('abc', '$', 'x');
```

`REGEXP_REPLACE`의 결과는 치환 후 남는 원문까지 합쳐 최대 32,768바이트입니다.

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
