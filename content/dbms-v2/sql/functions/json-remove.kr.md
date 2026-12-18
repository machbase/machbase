---
type: dbms-v2
title: JSON_REMOVE
weight: 251
toc: true
hiddenNav: true
funcgroup: JSON
description: 지정한 경로의 항목을 제거한 JSON 결과를 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT JSON_REMOVE('{"temp":18,"id":7}', '$.temp');
```

**이 입력의 결과 타입**  `JSON`

**예상 결과**  `{"id":7}`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

JSON 문서에서 특정 멤버 또는 하위 경로를 제거합니다.

```sql
JSON_REMOVE(json_doc, path)
```

```sql
Mach> SELECT JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team') FROM dual;
JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team')
--------------------------------------------------------------------------
{"owner":{"name":"machbase"}}
[1] row(s) selected.
```

주의사항:

- `path` 는 full JSONPath를 사용해야 합니다.
- 존재하지 않는 경로는 no-op 으로 처리됩니다.
- `JSON_REMOVE(..., '$')` 는 허용되지 않습니다.
- JSON 문서 인자가 `NULL` 이면 결과는 SQL `NULL` 입니다.
