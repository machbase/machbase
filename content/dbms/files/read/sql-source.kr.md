---
type: dbms
title: TEXT·BINARY 셀을 READ로 조회
weight: 70
toc: true
description: 테이블의 한 컬럼에 담긴 CSV 문자열과 Parquet 바이트를 임시 파일 없이 다시 읽습니다.
nextstep: files/read/analysis-load
aliases:
  - /dbms/dfq/sql-source/
  - /dbms-9.0/dfq/sql-source/
---

{{< dbms_since "v9.0.0" >}}

파일 대신 SELECT가 반환하는 TEXT/BINARY 셀을 READ의 입력으로 사용할 수 있습니다.
**셀 하나가 독립 입력 하나**입니다. 여러 셀의 문자열이나 바이트를 자동으로 이어 붙이지 않습니다.

| 저장한 내용 | 선택할 방법 |
|---|---|
| 한 셀에 헤더와 데이터 여러 줄이 들어 있는 CSV | TEXT 셀을 반환하는 내부 SELECT와 `format=csv` |
| Parquet 파일 전체를 담은 BINARY | 원본 바이트를 그대로 전달하고 `format=parquet` 지정 |
| CP949로 인코딩한 문자열 바이트 | 문자셋을 명시해 한 번만 디코딩 |
| 하나의 파일을 잘라 여러 셀에 나눠 넣은 조각 | 먼저 외부에서 원래 순서대로 복원 |

{{< dbms-path "두 단계 조회" "내부 SELECT" "셀별 READ" "바깥 SELECT" >}}

## 작은 CSV 셀로 시작

전용 실습 DB에 같은 이름의 객체가 없을 때 한 번 실행합니다.

```sql
CREATE TRANSACTION TABLE DFQ_PAYLOAD(ID INTEGER PRIMARY KEY,PAYLOAD TEXT);
INSERT INTO DFQ_PAYLOAD VALUES(1,'id,v
1,10
2,20');
SELECT id,v FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD WHERE ID=1',
 'format=csv','header=true','type.id=LONG','type.v=LONG') ORDER BY id;
```

첫 INSERT는 테이블에 **한 행**을 저장하고 그 안의 CSV는 헤더와 데이터 **두 행**을 포함합니다. 따라서 바깥 조회 결과는 (1,10)과 (2,20)입니다. 내부 SELECT가 원래 ID를 자동으로 출력하지는 않습니다.
파일 데이터가 이미 BINARY/BLOB에 있으면 그 바이트를 입력으로 사용하며 HEX/Base64 문자열을
자동으로 복원하지 않습니다. 파일로 내보내 다시 읽는 과정은 필요하지 않습니다.

## BINARY에 저장한 Parquet 읽기

다음은 [센서 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)의 작은 Parquet 파일을 셀 하나로 저장해 다시 조회하는 독립 실습입니다.
파일이 청크 크기 1 MiB보다 작을 때만 이 INSERT를 그대로 사용합니다. 큰 파일의 여러
청크를 각각 독립 Parquet 파일처럼 읽으면 안 되며 원래 파일 바이트를 셀 단위로 보존해야 합니다.

```sql
CREATE TRANSACTION TABLE DFQ_BINARY(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_BINARY SELECT 1,_CONTENT
FROM READ('/srv/dfq/sensor.parquet','mode=raw','raw.chunk_bytes=1048576');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('SELECT PAYLOAD FROM DFQ_BINARY WHERE ID=1','format=parquet');
```

직접 만든 바이너리 실습 테이블만 정리합니다.

```sql
DROP TABLE DFQ_BINARY;
```

결과는 N=5, TOTAL=150입니다. BINARY의 원래 바이트를 사용하며 화면의 HEX 문자열로
변환하거나 임시 Parquet 파일을 만들지 않습니다. NPY, NPZ, MCAP, HDF5도 지원되는 원본
바이트와 해당 format을 사용하며, LeRobot의 디렉터리 root는 이 입력 방식으로 대체하지 않습니다.

## 추론 범위와 재실행

```sql
SELECT /*+ READ_INFER(r,FULL) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
SELECT /*+ READ_INFER(r,SAMPLE,100,50000) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
```

기본 추론은 입력 최대 32행과 논리 레코드 합계 최대 20,480개입니다. NULL 셀도 입력 행 한도에
포함합니다. FULL은 내부 SELECT 전체를 스키마 추론에 사용하며 모든 payload의 무결성 검사를
보장하는 옵션은 아닙니다. 바깥 WHERE/LIMIT은 추론 범위를 줄이지 않으므로 입력 필터를
내부 SELECT에 넣습니다. execute에서는 SELECT를 다시 실행하고 준비한 스키마와 비교합니다.

## 허용 입력과 제약

- 내부 SELECT는 VARCHAR/TEXT/CLOB/JSON/BINARY/BLOB 중 컬럼 하나를 반환합니다.
- 단일 SELECT 또는 WITH SELECT만 허용합니다. DML, DDL, 다중 문장, bind, 외부 상관 참조,
  재귀 SQL source와 SELECT FOR UPDATE는 거부합니다.
- NULL 셀은 건너뜁니다. 길이 0인 셀은 해당 포맷의 빈 입력 규칙을 적용합니다.
- CSV/TSV, JSON/JSONL, Parquet, NPY/NPZ, MCAP, HDF5 reader를 사용하며 LeRobot 디렉터리는 제외합니다.
- CSV/TSV의 SQL 입력은 auto에서 순차 실행하고 parallel=true를 거부합니다.
- 파일 snapshot/revision/filename, 파일 전용 inspect, 영구 token 재조회는 제공하지 않습니다.
- 호출 사용자의 SELECT 권한과 catalog를 사용합니다. 내부 파일 READ가 있으면 파일 권한도 그대로 적용합니다.

빈 결과에서는 자동 추론이 불가능합니다. CSV/TSV는 names와 모든 type을 지정한 명시
스키마 및 header 설정을 사용합니다. 오류의 SQL source row=N은 NULL을 포함한 내부 SELECT
결과 셀의 1부터 시작하는 번호이며 원래 ID나 셀 안 레코드 번호가 아닙니다.
재현 가능한 순서를 원하면 내부 SELECT에 안정적인 ORDER BY를 지정합니다.

## 파일 두 개를 셀 두 개로 전달하기 {#two-cells}

첫 실습의 `DFQ_PAYLOAD`에 ID 1인 행만 있을 때 아래 INSERT를 한 번 실행합니다.
셀마다 완전한 CSV가 들어 있으므로 두 번째 셀도 헤더로 시작합니다.

```sql
INSERT INTO DFQ_PAYLOAD VALUES(2,'id,v
3,30
4,40');

SELECT COUNT(*), SUM(v)
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID',
          'format=csv','header=true','type.id=LONG','type.v=LONG');
```

| 입력 | 헤더를 제외한 데이터 | 합계 |
|---|---:|---:|
| 첫 번째 셀 | 2행 | 30 |
| 두 번째 셀 | 2행 | 70 |
| 두 셀을 읽은 결과 | 4행 | 100 |

내부 SELECT는 두 행을 반환하고 바깥쪽에서 집계하는 데이터는 네 행입니다.
두 번째 셀이 헤더 없는 CSV 조각이라면 첫 행을 헤더로 해석할 수 있으므로
원래 파일로 복원한 뒤 같은 옵션으로 조회하세요.

실습을 마친 뒤 직접 만든 `DFQ_PAYLOAD`만 `DROP TABLE DFQ_PAYLOAD`로 정리합니다.

## 바이너리 해석과 문자셋 변환 선택

READ의 BINARY/BLOB 입력은 원래 바이트입니다. 작은 바이너리가 CLI에서 HEX로 표시되어도
그 표시 문자열을 다시 READ에 전달하지 않습니다. 원문이 UTF-8이고 CAST 출력 한도 안이면
문자 CAST로 디코딩할 수 있지만, 다른 인코딩은 BLOB_TO_TEXT에 charset을 명시합니다.
READ가 제공하는 encoding 옵션을 쓸 수 있으면 reader에 직접 지정하는 방법도 있습니다.

다음은 앞의 Parquet 실습과 독립적인 CP949 CSV 예제입니다. 전용 실습 DB에
DFQ_CP949가 없을 때 실행하고, 직접 만든 테이블만 마지막에 정리합니다.

```sql
CREATE TRANSACTION TABLE DFQ_CP949(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_CP949 VALUES(1,TEXT_TO_BLOB('id,label
1,가','CP949'));
SELECT * FROM READ(
 'SELECT BLOB_TO_TEXT(PAYLOAD,''CP949'') FROM DFQ_CP949 WHERE ID=1',
 'format=csv','header=true');
```

직접 만든 문자셋 실습 테이블만 정리합니다.

```sql
DROP TABLE DFQ_CP949;
```

결과는 id=1, label=가인 한 행입니다. UTF-8로 변환한
TEXT를 READ에 전달하므로 다시 encoding=cp949를 적용하지 않습니다. Parquet와 NPY 등
바이너리 포맷은 문자로 디코딩하지 않고 원래 BINARY로 전달합니다.

[CAST와 인코딩 함수](/kr/dbms/sql/functions/functions-full/#blob_to_text)의
허용 타입, 출력 크기, NULL, 인코딩 오류 규칙을 함께 확인합니다.

## SQL 셀의 출처 위치

출처의 `identity.parent_key`는 입력 SQL의 1부터 시작하는 행 번호입니다.
`origins[].locator`는 입력의 `sql_source_row`와 셀 내부의 `decoder_locator`를 제공합니다.
SQL NULL 셀도 입력 순번에 포함됩니다. SQL 셀 원본 위치의 일관성은 best_effort이며
파일 revision을 고정하는 `replay`는 NULL입니다.
