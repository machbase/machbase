---
type: dbms-v2
title: JSON_SET_JSON
weight: 253
toc: true
hiddenNav: true
funcgroup: JSON
description: 문자열로 인용하지 않고 JSON 객체나 배열 자체를 경로의 값으로 삽입합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT JSON_SET_JSON('{"temp":18}', '$.temp', '[18,20]');
```

**이 입력의 결과 타입**  `JSON`

**예상 결과**  `{"temp":[18,20]}`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

세 번째 인자를 JSON 문자열로 해석하여 object 또는 array subtree를 저장합니다.

```sql
JSON_SET_JSON(json_doc, path, json_text)
```

```sql
Mach> SELECT JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}') FROM dual;
JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}')
----------------------------------------------------------------------------
{"ship":{"owner":{"name":"machbase"}}}
[1] row(s) selected.
```

주의사항:

- `path` 는 full JSONPath를 사용해야 합니다.
- 세 번째 인자가 SQL `NULL` 이면 결과는 SQL `NULL` 입니다.
- 유효하지 않은 JSON 문자열은 오류가 발생합니다.
- object 경로 중심으로 지원합니다.
- array element 갱신은 지원하지 않습니다.
