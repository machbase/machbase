---
type: dbms
title: LOAD DATA INFILE
weight: 130
toc: true
description: "DB 서버의 CSV를 기존 텍스트 열에 적재하거나 첫 줄을 기준으로 새 테이블을 만듭니다."
aliases:
  - /dbms/reference/sql/syntax/load-data-infile-syntax/
  - /dbms-9.0/reference/sql/syntax/load-data-infile-syntax/
---

{{< dbms_since "v8.5.0" >}}

| 파일과 목적 | 적합한 방법 |
|---|---|
| 서버의 텍스트 파일을 한 행씩 입력 | 이 페이지의 `LOAD DATA INFILE` |
| 로더가 실행되는 호스트에 파일이 있음 | [machloader](/kr/dbms/reference/command-line-tools/machloader/) |
| 형식과 대상을 명시해 입력 전에 검사 | 9.0 Standard의 [VALIDATE COPY](/kr/dbms/sql/syntax/validate/) |
| 헤더로 열을 맞춰 테이블에 적재 | 9.0 Standard의 [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) |

## 문법

{{< sql_syntax name="load" >}}

```text
LOAD DATA INFILE 'file_path' INTO TABLE table_name
    [TABLESPACE tablespace_name]
    [AUTO { BULKLOAD | HEADUSE | HEADUSE_ESCAPE }]
    [{ FIELDS | COLUMNS } [TERMINATED BY 'char'] [ENCLOSED BY 'char']]
    [LINES TERMINATED BY 'char']
    [TRIM { ON | OFF }]
    [IGNORE number LINES]
    [MAX_LINE_LENGTH number]
    [ENCODED BY coding_name]
    [ON ERROR { STOP | IGNORE }]
```

## 옵션

| 옵션 | 설명 |
|------|------|
| `AUTO BULKLOAD` | 행 전체를 하나의 컬럼으로 입력 |
| `AUTO HEADUSE` | 첫 번째 행의 컬럼명으로 테이블을 자동 생성 후 입력 |
| `AUTO HEADUSE_ESCAPE` | `HEADUSE`와 동일하나 예약어, 특수문자를 `_`로 치환 |
| `TERMINATED BY 'char'` | 필드 구분자 (기본값: `,`) |
| `ENCLOSED BY 'char'` | 필드 인용 문자 (기본값: `"`) |
| `LINES TERMINATED BY 'char'` | 레코드 구분자 |
| `TRIM { ON \| OFF }` | 컬럼 앞뒤 공백 제거 여부 (기본값: ON) |
| `IGNORE number LINES` | 첫 N줄 무시 (헤더 스킵 등) |
| `MAX_LINE_LENGTH number` | 한 줄 최대 길이 (기본값: 512KB) |
| `ENCODED BY coding_name` | 파일 인코딩 (기본값: UTF8) |
| `ON ERROR STOP\|IGNORE` | 오류 발생 시 중단 또는 무시 (기본값: STOP) |

지원하는 인코딩은 `UTF8`, `MS949`, `KSC5601`, `EUCJP`, `SHIFTJIS`, `BIG5`, `GB231280`입니다.

## 예시

각 문장은 서로 다른 입력 파일을 사용하는 독립 예제입니다. 대상이 준비된 문장만 선택하세요.
헤더를 건너뛸 때는 `IGNORE 1 LINES`, 입력 오류를 건너뛸 때는 문장 끝의 `ON ERROR IGNORE`를 사용합니다.

```sql
-- 기본 CSV 파일 입력 (구분자: ,  인용: ")
LOAD DATA INFILE '/tmp/sensor_data.csv' INTO TABLE sensor_log;

-- 헤더 1줄 무시하고 ;로 구분된 파일 입력
LOAD DATA INFILE '/tmp/data.csv' INTO TABLE sample_data
    FIELDS TERMINATED BY ';' ENCLOSED BY '\''
    IGNORE 1 LINES
    ON ERROR IGNORE;

-- AUTO BULKLOAD: 각 줄을 단일 컬럼으로 입력 (테이블 자동 생성)
LOAD DATA INFILE '/tmp/raw.txt' INTO TABLE raw_table AUTO BULKLOAD;

-- AUTO HEADUSE: 첫 줄을 컬럼명으로 사용해 테이블 자동 생성 후 입력
LOAD DATA INFILE '/tmp/data_with_header.csv' INTO TABLE auto_table AUTO HEADUSE;

-- 인코딩 지정
LOAD DATA INFILE '/tmp/korean_data.csv' INTO TABLE Korean_table ENCODED BY MS949;
```

## 주의사항

- `AUTO` 옵션을 사용하지 않는 경우, 대상 테이블의 모든 컬럼은 `VARCHAR` 또는 `TEXT` 타입이어야 합니다.
- 파일 경로는 Machbase 서버 프로세스가 접근 가능한 경로여야 합니다.
- 입력 도중 오류가 발생해도 이미 입력된 행은 롤백되지 않습니다.
- 대량 파일에서는 병렬 입력과 오류 행 파일이 필요한지 검토하고 [machloader의 실패 행 처리](/kr/dbms/troubleshooting/item/#failure-csv-import)와 비교합니다.
- 이 문장의 `ON ERROR IGNORE`에 [VALIDATE 및 INSERT SELECT의 진단 뷰](/kr/dbms/sql/syntax/validate/#apply) 동작을 그대로 적용하지 않습니다.

## machloader와의 비교

| 항목 | LOAD DATA INFILE | machloader |
|------|-----------------|------------|
| 병렬 처리 | 미지원 | 지원 |
| 사용 방법 | SQL 문 | CLI 유틸리티 |
| 용도 | 소량 데이터, 스크립트 내 사용 | 대용량 일괄 입력 |

## 관련 문서

- [SAVE DATA INTO syntax](/kr/dbms/sql/syntax/save-data-into-syntax/) — SELECT 결과를 파일로 저장

## DFQ / DFE

{{< dbms_since "v9.0.0" >}}

일부 행을 선별해 적재하려면 지원하는 테이블에서 `INSERT … SELECT … FROM READ(...)`를 사용합니다. 파일로 내보낼 때는 `COPY (SELECT ...) TO FILE`을 사용합니다.

[DFQ](/kr/dbms/files/read/analysis-load/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/)

## 시차가 있는 입력

{{< dbms_since "v9.0.0" >}}

입력에 붙은 Z와 시차를 먼저 확인하세요. 시차가 없는 DATETIME은 입력 세션의 지역에 따라 해석합니다. 자동 인식에서 .1은 100밀리초입니다.

[ISO 8601](/kr/dbms/sql/functions/datetime/#iso90)
