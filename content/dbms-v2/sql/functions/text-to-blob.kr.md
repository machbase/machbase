---
type: dbms-v2
title: TEXT_TO_BLOB
weight: 313
toc: true
hiddenNav: true
funcgroup: 변환
description: 문자열을 지정한 문자 인코딩으로 바꿔 바이트로 저장합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_HEX(TEXT_TO_BLOB('AB', 'UTF-8'));
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `4142`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

VARCHAR/TEXT/CLOB의 UTF-8 문자를 지정한 문자셋의 BLOB으로 인코딩합니다.

```sql
TEXT_TO_BLOB(text, charset)
```

| 인자, 결과 | 계약 |
|---|---|
| text | VARCHAR/TEXT/CLOB의 UTF-8 문자. HEX 입력으로 해석하지 않음 |
| charset | 필수 문자 인자. UTF-8, CP949, ISO-8859-1, UTF-16LE, UTF-16BE |
| 반환 타입 | BLOB. 실제 인코딩된 출력 기준 최대 64 MiB |

charset 이름의 대소문자는 구분하지 않습니다. data 또는 charset이 NULL이면 NULL을 반환하고,
실제 빈 입력은 실제 빈 BLOB을 유지합니다. SQL 리터럴 `''`의 기존 NULL 해석은 유지합니다.

### 문자 인코딩과 HEX 입력 비교

```sql
SELECT TO_HEX(TEXT_TO_BLOB('가','UTF-8'));
-- EAB080
SELECT TO_HEX(TEXT_TO_BLOB('가','CP949'));
-- B0A1
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16LE'));
-- 4100
SELECT TO_HEX(TEXT_TO_BLOB('A','UTF-16BE'));
-- 0041
SELECT TO_HEX(TEXT_TO_BLOB('4142','UTF-8'));
-- 34313432: 문자 4,1,4,2
SELECT TO_HEX(CAST('4142' AS BLOB));
-- 4142: HEX 입력 41 42
```

위 TO_HEX 예제는 작은 값의 바이트를 확인하는 용도입니다. 대용량 BLOB 수신은 클라이언트의
바이너리 API와 stream을 사용하며 VARCHAR 결과로 무제한 확장된다고 가정하지 마십시오.

```sql
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('가나다','CP949'),'CP949');
-- 가나다
SELECT BLOB_TO_TEXT(TEXT_TO_BLOB('é','ISO-8859-1'),'ISO-8859-1');
-- é
```

### 변환 오류와 출력 한도

표현할 수 없는 문자, 잘못된 UTF-8, U+0000, 지원하지 않는 charset은 오류입니다.
치환 문자 삽입이나 조용한 절삭은 하지 않습니다. 다음 오류 SQL은 정상 예제와 분리합니다.

```sql
SELECT TEXT_TO_BLOB('😀','CP949');
-- 오류: 대상 문자셋에서 표현할 수 없음
SELECT TEXT_TO_BLOB('가','ISO-8859-1');
-- 오류: 대상 문자셋에서 표현할 수 없음
```

BOM을 자동으로 추가하지 않습니다. UTF-16의 정상 문자에 포함된 00바이트는 NUL 문자와
다릅니다. 출력 크기 기준 64 MiB와 실행 메모리 예산을 적용하므로, UTF-16 등으로 인코딩해
출력이 커지면 입력이 한도 이하여도 실패할 수 있습니다.
지원 Edition, 빈 값, 상수 결과 길이 규칙은 [BLOB_TO_TEXT](/kr/dbms-v2/sql/functions/blob-to-text/)와 같습니다.
