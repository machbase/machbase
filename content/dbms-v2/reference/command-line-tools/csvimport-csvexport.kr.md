---
type: dbms-v2
title: csvimport / csvexport
description: CSV를 테이블에 추가하거나 로컬 파일로 내보낼 때 파일 위치, 헤더와 열 순서를 확인합니다.
nextstep: reference/command-line-tools/machloader
weight: 40
toc: true
original: /kr/dbms/reference/command-line-tools/csvimport-csvexport/
---

{{< dbms_since >}}

두 도구는 [machloader](/kr/dbms-v2/reference/command-line-tools/machloader/)의 CSV 작업을 간단하게 실행합니다.
**파일의 경로는 명령을 실행하는 컴퓨터 기준**입니다. 원격 DB에 연결돼도 `data.csv`는 클라이언트에서 찾습니다.

| 목적 | 선택 | 주의사항 |
|---|---|---|
| 이미 만든 테이블에 행 추가 | `csvimport` | 입력 열 순서와 타입 대조 |
| 헤더가 있는 파일 가져오기 | `csvimport -H` | 첫 행을 데이터에서 제외 |
| 헤더를 포함해 내보내기 | `csvexport -H` | 첫 행에 컬럼명 작성 |
| 컬럼 정의나 날짜 형식 유지 | [형식 파일 사용](/kr/dbms-v2/reference/command-line-tools/machloader/#스키마-파일-사용) | 동일한 스키마로 입력·출력 |
| 서버 파일을 쓰기 전에 검사 | [VALIDATE COPY](/kr/dbms-v2/ingestion/validate-load/) | 9.0 Standard에서 서버의 파일 읽기 권한 필요 |

아래 예제는 각각 독립적입니다. 같은 파일을 여러 명령으로 반복 입력하지 마세요.
`SYS`와 `MANAGER`는 초기 실습 계정의 예입니다. 실제 환경에서는 발급받은 계정으로 접속합니다.

## csvimport

CSV 파일을 Machbase 테이블로 가져옵니다.

### 옵션 목록

| 옵션 | 설명 |
|------|------|
| `-t`, `--table=TABLE_NAME` | 대상 테이블 이름 |
| `-d`, `--data=DATA_FILE` | 가져올 CSV 파일 이름 |
| `-s`, `--server=SERVER` | 서버 IP 주소 (기본값: 127.0.0.1) |
| `-P`, `--port=PORT` | 서버 포트 번호 (기본값: 5656) |
| `-u`, `--user=USER` | 사용자 이름 (기본값: SYS) |
| `-p`, `--password=PASSWORD` | 사용자 비밀번호 (기본값: MANAGER) |
| `-H` | CSV 파일의 첫 번째 행을 헤더로 인식하고 가져오기에서 제외 |
| `-C` | 테이블이 없을 때 자동 생성 (`-H`와 함께 사용 시 헤더를 컬럼명으로 사용) |
| `-m`, `--mode=MODE` | 가져오기 모드. `append`(기본값) 또는 `replace` |
| `-a`, `--atime` | `_ARRIVAL_TIME` 컬럼 포함 |
| `-F`, `--dateformat=DATEFORMAT` | datetime 컬럼 날짜 형식 |
| `-l`, `--log=LOG_FILE` | 실행 로그 파일 |
| `-b`, `--bad=BAD_FILE` | 가져오기 실패 행을 기록하는 bad 파일 |
| `-I`, `--silent` | 배너 및 상태 출력 없이 실행 |

### 기본 사용법

헤더 없는 CSV를 기존 테이블에 추가합니다. `table_name`과 `data.csv`를 실제 값으로 바꿉니다.

```bash
csvimport -t table_name -d data.csv
```

다음은 동일한 입력을 위치 인자로 표현한 두 형식입니다. 둘 중 하나만 사용합니다.

```bash
csvimport table_name data.csv
csvimport data.csv table_name
```

### 헤더 행 처리

파일 맨 위에 컬럼명이 있으면 `-H`를 넣습니다. 예를 들어 다음 파일의 데이터는 2건입니다.

```csv
id,label
1,pump
2,fan
```

기존 테이블에 `ID`와 `LABEL`이 같은 순서로 있는지 확인하세요. `-H`는 첫 레코드를 건너뛰며
이름으로 순서를 맞추지 않습니다. 컬럼 순서가 다르면 [BY NAME](/kr/dbms-v2/reference/sql/syntax/validate/#mapping)을 검토하세요.

```bash
csvimport -t table_name -d data.csv -H
```

### 자동 테이블 생성

테이블을 새로 만들어도 될 때만 `-C`를 사용합니다. 헤더가 없는 파일과 있는 파일의 사용법을 각각 보여 줍니다.

```bash
# 컬럼명을 c0, c1, ... 으로 자동 생성
csvimport -t table_name -d data.csv -C

# CSV 헤더를 컬럼명으로 사용
csvimport -t table_with_header -d data.csv -C -H
```

위 예제는 LOG 테이블을 만들고 모든 컬럼의 타입을 `VARCHAR(32767)`로 지정합니다. 숫자 계산이 필요한 ID나 계측값은 의도한 타입으로 미리 테이블을 만드세요.

### replace 모드

**기존 데이터를 먼저 비우는 작업입니다.** 입력을 계속 추가하려면 기본 `append`를 그대로 사용하세요.
교체가 필요하다면 대상에 복구 가능한 백업이 있는지, 원본에 오류가 없는지 확인합니다.
중복 행 몇 건을 수정하려는 경우 `replace`로 파일 전체를 재입력하면 기존 기록을 잃을 수 있습니다.

```bash
csvimport -t table_name -d data.csv -m replace
```

### 서버 접속 정보 지정

```bash
csvimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d data.csv
```

## csvexport

테이블을 클라이언트의 CSV 파일로 내보냅니다. 입력 파일과 다른 이름을 사용하고 출력 경로의 쓰기 권한과 여유 공간을 확인하세요.

### 옵션 목록

| 옵션 | 설명 |
|------|------|
| `-t`, `--table=TABLE_NAME` | 내보낼 테이블 이름 |
| `-d`, `--data=DATA_FILE` | 저장할 CSV 파일 이름 |
| `-s`, `--server=SERVER` | 서버 IP 주소 (기본값: 127.0.0.1) |
| `-P`, `--port=PORT` | 서버 포트 번호 (기본값: 5656) |
| `-u`, `--user=USER` | 사용자 이름 (기본값: SYS) |
| `-p`, `--password=PASSWORD` | 사용자 비밀번호 (기본값: MANAGER) |
| `-H` | 컬럼 이름을 CSV 헤더로 생성 |
| `-a`, `--atime` | `_ARRIVAL_TIME` 컬럼 포함 |
| `-F`, `--dateformat=DATEFORMAT` | datetime 컬럼 날짜 형식 |
| `-l`, `--log=LOG_FILE` | 실행 로그 파일 |
| `-I`, `--silent` | 배너 및 상태 출력 없이 실행 |

### 기본 사용법

```bash
csvexport -t table_name -d output.csv
```

옵션 없이 인수만으로도 실행할 수 있습니다.

```bash
csvexport table_name output.csv
csvexport output.csv table_name
```

### 헤더 포함 내보내기

컬럼 이름을 CSV 파일의 첫 번째 행(헤더)으로 출력합니다.

```bash
csvexport -t table_name -d output.csv -H
```

### `_ARRIVAL_TIME` 포함 내보내기

```bash
csvexport -t table_name -d output.csv -a
```

## 사용 예시

헤더가 없는 파일을 가져올 때와 헤더가 있는 파일을 가져올 때를 구분합니다.
이어서 쓸 때는 대상의 기존 행 수를 먼저 기록해 두세요.

```bash
# 기본 가져오기
csvimport -t sensor_data -d sensor_20240101.csv
```

```bash
# 헤더가 있는 CSV 가져오기
csvimport -t sensor_data -d sensor_20240101.csv -H

# 전체 내보내기 (헤더 포함)
csvexport -t sensor_data -d export_20240101.csv -H

# 로그 파일 지정하여 가져오기
csvimport -t sensor_data -d data.csv -H \
    -l import.log -b import.bad

# 원격 서버에서 내보내기
csvexport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d remote_export.csv -H -a
```


## 결과 확인

- 처음 비어 있던 테이블에 위의 `id,label` 파일을 정상적으로 넣었다면 **2행**이어야 합니다.
- 실패가 있었다면 `-l` 로그와 `-b` 파일을 먼저 확인하고 정상 저장된 행을 구분해 재처리합니다.
- 반출 파일에서는 헤더 유무와 데이터 행 수를 대조합니다. `-H`로 만든 첫 줄은 측정값 한 건으로 세지 않습니다.
