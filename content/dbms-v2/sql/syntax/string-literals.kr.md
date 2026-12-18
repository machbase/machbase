---
type: dbms-v2
title: 문자열 리터럴과 이스케이프
weight: 450
toc: true
description: "파일 경로와 정규식에 백슬래시를 보존하고, 줄바꿈과 작은따옴표를 의도대로 입력합니다."
original: /kr/dbms/reference/sql/syntax/string-literals/
---

{{< dbms_since "v9.0.0" >}}

파일 경로 `C:\temp\new`를 입력했는데 탭이나 줄바꿈이 들어간다면
`STANDARD_CONFORMING_STRINGS`를 확인하세요. 새 연결의 기본값은 `OFF`입니다.
현재 연결에서 `ON`으로 바꾸면 일반 문자열의 백슬래시가 그대로 남습니다.
줄바꿈이 필요한 문자열만 `E`를 앞에 붙여 구분할 수 있습니다.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

첫 조회에서 `ordinary_len`은 a, 백슬래시, n, b까지 4자입니다. `escape_len`은
a, 줄바꿈, b까지 3자입니다. `E`를 작은따옴표 바로 앞에 붙이면 설정에 관계없이 이스케이프를 해석합니다.
둘째 조회에서는 경로에 적은 두 백슬래시가 남고 `quoted_text`는 `it's`로 표시됩니다.

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | 줄바꿈 | 문자 4개 |
| `'trail\'` | 구문 오류 | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | 줄바꿈 | 줄바꿈 |

`READ`의 파일명 안에서도 작은따옴표는 두 번 씁니다. 빈 문자열 `''`과 `E''`은 모두 NULL입니다. 바인드 값은 SQL 리터럴로 해석하지 않으므로 원래 값을 전달하세요.

## 설정이 적용되는 시점

`ON`과 `OFF`는 대소문자를 구분하지 않으며 각각 1과 0으로도 지정합니다.
변경 후 준비하는 SQL에 적용됩니다. 이미 준비한 문장과 생성한 VIEW의 상수는 유지됩니다.
기존 준비문에서 문자열 해석을 바꾸려면 설정을 바꾼 다음 SQL을 다시 준비하세요.
연결 풀에 반납할 때는 [세션 설정](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#settings90)을 원래 값으로 복원합니다.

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
