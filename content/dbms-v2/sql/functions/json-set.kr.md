---
type: dbms-v2
title: JSON_SET
weight: 252
toc: true
hiddenNav: true
funcgroup: JSON
description: JSON 객체의 경로에 스칼라 값을 지정합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT JSON_SET('{"temp":18}', '$.temp', 20);
```

**이 입력의 결과 타입**  `JSON`

**예상 결과**  `{"temp":20}`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

JSON 문서의 특정 경로에 SQL scalar 값을 JSON scalar로 저장합니다.

```sql
JSON_SET(json_doc, path, scalar)
```

```sql
Mach> SELECT JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE') FROM dual;
JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE')
--------------------------------------------------------------------------------
{"ship":{"status":"DONE"}}
[1] row(s) selected.
```

주의사항:

- `path` 는 full JSONPath를 사용해야 합니다.
- `JSON_SET(..., path, NULL)` 은 JSON `null` 을 저장합니다.
- JSON 문서 인자가 `NULL` 이면 결과는 SQL `NULL` 입니다.
- `path` 가 `NULL` 이거나 빈 문자열이면 오류가 발생합니다.
- object 경로 중심으로 지원합니다.
- array element 갱신 예: `$.items[0]` 는 지원하지 않습니다.
