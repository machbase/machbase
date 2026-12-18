---
type: dbms-v2
title: 파일 직접 조회 · READ
weight: 10
toc: true
original: /kr/dbms/dfq/
---

{{< dbms_since "v9.0.0" >}}

DFQ는 외부 파일을 읽습니다. 조회 결과를 저장하려면 READ와 COPY를 함께 사용합니다. [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

```text
File → READ (DFQ) → SELECT → COPY (DFE) → File
```

DFQ(Direct File Query)는 파일을 DB에 적재하지 않고 SQL로 직접 탐색하고 조회, 분석하는 기능입니다.
처음 사용할 때는 작은 CSV로 시작하고, 실제 파일을 다룰 때는 해당 포맷의 옵션표와 조합 예제를 참고하십시오.

```text
서버 파일/데이터셋과 원격 파일 URI → DESC와 탐색 → target, 타입, 옵션 선택 → READ → SQL 분석/클라이언트 수신
DB의 TEXT/BINARY → 내부 SELECT → 셀별 READ ──────────────────┘
```

## 읽는 순서

- 첫 조회: 12.1 → 12.2 → 해당 포맷
- 파일 URI와 원격 파일: 12.12 → 프로토콜별 실습 → 12.10 권한과 운영
- 로봇과 센서 데이터: 12.2 → MCAP/HDF5/LeRobot → 12.5
- 애플리케이션: 기본 조회 → 12.7 또는 12.8 → 12.9 → 12.10

## 구성

| 절 | 내용 |
|---|---|
| [시작하기](/kr/dbms-v2/files/read/getting-started/) | 서버 실습 파일, 접속, 권한과 첫 SELECT |
| [파일 구조와 컬럼 확인하기](/kr/dbms-v2/files/read/inspect/) | DESC, SOURCE MAP, schema, inspect |
| [READ 공통 사용법](/kr/dbms-v2/files/read/read-options/) | 입력 구문, 공통 옵션, 반환 모드, 타입 |
| [포맷별 상세 사용법](/kr/dbms-v2/files/read/formats/) | 10개 포맷의 전체 옵션, 조합 SQL, 예상 결과 |
| [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/) | 필드, 배열, 노드, 추가 컬럼, 원문 청크 |
| [여러 파일과 압축 파일](/kr/dbms-v2/files/read/multiple-files/) | 일반 경로와 URI 목록, glob, 포맷별 결합 규칙, 압축 |
| [SQL 결과를 입력으로 조회](/kr/dbms-v2/files/read/sql-source/) | TEXT/BINARY 셀, 스키마 추론, READ_INFER |
| [분석과 테이블 적재](/kr/dbms-v2/files/read/analysis-load/) | 조건, JOIN, 집계, TEXT, INSERT SELECT, 파일 관측과 저장 테이블의 시간 JOIN |
| [애플리케이션에서 결과 받기](/kr/dbms-v2/files/read/clients/) | Python 스트리밍, 메타데이터, 부분 읽기 |
| [권한과 운영](/kr/dbms-v2/files/read/operations/) | 디렉터리 권한, 일관성, 자원, 취소 |
| [문제 해결과 지원 범위](/kr/dbms-v2/files/read/troubleshooting/) | 오류 원인, 해결과 포맷 지원표 |
| [로컬 URI와 원격 파일 읽기](/kr/dbms-v2/files/read/remote-read/) | file URI, HTTP(S), FTP(S), TFTP, S3 단일·다중 파일 실습 |
| [적재 전 검증과 오류 행 재처리](/kr/dbms-v2/ingestion/validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

[실습 파일](/assets/dbms-9.0/dfq/samples.zip)을 서버에 준비한 뒤 시작합니다.
각 포맷에는 목적별 예제와 정상 및 오류 SQL 다운로드가 있습니다.

[전체 예제 SQL 묶음](/assets/dbms-9.0/dfq/sql-examples.zip)도 제공합니다. 오류 SQL은 각 포맷 폴더의 마지막 두 파일입니다.

## 바이너리 실습 {#binary-lab}

[전체 실습 파일](/assets/dbms-9.0/dfq/binary/samples.zip)을 DB 서버의 빈 `/srv/dfq/binary`에 풉니다. Python을 다른
컴퓨터에서 실행하면 같은 압축 파일을 그곳에도 풉니다. 서버 계정에 파일 읽기 권한이 필요합니다.

1. `01-mcap-binary.sql`로 [필드와 메시지 전체](/kr/dbms-v2/files/read/extract/#binary-or-raw)를 비교합니다. `frame.mcap`의 첫 4바이트는 시험값입니다.
2. `02-attachments.sql`과 `03-camera.sql`로 [실제 이미지](/kr/dbms-v2/files/read/formats/mcap/#mcap-images)를 찾고 [Python으로 저장](/kr/dbms-v2/files/read/clients/#save-images)합니다.
3. `04-formats.sql`에서 [포맷별 바이트](/kr/dbms-v2/files/read/read-options/#binary-fields)를 비교합니다. `05-insert.sql`은 [실습 테이블](/kr/dbms-v2/files/read/analysis-load/#camera-binary)을 만들고 삭제합니다. `06-errors.sql`은 [오류 확인용](/kr/dbms-v2/files/read/troubleshooting/#binary-errors)입니다.

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```
