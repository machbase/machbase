---
type: dbms
title: 파일 직접 조회와 반출 · DFQ/DFE
weight: 85
toc: true
description: READ로 파일을 직접 분석하고 COPY TO FILE로 조회 결과를 저장합니다.
nextstep: files/access
---

{{< dbms_since "v9.0.0" >}} Standard

**파일 직접 조회**(DFQ, Direct File Query)는 파일에 담긴 데이터를 SQL에서 테이블처럼 읽는
기능입니다. **파일 반출**(DFE, Direct File Export)은 SQL 조회 결과를 새 파일로 저장하는
기능입니다. 두 기능을 연결하면 중간 테이블을 만들지 않고도 CSV에서 필요한 행을 골라 Parquet 보고서를 만들 수
있습니다.

오늘 받은 파일의 열과 값을 확인할 때는 `READ()`로 원본을 직접 조회하세요. 원본 파일이 교체된 뒤에도 당시 기록을
유지하거나 여러 날의 이력을 반복해서 조회하려면 테이블에 적재하는 편이 좋습니다.

{{< dbms-path "파일 데이터 처리" "서버 경로 · URI · STAGE" "DFQ · READ()" "SELECT · 집계" "DFE · COPY TO FILE" >}}

{{< dbms-cards columns="3" >}}
files/access|① 파일에 접근하기|서버 경로, 원격 URI, 공유받은 STAGE 중에서 선택
files/read|② 조회 · READ|테이블을 만들기 전에 원본 파일을 SQL로 분석
files/export|③ 반출 · COPY TO FILE|필요한 열과 집계 결과를 새 파일로 저장
{{< /dbms-cards >}}

[CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/) · [내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/)

[STAGE 없이 CSV 첫 조회](/kr/dbms/files/read/getting-started/) · [08장에서 준비한 파일로 보고서 만들기](/kr/dbms/files/stage-analysis/)

## 내 공간에서 CSV를 Parquet로 변환 {#personal}

서버 디렉터리를 따로 준비하지 않아도 됩니다. 두 파일명이 비어 있는지 확인한 뒤 실행하세요.

```sql
COPY (SELECT CAST(42 AS LONG) AS ID) TO FILE '@~/sample.csv' FORMAT CSV;
SELECT * FROM READ('@~/sample.csv', 'header=true');
COPY (SELECT * FROM READ('@~/sample.csv', 'header=true'))
TO FILE '@~/sample.parquet' FORMAT PARQUET;
SELECT * FROM READ('@~/sample.parquet');
```

두 조회 모두 ID 42 한 행입니다. 같은 내용을 그대로 복사할 때는 [COPY FILE](/kr/dbms/stage/file-actions/)을 사용합니다.

## 5행을 읽고 합계 한 행만 저장하기 {#total}

[첫 CSV 조회](/kr/dbms/files/read/getting-started/)의 `sensor.csv`와 [반출 실습](/kr/dbms/files/export/getting-started/#prepare-export)의 출력 폴더를 사용합니다. STAGE 없이 서버 경로로 실행하는 예입니다.

```sql
SELECT id, v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;

COPY (
    SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv')
) TO FILE '/srv/export/total.parquet' FORMAT PARQUET;

SELECT N, TOTAL FROM READ('/srv/export/total.parquet');
```

| N | TOTAL |
|---:|---:|
| 5 | 150 |

첫 SELECT는 원본 5행을 보여 줍니다. COPY 안쪽의 SELECT가 합계 한 행을 만들고 마지막 SELECT가 저장된 값을 확인합니다. 재실행할 때는 두 곳의 `total.parquet`를 새 이름으로 바꾸세요.

## 작업에 맞는 SQL {#file-tasks}

| 용도 | SQL | 실습 |
|---|---|---|
| 원본 그대로 복사 | [ALTER STAGE … COPY FILE](/kr/dbms/sql/syntax/stage-syntax/#file-actions) | [파일 백업](/kr/dbms/stage/backup/) |
| 공유받은 위치에서 파일 찾기 | [SELECT](/kr/dbms/sql/syntax/stage-syntax/#directory-select) | [목록과 다음 페이지](/kr/dbms/stage/listing/) |
| 폴더 탐색과 파일명 검색 | [SELECT · READ](/kr/dbms/sql/syntax/stage-syntax/#directory-select) | [파일 목록 처리](/kr/dbms/stage/listing/#explorer) |
| 파일의 타입과 컬럼 확인 | [READ](/kr/dbms/sql/syntax/read-syntax/) | [CSV 첫 조회](/kr/dbms/getting-started/first-file/) |
| 테이블에 직접 저장 | [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from) | [열 이름으로 매핑](/kr/dbms/ingestion/copy/) |
| 특정 행만 저장 | [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select) | [조건과 별칭 사용](/kr/dbms/ingestion/transform/) |
| 결과를 다른 프로그램에 전달 | [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-to) | [분석용 파일 생성](/kr/dbms/files/export/getting-started/) |

[예제 묶음](/assets/examples/all.zip)의 `sample.csv`에는 열 이름이 있고 `mqtt.csv`에는 없습니다. 시각 단위도 다릅니다.
파일을 읽기 전에 분야별 표본에서 열과 단위를 확인하세요.

{{< sector-links "sample" >}}

## 파일의 위치와 형식

{{< dbms-cards >}}
files/read/formats|읽기 형식 선택|CSV·JSON·Parquet부터 로봇의 MCAP·LeRobot까지
files/export/formats|저장 형식 선택|다시 읽을 수 있는 타입과 원소별 저장 방법
files/read/remote-read|원격 파일 조회|HTTP, S3, FTP와 여러 입력 파일
files/export/conversion|형식 변환|필요한 열을 골라 파일에서 파일로 전달
{{< /dbms-cards >}}

READ의 위치 인자, SQL 옵션 문자열, 사용자 권한은 각각 별개입니다.
[같은 프로토콜의 파일 목록](/kr/dbms/files/read/multiple-files/)과 [원격 읽기 권한](/kr/dbms/files/read/operations/)부터 확인합니다.
