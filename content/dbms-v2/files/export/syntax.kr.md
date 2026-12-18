---
type: dbms-v2
title: COPY 기본 문법과 저장 모드
weight: 20
toc: true
original: /kr/dbms/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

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

| 대상 | CREATE (기본값) | REPLACE |
| --- | --- | --- |
| 경로 또는 file URI | 새 파일 생성 | 문법 오류 |
| S3 | 조건부 생성 | 생성 또는 교체 |
| HTTPS PUT | `If-None-Match: *` | 조건 없는 PUT |

WITH에는 S3에서만 `WITH ('target.s3.profile=archive-writer')`처럼 옵션 하나를 지정합니다. 이름이 겹치는 컬럼은 별칭으로 구분하고 미지원
타입은 CAST로 변환합니다. 컬럼 순서는 SELECT 목록을 따릅니다. 일정한 행 순서가 필요하면 동률을 구분하는 키까지 ORDER BY에 지정합니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[로컬 파일과 file URI](/kr/dbms-v2/files/export/local/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [S3 객체 저장](/kr/dbms-v2/files/export/s3/) · [HTTPS PUT](/kr/dbms-v2/files/export/https/)

## 숫자 배열 저장과 복원 {#copy-array}

{{< dbms_since "v9.0.0" >}}

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

정수와 실수 배열을 지원합니다. DECIMAL 배열은 지원하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms-v2/files/export/types/#numeric-arrays) ·
[COPY / READ](/kr/dbms-v2/files/export/formats/#array-formats)
