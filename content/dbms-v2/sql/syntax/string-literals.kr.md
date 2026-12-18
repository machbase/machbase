---
type: dbms-v2
title: 문자열 리터럴과 이스케이프
weight: 450
toc: true
original: /kr/dbms/reference/sql/syntax/string-literals/
---

{{< dbms_since "v9.0.0" >}}

경로나 정규식의 백슬래시를 그대로 전달하려면 현재 연결에서 다음 설정을 사용합니다. 새 연결의 기본값은 `OFF`입니다.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

첫 조회 결과는 4와 3입니다. `E`를 작은따옴표 바로 앞에 붙이면 설정에 관계없이 이스케이프를 해석합니다.

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | 줄바꿈 | 문자 4개 |
| `'trail\'` | 구문 오류 | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | 줄바꿈 | 줄바꿈 |

`READ`의 파일명 안에서도 작은따옴표는 두 번 씁니다. 빈 문자열 `''`과 `E''`은 모두 NULL입니다. 바인드 값은 SQL 리터럴로 해석하지 않으므로 원래 값을 전달하세요.

## 설정이 적용되는 시점

ON과 OFF는 대소문자를 구분하지 않으며 각각 1과 0으로도 지정합니다. 변경 후 준비하는 SQL에 적용됩니다. 이미 준비한 문장과 생성한 VIEW의 상수는 유지됩니다.

| E'…' | 의미 |
|---|---|
| `\b`, `\f`, `\n`, `\r`, `\t` | 백스페이스, 폼 피드, 줄바꿈, 캐리지 리턴, 탭 |
| `\\`, `\'`, `\"`, `\/` | 각 문자 한 개 |
| `\q`, `\x41` | 백슬래시 포함 원문 유지 |

끝 백슬래시가 있으면 스크립트 도구가 종료 따옴표를 다르게 해석할 수 있습니다. 아래 각 줄을 SDK에서 별도 요청으로 보냅니다. 결과는 `trail\`, 1, `\q`입니다.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT 'trail\' AS path_end, LENGTH(E'\\') AS slash_len, E'\q' AS literal_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```
