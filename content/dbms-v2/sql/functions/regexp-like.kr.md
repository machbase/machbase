---
type: dbms-v2
title: REGEXP_LIKE
weight: 291
toc: true
hiddenNav: true
funcgroup: 정규식
description: 이름이 지정한 센서 코드 형식에 맞는지 검사합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT REGEXP_LIKE('MOTOR-07', '^MOTOR-[0-9]+$');
```

**이 입력의 결과 타입**  `BOOLEAN`

**예상 결과**  `TRUE`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`REGEXP_LIKE`는 문자열이 정규식 패턴과 일치하는지 검사합니다. Boolean 값을 반환하며
주로 `WHERE` 절에서 사용합니다.

```sql
REGEXP_LIKE(source, pattern)
REGEXP_LIKE(source, pattern, match_param)
```

- `source`는 `VARCHAR`여야 합니다.
- `pattern`은 상수 `VARCHAR` 정규식이어야 합니다.
- `match_param`은 선택 항목이며 상수 `VARCHAR`여야 합니다. `c`는 대소문자를
  구분하고, `i`는 대소문자를 구분하지 않습니다. 기본값은 `c`입니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT *
FROM V2F_SENSOR_TEXT
WHERE REGEXP_LIKE(message, 'error|warn', 'i');
```
