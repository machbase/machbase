---
type: dbms-v2
title: BLOB_TO_TEXT
weight: 219
toc: true
hiddenNav: true
funcgroup: 변환
description: 저장한 바이트를 원래 문자셋으로 디코딩해 메시지를 읽습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('motor', 'UTF-8'), 'UTF-8');
```

**이 입력의 결과 타입**  `TEXT`

**예상 결과**  `motor`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

BLOB/BINARY의 바이트를 지정한 문자셋에서 UTF-8 TEXT로 디코딩합니다.

```sql
BLOB_TO_TEXT(data, charset)
```

| 인자, 결과 | 계약 |
|---|---|
| data | BLOB 또는 BINARY. HEX 문자열 자체가 아니라 원래 바이트 |
| charset | 필수 VARCHAR/TEXT/CLOB 문자열. 아래 이름의 대소문자는 구분하지 않음 |
| 반환 타입 | TEXT. 실제 변환된 UTF-8 출력 기준 최대 64 MiB |

| charset | 의미 |
|---|---|
| UTF-8 | UTF-8 |
| CP949 | 한국어 확장 완성형 |
| ISO-8859-1 | Latin-1 |
| UTF-16LE | little endian UTF-16 |
| UTF-16BE | big endian UTF-16 |

이름의 공백을 자동 제거하거나 UTF8과 UTF-16 같은 다른 표기를 추정하지 않습니다.
UTF-16 byte order는 charset 이름으로 결정합니다.

### 디코딩과 왕복 예제

```sql
SELECT BLOB_TO_TEXT(CAST('EAB080' AS BLOB),'UTF-8');
-- 가
SELECT BLOB_TO_TEXT(CAST('B0A1' AS BLOB),'CP949');
-- 가
SELECT BLOB_TO_TEXT(CAST('E9' AS BLOB),'ISO-8859-1');
-- é
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16LE'),'UTF-16LE');
-- 가😀A
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가😀A','UTF-16BE'),'UTF-16BE');
-- 가😀A
SELECT TO_HEX(BLOB_TO_TEXT(CAST('FFFE4100' AS BLOB),'UTF-16LE'));
-- EFBBBF41: BOM을 U+FEFF로 보존한 뒤 UTF-8의 A가 이어짐
```

CP949 바이트를 문자 CAST로 HEX 확인하려고 하면 UTF-8 오류가 날 수 있습니다.
인코딩이 CP949임을 알면 두 번째 예제처럼 명시적으로 디코딩합니다.

### 오류, NULL, 빈 값, BOM

- data 또는 charset이 SQL NULL이면 NULL을 반환합니다. 실제 0바이트 입력은 실제 빈 TEXT입니다.
- 잘못된 인코딩, 불완전한 문자, 지원하지 않는 charset, 인자 타입은 오류입니다.
  대체 문자로 복구하거나 조용히 잘라 반환하지 않습니다.
- Unicode U+0000은 오류입니다. UTF-16의 정상 문자에 포함된 00바이트와 구분합니다.
- BOM을 자동 제거하지 않습니다. 입력 BOM은 U+FEFF로 보존합니다.
- 정확한 출력 크기와 실행 메모리 예산을 검사합니다. 원본보다 출력이 커질 수 있습니다.

다음은 정상 예제와 분리해 실행하는 오류 예제입니다.

```sql
SELECT BLOB_TO_TEXT(CAST('FF' AS BLOB),'UTF-8');
-- 오류: 유효하지 않은 UTF-8
SELECT BLOB_TO_TEXT(CAST('00' AS BLOB),'UTF-8');
-- 오류: U+0000
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF-16LE');
-- 오류: 불완전한 UTF-16 코드 단위
SELECT BLOB_TO_TEXT(CAST('41' AS BLOB),'UTF8');
-- 오류: 지원하지 않는 charset 이름
```

### 크기, 메타데이터, 지원 범위

변환 함수의 최대 출력은 TEXT 타입의 64 MiB입니다. CAST의 TEXT/CLOB/BLOB/JSON 출력
32,767바이트 한도와 다릅니다. 비상수 결과의 선언 길이는 TEXT 상한이며 상수 folding 결과는
실제 값 길이로 줄어들 수 있습니다. 클라이언트의 작은 표시와 수신 버퍼 제한도 별도로 확인합니다.

Standard와 Cluster에서 지원합니다. Cluster 노드는 함수를 지원하는 같은 버전으로 구성합니다.
실제 빈 값의 bind 및 수신에는 protocol 4.0.5를 지원하는 서버와 드라이버가 필요합니다.
실제 빈 값을 저장할 수 없는 테이블과 컬럼에 INSERT하면 오류이며 NULL로 바꾸지 않습니다.

- [TEXT_TO_BLOB](/kr/dbms-v2/sql/functions/text-to-blob/)
- [CAST](/kr/dbms-v2/sql/functions/cast/)
- [빈 값과 NULL의 호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/#실제-빈-값의-전송)
