---
type: dbms
title: 파일 반출 · COPY TO FILE
weight: 20
toc: true
description: 조회한 데이터를 파일로 만들고 다른 프로그램에서 다시 열어 행 수와 값이 일치하는지 확인합니다.
nextstep: files/export/getting-started
aliases:
  - /dbms/dfe/
  - /dbms-9.0/dfe/
---

{{< dbms_since "v9.0.0" >}}

**파일 반출**(DFE, Direct File Export)은 `COPY … TO FILE`로 한 번의 조회 결과를
파일이나 객체 하나에 저장하는 작업입니다. 같은 원본에서도 `SELECT`로 고른 열과 행만 내보내거나, 수천 건의 측정을
센서별 평균 몇 행으로 요약해 전달할 수 있습니다.

반출 시점의 결과는 파일에 남습니다. 원본 테이블에 새 행이 들어온 뒤 최신 보고서가 필요하면 해당 기간을 다시 조회해 새
파일을 만드세요.

{{< dbms-path "반출 절차" "대상 행 선택" "열 이름·타입 확인" "COPY TO FILE" "저장 건수 대조" >}}

결과를 공유 폴더에 저장하려면 [STAGE로 반출하고 다시 읽기](/kr/dbms/stage/quick-start/#export)를 참고하세요. 쓰기는 `WRITE`, 결과 확인은 `READ` 권한이 필요합니다.

## 어떤 작업인가요?

{{< dbms-cards >}}
files/export/getting-started|CSV 한 행 저장|경로와 권한을 확인하고 출력 파일을 다시 읽기
files/export/table-export|기기별 보고서 작성|기기 A와 B의 측정값과 평균을 파일로 묶기
files/export/conversion|파일 형식 변환|입력 파일을 테이블에 넣지 않고 CSV에서 Parquet과 JSON으로
files/export/formats|출력 형식 선택|문자열, NULL, 날짜, 숫자 배열을 읽을 분석 도구와 맞추기
{{< /dbms-cards >}}

## 한 문장의 데이터 방향

아래 예제에서 `COPY`의 **괄호 안**은 파일에 담을 데이터입니다.
`TO FILE` 뒤는 DB 서버가 쓸 경로이고, `FORMAT` 뒤는 실제 저장 형식입니다.
경로가 비어 있지 않으면 새 파일명을 선택하세요. [첫 예제](/kr/dbms/files/export/getting-started/)와 같은 경로를 사용하므로 한 번만 실행합니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

| 원본 | 결과 | SQL |
|---|---|---|
| 테이블·뷰 | 파일 한 개 | `COPY (SELECT …) TO FILE …` |
| 파일 | 결과 행 | [`SELECT … FROM READ(…)`](/kr/dbms/files/read/) |
| 파일 | 다른 파일 | [`COPY (SELECT … FROM READ(…)) TO FILE …`](/kr/dbms/files/export/conversion/) |
| 파일 | 테이블 | [`COPY … FROM FILE …`](/kr/dbms/sql/syntax/copy-syntax/#copy-from) |

Linux, macOS, Windows의 Standard Edition에서 사용합니다. Parquet에는 Arrow, HDF5에는 HDF5 라이브러리,
원격 저장에는 libcurl이 포함된 빌드가 필요합니다.
기본 로컬 출력은 새 파일을 만들며, 이미 존재하는 파일은 덮어쓰지 않습니다.

## 구성

- [시작하기](/kr/dbms/files/export/getting-started/)
- [COPY 기본 문법과 저장 모드](/kr/dbms/files/export/syntax/)
- [로컬 파일과 file URI](/kr/dbms/files/export/local/)
- [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/)
- [데이터 타입과 NULL 처리](/kr/dbms/files/export/types/)
- [S3 객체 저장](/kr/dbms/files/export/s3/)
- [HTTPS PUT](/kr/dbms/files/export/https/)
- [DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/)
- [테이블 데이터 추출과 분석 결과 저장](/kr/dbms/files/export/table-export/)
- [애플리케이션에서 COPY 실행하기](/kr/dbms/files/export/clients/)
- [권한과 운영](/kr/dbms/files/export/operations/)
- [문제 해결과 지원 범위](/kr/dbms/files/export/troubleshooting/)

[실습 CSV 파일](/assets/dbms-9.0/dfe/samples.zip) · [SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/kr/dbms/files/read/) · [COPY SQL](/kr/dbms/sql/syntax/copy-syntax/)

## 숫자 배열 저장과 복원 {#array-lab}

[SQL과 Python 예제](/assets/dbms-9.0/dfe/sql-examples.zip)를 풀고 DB 서버의 비어 있는 `/srv/export`에 쓰기 권한을
준비합니다. 실습 전용 DB에서 `DOC_SENSOR`와 `DOC_DEC` 이름이 비어 있는지 확인하세요.
아래는 **모든 형식을 한 번에 검증**하는 경로입니다.
단일 형식의 본문 예제와 파일명이 겹치므로 한 가지 방식만 고릅니다.

| 확인하려는 내용 | 실행 범위 |
|---|---|
| 하나의 형식으로 저장하기 | [테이블 생성·입력](/kr/dbms/files/export/types/#sensor-example)까지만 실행 → [형식별 `COPY`와 `READ`](/kr/dbms/files/export/formats/#array-formats) → 직접 만든 테이블 정리 |
| 여덟 형식과 파일 간 변환 대조하기 | 아래 10~12번 SQL 실행. 10번이 표본 테이블을 생성하고 삭제하므로 11번부터는 **파일만** 사용 |

네 개의 배열은 `[1,NULL,3]`, `[]`, 전체가 NULL인 배열, `[1,2]`입니다. 길이는 각각 3, 0, NULL, 2입니다.

1. [10-array-export.sql](/assets/dbms-9.0/dfe/sql/10-array-export.sql)로 [센서 배열](/kr/dbms/files/export/types/#sensor-example)을 8개 포맷으로 저장합니다. 스크립트 마지막에 실습 테이블을 삭제합니다.
2. [11-array-read.sql](/assets/dbms-9.0/dfe/sql/11-array-read.sql)로 각 파일을 읽고 배열 길이가 ID 순서로 3, 0, NULL, 2인지 확인합니다.
3. [12-array-conversion.sql](/assets/dbms-9.0/dfe/sql/12-array-conversion.sql)로 [파일 3개를 변환](/kr/dbms/files/export/conversion/#convert-array)합니다. 아래 명령은 압축을 푼 디렉터리에서 실행합니다. 11개 파일 각각에 `OK`가 표시됩니다.

```bash
python3 -m pip install -r requirements.txt
python3 python/verify_arrays.py /srv/export
```

의도적으로 실패하는 [13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql)은 [오류 확인 순서](/kr/dbms/files/export/troubleshooting/#array-errors)에 따라 한 문장씩 실행합니다. 재실행할 때는 새 출력 경로를 사용하세요.
