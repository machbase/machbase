---
type: dbms
title: 첫 번째 CSV 조회
weight: 10
toc: true
description: DB 서버에 놓인 CSV에서 5행을 읽고 측정값의 합계 150을 확인합니다.
nextstep: files/read/inspect
aliases:
  - /dbms/dfq/getting-started/
  - /dbms-9.0/dfq/getting-started/
---

{{< dbms_since "v9.0.0" >}}

`@SYS.PLC_DATA`처럼 공유받은 이름이 있으면 [STAGE에서 첫 조회](/kr/dbms/files/stage/quick-start/#read)를 따라 하세요. 이 페이지에서는 서버의 디렉터리 경로를 직접 지정합니다.

예제에서 명령을 실행하는 위치가 두 곳입니다. 같은 컴퓨터에서 실습하더라도
**DB 서버의 파일 경로**와 **접속 도구를 실행하는 위치**를 구분하세요.

{{< dbms-path "CSV를 읽는 경로" "분석가의 machsql" "DB 서버의 READ" "서버의 sensor.csv" "5행 반환" >}}

| 준비할 것 | 실행 위치 |
|---|---|
| ZIP을 풀고 `sensor.csv`의 존재와 읽기 권한 확인 | DB 서버 |
| `machsql`로 접속하고 SQL 실행 | 서버 또는 분석가의 PC |
| 결과를 받은 후 그래프 표시·이미지 디코딩 | 분석 애플리케이션 |

이 실습은 Machbase 9.0 Standard Edition에서 테이블이나 뷰를 만들지 않습니다.
[설치와 접속](/kr/dbms/getting-started/)이 끝난 환경에서 시작합니다.

## 1. 실습 파일 준비

[샘플 묶음](/assets/dbms-9.0/dfq/samples.zip)을 DB 서버에 내려받습니다.
서버 **실행 계정**이 읽을 수 있는 빈 디렉터리에 풉니다. 아래 Linux 예제에서는 `/srv/dfq`를 사용합니다.

```bash
mkdir -p /srv/dfq
unzip samples.zip -d /srv/dfq
```

권한이 없으면 관리자가 준비한 다른 경로를 사용하고 SQL의 `/srv/dfq`를 모두 바꿉니다.
다음 단계에서 `/srv/dfq/sensor.csv`를 읽습니다. ZIP에는 작은 센서 파일과 별도의 LeRobot 학습용
데이터셋이 들어 있습니다. `bad.*` 파일은 오류 예제용입니다.

| 센서 입력 | 값 |
|---|---|
| id | 1~5 |
| v | id×10 |
| label | sensor-1~sensor-5 |
| day | 2026-11-01 |
| pose.x / items | JSON과 Parquet의 중첩 구조 |

[센서 파일 생성 코드](/assets/dbms-9.0/dfq/generate_samples.py)도 제공합니다.
생성 코드를 실행하려면 NumPy, PyArrow, h5py, mcap이 필요합니다. **제공된 파일을 READ로
조회하는 서버에는 이 Python 패키지가 필요하지 않습니다.** LeRobot 데이터셋은 ZIP에
별도로 포함되어 있으며 이 생성 코드의 출력이 아닙니다.

## 2. 접속과 권한

아래는 Bash에서 로컬 실습 DB에 접속하는 예입니다. 다른 PC에서 접속한다면 `127.0.0.1`을
DB 서버 주소로 바꾸고 포트와 실습용 계정을 확인하세요. `SYS`는 관리자 계정이므로 일반 계정으로
실습할 때는 [디렉터리 읽기 권한](/kr/dbms/files/read/operations/)을 먼저 받습니다.

```bash
export DFQ_HOST=127.0.0.1 DFQ_PORT=5656 DFQ_USER=SYS
read -rsp 'DB 비밀번호: ' DFQ_PASSWORD
export DFQ_PASSWORD
printf '\n'
machsql -s "$DFQ_HOST" -P "$DFQ_PORT" -u "$DFQ_USER" -p "$DFQ_PASSWORD"
```

`Mach>` 프롬프트에 SQL을 한 문장씩 붙여 넣습니다. 접속이 실패하면 [서버와 연결](/kr/dbms/troubleshooting/server-connection/)부터 확인하세요.

## 3. 파일 조회

```sql
SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

첫 쿼리로 ID가 1부터 5까지 순서대로 나타나는지, 두 번째 쿼리로 합계가 맞는지 확인합니다.

| ID | 1 | 2 | 3 | 4 | 5 | 집계 |
|---|---:|---:|---:|---:|---:|---|
| v | 10 | 20 | 30 | 40 | 50 | `N=5`, `TOTAL=150` |

### 파일명으로 간단히 확인

아래 첫 문장은 처음 세 행만 보여 주고 둘째 문장은 파일 구조를 설명합니다.

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
DESC '/srv/dfq/sensor.csv';
```

인용 파일명은 같은 이름의 테이블과 뷰가 없을 때 파일로 해석합니다. 기존 관계의 SELECT
권한이 없으면 파일 접근을 시도하기 전에 오류가 발생합니다. 옵션을 지정하거나 파일을 명시적으로
선택하려면 READ를 사용합니다. 인용되지 않은 이름은 기존 관계 이름입니다.

## 4. 다음 단계

- 행 수가 다르면 [누락 행 찾기](/kr/dbms/files/read/troubleshooting/#csv-rejected-row)에서 헤더, 읽기 오류, 테이블 적재를 구분합니다.
- 입력 구조를 모르면 [DESC와 탐색](/kr/dbms/files/read/inspect/)부터 확인합니다.
- [포맷별 상세 사용법](/kr/dbms/files/read/formats/)에서 작업과 옵션 조합을 찾습니다.
- 스크립트로 실행하려면 [예제 묶음](/assets/dbms/dfq/sql-examples.zip)을 풀고, 접속 명령 끝에 `-f csv/01.sql`을 붙입니다. 오류 예제는 정상 SQL과 분리합니다.
- 조회를 마치면 `exit;`로 접속을 종료합니다. 이후 실습에 사용할 파일은 남겨 두세요.

로컬 파일 URI, HTTP(S), FTP(S), TFTP, S3 파일로 시작하려면
[로컬 URI와 원격 파일 읽기](/kr/dbms/files/read/remote-read/)의 실습을 참고하십시오.

<a id="dfe--copy"></a>

## 결과를 파일로 저장하거나 테이블에 넣기

결과를 동료에게 전달할 때는 [파일에 저장하고 다시 읽기](/kr/dbms/files/export/getting-started/), 서버에서 반복 조회할 때는 [검사 후 적재](/kr/dbms/ingestion/validate-load/)를 선택하세요.
