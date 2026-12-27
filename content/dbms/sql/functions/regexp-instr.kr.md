---
type: dbms
title: REGEXP_INSTR
weight: 290
toc: true
hiddenNav: true
funcgroup: 정규식
description: 문자열 안에서 패턴이 시작하는 위치를 구합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT REGEXP_INSTR('MOTOR-07','[0-9]+');
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `7`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

문자를 소비하지 않는 `^`와 `$`도 일치합니다. 아래에서 시작과 끝 위치는 1과 4이고 치환 결과는 `xabc`와 `abcx`입니다. 일치가 없으면 위치는 0이고 원문이 유지됩니다.

```sql
SELECT REGEXP_INSTR('abc', '^'), REGEXP_INSTR('abc', '$'),
       REGEXP_REPLACE('abc', '^', 'x'), REGEXP_REPLACE('abc', '$', 'x');
```

`REGEXP_REPLACE`의 결과는 치환 후 남는 원문까지 합쳐 최대 32,768바이트입니다.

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
