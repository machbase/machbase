---
type: dbms
title: machloader
description: 클라이언트의 파일과 DB 테이블 사이에서 데이터를 옮기고, 실패한 행을 확인합니다.
nextstep: troubleshooting/item
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machloader/
---

{{< dbms_since >}}

`machloader`가 실행되는 **클라이언트의 파일**을 가져오거나 그쪽으로 데이터를 내보냅니다.
DB 서버가 직접 읽을 수 있는 파일은 9.0 Standard에서 [VALIDATE COPY](/kr/dbms/ingestion/validate-load/)로
테이블을 바꾸기 전에 검사할 수도 있습니다.

| 작업 | 선택할 옵션 | 결과 확인 |
|---|---|---|
| 기존 테이블에 쓰기 | `-i -t sensor_data -d data.csv` | 완료 요약의 성공·실패 건수와 실제 저장된 키 |
| 컬럼명 헤더 한 줄 건너뛰기 | 위 명령에 `-H` 추가 | 첫 데이터 행이 누락되지 않았는지 확인 |
| 데이터 내보내기 | `-o -t sensor_data -d output.csv` | 생성 파일의 첫 행, 열 순서와 건수 |
| 형식 파일 얻기 | `-c -t sensor_data -f sensor_data.fmt` | 열 이름·타입·시간 정밀도 |
| 오류 행 남기기 | 입력에 `-l import.log -b import.bad` 추가 | 로그의 실패 건수와 원본 행 대조 |

아래 명령은 각각의 선택지입니다. **같은 CSV를 여러 예제로 연달아 입력하면 행이 중복될 수 있습니다.**
테이블과 파일이 실제 환경에 있는지 먼저 확인하고 예시 주소·계정·경로를 바꾸세요.

## 옵션 목록

```bash
machloader -h
```

| 옵션 | 설명 |
|------|------|
| `-s`, `--server=SERVER` | 서버 IP 주소 (기본값: 127.0.0.1) |
| `-P`, `--port=PORT` | 서버 포트 번호 (기본값: 5656) |
| `-u`, `--user=USER` | 사용자 이름 (기본값: SYS) |
| `-p`, `--password=PASSWORD` | 사용자 비밀번호 (기본값: MANAGER) |
| `-i`, `--import` | 가져오기 모드 |
| `-o`, `--export` | 내보내기 모드 |
| `-c`, `--schema` | 스키마 파일 생성 모드 |
| `-t`, `--table=TABLE_NAME` | 대상 테이블 이름 |
| `-f`, `--form=SCHEMA_FILE` | 스키마 파일 이름 |
| `-d`, `--data=DATA_FILE` | 데이터 파일 이름 |
| `-m`, `--mode=MODE` | 가져오기 모드. `append`(기본값) 또는 `replace` |
| `-H`, `--header` | 헤더 행 존재 여부. 가져오기 시 첫 행을 헤더로 인식, 내보내기 시 컬럼명을 헤더로 생성 |
| `-D`, `--delimiter=DELIMITER` | 필드 구분자 (기본값: `,`) |
| `-n`, `--newline=NEWLINE` | 레코드 구분자 (기본값: `\n`) |
| `-e`, `--enclosure=ENCLOSURE` | 필드 인클로저 문자 |
| `-r`, `--format=FORMAT` | 파일 포맷 (기본값: csv) |
| `-E`, `--encoding=CHARSET` | 파일 인코딩. UTF8(기본값), ASCII, MS949, KSC5601, EUCJP, SHIFTJIS, BIG5, GB231280, UTF16 |
| `-F`, `--dateformat=DATEFORMAT` | datetime 컬럼 날짜 형식. `unixtimestamp` 또는 `nanotimestamp` 지정 가능 |
| `-z`, `--timezone` | 시간대 지정. 고정 시차 `+0900`, `-1230` 또는 9.0에서 `UTC`, `Asia/Seoul` 등 |
| `-a`, `--atime` | `_ARRIVAL_TIME` 컬럼 포함 여부 (기본값: 미포함) |
| `-C`, `--create` | 가져오기 시 테이블이 없으면 자동 생성 |
| `-l`, `--log=LOG_FILE` | 실행 로그 파일 |
| `-b`, `--bad=BAD_FILE` | 가져오기 실패 행을 기록하는 bad 파일 |
| `--first=FIRST_ROW` | 입력 전에 건너뛸 데이터 행 수. `-H`의 헤더 제외와 별도 적용 |
| `-I`, `--silent` | 진행 출력 축소. `-i`(입력)와 구분 |
| `-S`, `--slash` | 백슬래시를 이스케이프 문자로 지정. 필드 구분자는 `-D` |
| `--summary` | 선택한 옵션을 출력하고 종료. 파일 데이터나 제약 조건은 검사하지 않음 |
| `-h`, `--help` | 옵션 목록 출력 |

## CSV 파일 가져오기

이미 존재하는 `sensor_data` 테이블과 헤더 없는 파일의 예입니다. 컬럼 순서와 타입, 시간 형식을 먼저 맞춥니다.

```bash
machloader -i -d data.csv -t sensor_data
```

서버가 다른 호스트에 있다면 주소와 포트를 지정합니다. 다음의 `SYS`와 `MANAGER`는 초기 실습 환경의 예시입니다.

```bash
machloader -i -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -d data.csv -t sensor_data
```

첫 레코드가 열 이름이라면 `-H`를 추가합니다. 열 이름으로 입력 순서를 자동으로 바꾸는 옵션은 아닙니다.

```bash
machloader -i -d data.csv -t sensor_data -H
```

**교체 모드 주의.** `-m replace`는 기존 데이터를 먼저 비우고 파일을 읽어 넣습니다.
파일에 오류가 있으면 기존 데이터가 이미 지워진 상태에서 일부만 저장될 수 있습니다.
데이터를 보존해야 한다면 새로운 실습 테이블에서 확인하고, 실제 교체 전에 복구 가능한 백업을 확보하세요.

```bash
machloader -i -d data.csv -t sensor_data -m replace
```

앞 10개의 데이터 레코드를 건너뛰는 예입니다. 첫 번째 데이터 레코드를 1번으로 세면 11번째부터 읽습니다.
헤더가 있는 파일은 `-H`로 헤더를 추가로 제외합니다.
실패 후 이어서 적재할 때는 성공한 키와 순서를 먼저 대조하세요. 단순 행 번호는 고유 키를 대신할 수 없습니다.

```bash
machloader -i -d data.csv -t sensor_data --first=10
```

## CSV 파일 내보내기

같은 파일에 덮어쓰지 않도록 출력 경로를 정합니다. 다음은 첫 행에 헤더를 포함하는 예입니다.

```bash
machloader -o -d output.csv -t sensor_data -H
```

헤더가 필요 없으면 `machloader -o -d output.csv -t sensor_data`를 사용합니다.

서버 수신 시각까지 보존하려면 지원 테이블에서 `-a`를 사용합니다.

```bash
machloader -o -d output.csv -t sensor_data -a
```

### ARRAY 컬럼

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0의 ARRAY 컬럼은 `[value,null,value]` 형식으로 가져오고 내보냅니다.
쉼표가 ARRAY 내부에 포함되므로 CSV 필드를 enclosure로 감쌉니다.

```csv
1,"[1.5,null,3.5,4.5]"
```

필드 전체가 NULL인 배열과 `"[null,null]"`은 구분됩니다. 후자는 두 원소가 모두 NULL이지만 길이는 2입니다.
ARRAY 컬럼을 포함하는 테이블은 INSERT 경로를 사용합니다. `-I`는 출력만 조정합니다.
`-C` 자동 테이블 생성은 ARRAY 타입을 추론하지 않으므로 ARRAY 컬럼이 필요한 테이블은
먼저 명시적으로 생성합니다. 자세한 타입과 NULL 규칙은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

## 인코딩 및 구분자 설정

MS949로 저장한 탭 구분 텍스트의 예입니다.

```bash
machloader -i -d data.txt -t table_name -E MS949 -D '\t'
```

필드 구분자가 세로선(`|`)인 경우입니다. 파일의 입력·출력 방향에 따라 하나를 선택합니다.

```bash
machloader -i -d data.txt -t table_name -D '|'
machloader -o -d output.txt -t table_name -D '|'
```

## 타임존 지정

실제 파일을 만든 지역에 맞게 하나를 선택합니다. 원본의 시차를 확인하지 않은 채 두 예제를 연달아 실행하지 마세요.

```bash
machloader -i -d data.csv -t sensor_data -z +0900
machloader -i -d data.csv -t sensor_data -z -1230
```

## datetime 형식 지정

컬럼 이름과 입력 형식을 함께 지정합니다. 아래는 서버 수신 시각을 파일에서 제공하는 경우입니다.

```bash
machloader -i -d data.csv -t sensor_data -a \
    -F "_arrival_time YYYY-MM-DD HH24:MI:SS"
```

초 단위 Unix 타임스탬프 입력에는 `unixtimestamp`를 지정합니다.

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column unixtimestamp"
```

나노초 타임스탬프 입력에는 `nanotimestamp`를 지정합니다.

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column nanotimestamp"
```

## 스키마 파일 사용

서버의 기존 테이블에서 입력·반출에 쓸 형식 파일을 얻습니다.

```bash
machloader -c -t sensor_data -f sensor_data.fmt
```

같은 형식 파일을 사용하는 입력·반출 예제입니다.

```bash
machloader -i -f sensor_data.fmt -d data.csv
machloader -o -f sensor_data.fmt -d output.csv
```

다음은 `sensor_data.fmt`의 예입니다. 기존 테이블에서 생성한 파일을 기준으로 수정합니다.

```
table sensor_data
{
    name   varchar(64);
    time   datetime;
    value  double;
}
DATEFORMAT time "YYYY-MM-DD HH24:MI:SS"
```

입력 파일의 불필요한 컬럼을 무시하려면 `IGNORE`를 지정합니다.

```
table sensor_data
{
    id     integer;
    name   varchar(64);
    extra  varchar(32) IGNORE;
}
```

## 로그 및 bad 파일

```bash
machloader -i -d data.csv -t sensor_data \
    -l import.log -b import.bad
```

- `-l`은 실행 로그와 성공·실패 통계를 기록합니다.
- `-b`는 실패한 행 데이터를 원본 형식으로 기록합니다.

예를 들어 원본 100행 중 실패 3건이 보고되면 먼저 대상 테이블의 실제 저장 결과를 대조합니다.
거부된 행만 수정해 재처리하고 로그와 bad 파일의 접근 권한을 제한합니다.
[적재 오류 확인](/kr/dbms/troubleshooting/item/)에서 파일 경로와 헤더, 인코딩 순으로 확인하세요.

## 자동 테이블 생성

`-C`는 LOG 테이블을 생성합니다. 형식 파일 없이 파일의 열을 읽어 생성하면 컬럼명은 `c0`, `c1`, ... 순서이고
타입은 `VARCHAR(32767)`입니다. `-C -H`를 사용하면 첫 행의 값이 컬럼명이 됩니다.
NUMERIC, ARRAY 등 타입을 보존하려면 대상 테이블을 먼저 정의하세요.

```bash
machloader -i -d data.csv -t new_table -C
machloader -i -d data.csv -t new_table_with_header -C -H   # 헤더를 컬럼명으로 사용
```

## 사용 예시

`--summary`는 지정된 옵션을 보여 줍니다. 실제 적재를 실행하지 않고, 원본 값의 타입이나 중복을 검사하지 않습니다.

```bash
# 실제 가져오기 전 설정 확인 (--summary)
machloader -i -d data.csv -t sensor_data --summary
```

대상과 원본이 맞는 경우에만 입력합니다. 마지막 명령은 적재된 테이블을 별도 파일로 반출하는 예입니다.

```bash
# 대용량 파일 가져오기 (로그 및 bad 파일 지정)
machloader -i -d bigdata.csv -t sensor_data \
    -H -z +0900 \
    -l import_20240101.log -b import_20240101.bad

# 전체 테이블 내보내기
machloader -o -d export_20240101.csv -t sensor_data -H -a
```

## 시차가 있는 입력

{{< dbms_since "v9.0.0" >}}

입력에 붙은 Z와 시차를 먼저 확인하세요. 시차가 없는 DATETIME은 입력 세션의 지역에 따라 해석합니다. 자동 인식에서 .1은 100밀리초입니다.

[ISO 8601](/kr/dbms/sql/functions/datetime/#iso90)

## 형식 파일로 날짜와 시각 유지

{{< dbms_since "v9.0.0" >}}

`-c`로 생성하는 형식 파일은 boolean, date, time (p), local_timestamp (p)를 사용합니다. 반출(-o)과 입력(-i)에 `-f`로 같은 파일을 지정하세요. DATEFORMAT은 DATETIME에만 적용됩니다. 시차가 없는 입력의 기준은 `-z Asia/Seoul`처럼 지정합니다.

## 정수 범위 초과 행 확인 {#integer-load}

`machloader`와 `csvimport`는 범위를 벗어난 정수가 있는 행을 건너뛰고 다음 행을 계속 처리합니다. `-b` 파일에서 거부된 행을, `-l` 로그에서 원인을 확인합니다.
[NULL 예약값](/kr/dbms/sql/types/#integer-storage)은 NULL로 적재되므로 거부 건수 외에 적재 후 NULL 건수도 확인하세요.
