---
type: dbms
title: COPY TO FILE 문법과 저장 모드
weight: 20
toc: true
description: 대상 경로·파일 형식·저장 모드의 순서를 확인하고 로컬 파일과 원격 객체의 덮어쓰기 정책을 비교합니다.
nextstep: files/export/formats
aliases:
  - /dbms/dfe/syntax/
  - /dbms-9.0/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

`COPY (SELECT …) TO FILE`은 SELECT의 결과를 서버가 접근하는 경로 하나에 씁니다.
테이블로 넣을 때는 [`COPY … FROM FILE`](/kr/dbms/sql/syntax/copy-syntax/#copy-from)을 선택하세요.

{{< dbms-path "COPY TO FILE 작성 순서" "COPY (SELECT …)" "TO FILE '경로'" "FORMAT" "선택적 MODE" "S3의 WITH" >}}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECT를 괄호로 감싸고 서버 경로나 URI 하나를 작은따옴표로 지정합니다. 확장자와 관계없이 FORMAT이 출력 형식을 결정합니다. FORMAT, MODE, WITH
순서를 지킵니다. ε는 생략을 뜻합니다.

## 기존 파일을 보존할지 결정하기 {#create-or-replace}

같은 로컬 파일명으로 반복 실행할 때는 출력 파일명에 배치나 실행 순번을 붙여 새 경로를 사용하세요.
객체 저장소에서 기존 버전을 교체해야 할 때만 `MODE REPLACE`를 검토합니다.

| 대상 | CREATE (기본값) | REPLACE |
| --- | --- | --- |
| 경로 또는 file URI | 새 파일 생성 | 문법 오류 |
| S3 URI | 조건부 생성 | 생성 또는 교체 |
| HTTPS PUT | `If-None-Match: *` | 조건 없는 PUT |
| [STAGE](/kr/dbms/files/stage/quick-start/#export) | 새 파일만 생성 | 사용 불가 |

`TO FILE '@SYS.REPORTS/avg.parquet'`에는 쓰기 가능한 STAGE의 `WRITE` 권한이 필요합니다. S3 STAGE에서는 등록된 프로필을 사용하므로 `WITH`로 교체할 수 없습니다. 다음 프로필 옵션은 S3 URI를 직접 쓸 때 적용합니다.

WITH에는 S3에서만 `WITH ('target.s3.profile=archive-writer')`처럼 옵션 하나를 지정합니다. 이름이 겹치는 컬럼은 별칭으로 구분하고 미지원
타입은 CAST로 변환합니다. 컬럼 순서는 SELECT 목록을 따릅니다. 일정한 행 순서가 필요하면 동률을 구분하는 키까지 ORDER BY에 지정합니다.

## 출력을 한 건으로 확인하기 {#single-row}

다음 예제는 `id` 열 하나를 가진 `single.csv`를 생성합니다. 헤더와 데이터 한 행이 저장됩니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[로컬 파일과 file URI](/kr/dbms/files/export/local/) · [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) · [S3 객체 저장](/kr/dbms/files/export/s3/) · [HTTPS PUT](/kr/dbms/files/export/https/)

## 숫자 배열 저장과 복원 {#copy-array}

{{< dbms_since "v9.0.0" >}}

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

정수와 실수 배열을 지원합니다. DECIMAL 배열은 지원하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/kr/dbms/files/export/formats/#array-formats)
