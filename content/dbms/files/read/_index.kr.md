---
type: dbms
title: 파일 직접 조회 · READ
weight: 10
toc: true
description: DB에 적재하기 전에 파일을 열어 열 이름·타입·값을 확인하고 필요한 데이터만 선택합니다.
nextstep: files/read/getting-started
aliases:
  - /dbms/dfq/
  - /dbms-9.0/dfq/
---

{{< dbms_since "v9.0.0" >}}

**파일 직접 조회**(DFQ)는 외부 파일의 내용을 SQL에서 행과 열로 다루는 기능입니다. `READ()`에 CSV
경로를 지정하면 서버가 구분자에 따라 열을 나누고 각 값을 SQL 타입으로 해석합니다. 그 결과에 테이블을 조회할 때와
같은 방식으로 조건이나 집계를 적용할 수 있습니다.

[PUT으로 개인 공간에 업로드](/kr/dbms/stage/transfer/)

## 읽는 순서

{{< dbms-cards >}}
files/read/getting-started|CSV 첫 조회|파일을 준비하고 센서 5건의 합계가 150인지 확인
files/read/inspect|처음 받은 파일 조사|NPZ 배열 이름, HDF5 경로, SQL에 나타날 컬럼 찾기
files/read/remote-read|원격 저장소 연결|HTTPS·S3·FTP에서 서버가 읽을 주소와 권한 확인
files/read/troubleshooting|누락된 행 찾기|원본 오류와 테이블 제약 위반을 분리해서 진단
{{< /dbms-cards >}}

## 결과를 어디에 쓸까요? {#choose-destination}

{{< dbms-path "파일 조회 절차" "서버 경로·URI" "구조 확인" "READ로 열 선택" "SELECT로 분석" >}}

| 원하는 결과 | 사용할 방법 | 확인할 사항 |
|---|---|---|
| 파일의 일부만 화면에서 확인 | [`SELECT … FROM READ(…)`](/kr/dbms/files/read/read-options/) | 서버의 파일 접근 권한과 결과 타입 |
| 센서 파일과 이미 저장된 실측값 비교 | [파일과 테이블의 시간 조인](/kr/dbms/files/read/analysis-load/#read-storage-join) | 장비 키와 기준 시각의 단위 |
| CSV를 그대로 테이블에 적재 | [`VALIDATE COPY`와 `COPY … FROM FILE`](/kr/dbms/ingestion/validate-load/) | 거부 행과 실제 커밋 상태 |
| 필요한 열과 행만 테이블에 적재 | [`INSERT … SELECT`](/kr/dbms/files/read/analysis-load/#store-selected) | 컬럼 순서, 변환식, 키 충돌 |
| CSV를 Parquet 파일로 저장 | [`COPY (SELECT …) TO FILE`](/kr/dbms/files/export/conversion/) | 원본과 결과 파일을 다른 경로로 지정 |
| 카메라 이미지의 바이트 수신 | [바이너리 실습](#binary-lab) | 메시지 본문, 첨부 파일, 원시 픽셀 구분 |

파일 대신 테이블의 TEXT 또는 BINARY 컬럼에 데이터가 있다면
[SQL 결과를 입력으로 조회](/kr/dbms/files/read/sql-source/)합니다.
여러 파일에 같은 옵션을 적용할 수 있는지는 [여러 파일과 압축 파일](/kr/dbms/files/read/multiple-files/)에서 확인하세요.

## 구성

| 찾아보기 | 다루는 내용 |
|---|---|
| [STAGE에서 파일 찾기](/kr/dbms/stage/#shared) | 공유받은 이름, 상대 경로와 접근 권한 |
| [시작하기](/kr/dbms/files/read/getting-started/) | 서버 실습 파일, 접속, 권한과 첫 SELECT |
| [파일 구조와 컬럼 확인하기](/kr/dbms/files/read/inspect/) | DESC, SOURCE MAP, schema, inspect |
| [READ 공통 사용법](/kr/dbms/files/read/read-options/) | 입력 구문, 공통 옵션, 반환 모드, 타입 |
| [포맷별 상세 사용법](/kr/dbms/files/read/formats/) | 입력 형식 10종의 옵션, 조합 SQL, 예상 결과 |
| [구조화된 값과 원문 추출](/kr/dbms/files/read/extract/) | 필드, 배열, 노드, 추가 컬럼, 원문 청크 |
| [여러 파일과 압축 파일](/kr/dbms/files/read/multiple-files/) | 일반 경로와 URI 목록, glob, 포맷별 결합 규칙, 압축 |
| [SQL 결과를 입력으로 조회](/kr/dbms/files/read/sql-source/) | TEXT/BINARY 셀, 스키마 추론, READ_INFER |
| [분석과 테이블 적재](/kr/dbms/files/read/analysis-load/) | 조건, JOIN, 집계, TEXT, INSERT SELECT, 파일 관측과 저장 테이블의 시간 JOIN |
| [애플리케이션에서 결과 받기](/kr/dbms/files/read/clients/) | Python 스트리밍, 메타데이터, 부분 읽기 |
| [권한과 운영](/kr/dbms/files/read/operations/) | 디렉터리 권한, 일관성, 자원, 취소 |
| [문제 해결과 지원 범위](/kr/dbms/files/read/troubleshooting/) | 오류 원인, 해결과 포맷 지원표 |
| [로컬 URI와 원격 파일 읽기](/kr/dbms/files/read/remote-read/) | file URI, HTTP(S), FTP(S), TFTP, S3 단일·다중 파일 실습 |
| [적재 전 검증과 오류 행 재처리](/kr/dbms/ingestion/validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

[실습 파일](/assets/dbms-9.0/dfq/samples.zip)을 서버에 준비한 뒤 시작합니다.
각 포맷에는 목적별 예제와 정상 및 오류 SQL 다운로드가 있습니다.

[입력 형식별 예제 SQL 묶음](/assets/dbms/dfq/sql-examples.zip)도 제공합니다. 형식별 폴더의 **마지막 두 파일은 의도적으로 실패하는 실습**입니다. 정상 결과를 확인한 뒤 한 문장씩 실행하세요.

## 바이너리 실습 {#binary-lab}

[전체 실습 파일](/assets/dbms-9.0/dfq/binary/samples.zip)을 DB 서버의 빈 `/srv/dfq/binary`에 풉니다. Python을 다른
컴퓨터에서 실행하면 같은 압축 파일을 그곳에도 풉니다. 서버 계정에 파일 읽기 권한이 필요합니다.

1. `01-mcap-binary.sql`로 [필드와 메시지 전체](/kr/dbms/files/read/extract/#binary-or-raw)를 비교합니다. `frame.mcap`의 첫 4바이트는 시험용 바이트이며 완성된 이미지가 아닙니다.
2. `02-attachments.sql`과 `03-camera.sql`로 `robot.mcap`의 [JPEG와 PNG](/kr/dbms/files/read/formats/mcap/#mcap-images)를 찾고 [Python으로 저장](/kr/dbms/files/read/clients/#save-images)합니다.
3. `04-formats.sql`에서 [포맷별 바이트](/kr/dbms/files/read/read-options/#binary-fields)를 비교합니다. `05-insert.sql`은 [실습 테이블](/kr/dbms/files/read/analysis-load/#camera-binary)을 만들고 삭제합니다. `06-errors.sql`은 [오류 확인용](/kr/dbms/files/read/troubleshooting/#binary-errors)입니다.

아래 명령은 압축을 푼 디렉터리에서 실행합니다. 서버가 다른 호스트에 있거나 기본 포트가 다르면 [연결 옵션](/kr/dbms/files/read/clients/#save-images)을 지정하세요.

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```

`verify_binary.py`는 형식별 바이트와 샘플 파일을 비교합니다. DB에서 조회할 파일의 루트는 `--root`로 지정합니다.
