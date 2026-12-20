---
type: dbms
title: READ 권한과 원격 파일 운영
weight: 100
toc: true
description: 로컬과 원격 파일을 읽는 계정, 권한, 임시 디스크, 실행 계획의 파일 통계를 확인합니다.
nextstep: files/read/troubleshooting
aliases:
  - /dbms/dfq/operations/
  - /dbms-9.0/dfq/operations/
---

{{< dbms_since "v9.0.0" >}}

DB 서버가 읽을 수 있는 경로여도 현재 사용자의 DB 권한에 따라 조회가 거절될 수 있습니다.
입력 위치와 실행 목적에 맞춰 권한을 확인합니다.

| 사용자의 작업 | DB에서 확인할 권한 | 서버 측 확인 |
|---|---|---|
| 로컬 파일이나 `file://` 조회 | [READ ON DIRECTORY](#디렉터리-권한) | 실행 계정의 파일 읽기 권한 |
| `@소유자.이름/경로` 조회 | [READ ON STAGE](/kr/dbms/files/stage/privileges/#actions) | 소유자, 활성 상태와 실제 파일 접근 |
| HTTP·FTP·S3 조회 | [READ ON ENDPOINT](#endpoint-read-permissions) | 접속 주소와 [인증 설정](#remote-read-auth) |
| VIEW 안의 READ | VIEW를 조회하는 계정의 SELECT 및 원본 READ | 실행 시점의 원본 존재와 접근 가능 여부 |
| 여러 URI를 함께 조회 | [모든 접속 주소](#list-privileges) | 각 파일의 권한과 유효 기간 |
| 파일 적재 가능 여부만 검사 | [READ와 대상 INSERT](#load-access) | 테이블 소유자, 이름, 읽기 위치 |
| 파일에 결과 쓰기 | 원본 조회와 [직접 경로 COPY 또는 STAGE WRITE](/kr/dbms/files/export/operations/) | 저장소 쓰기 권한과 남은 공간 |

`LIMIT`으로 반환 행 수를 줄여도 원본 확인에 필요한 전송량이나 임시 공간이 비례해 줄지 않습니다.
원격 파일은 [다운로드와 임시 공간](#remote-read-spool), 대형 카메라 데이터는 [바이너리 크기](#binary-size)도 확인하세요.

## 디렉터리 권한

SYS가 이미 존재하는 `analyst` 사용자에게 디렉터리 권한을 줍니다. 디렉터리는 서버의 절대 경로로 지정합니다.
아래 첫 문장은 권한을 부여하고 **두 번째 문장은 회수**합니다. 사용자가 파일을 조회할 때는 첫 문장만 실행합니다.

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

해당 디렉터리와 하위 디렉터리의 일반 파일을 허용하며 명시 READ, 인용 FROM, raw, inspect에
같은 경계를 적용합니다. OS 읽기 권한도 필요합니다. 여러 파일과 glob는 각 파일을 검사합니다.
REVOKE는 다음 실행과 새 open부터 적용하고 이미 열린 cursor는 기존 수명대로 끝납니다.

승인 경로에는 심볼릭 링크나 중간 부모 이동을 사용하지 않습니다. Windows는 drive가 있는
로컬 절대 경로를 사용하며 UNC, 장치 경로, junction/reparse point 등 안전하게 승인할 수 없는
경로를 허용하지 않습니다. 상대 경로는 클라이언트가 아니라 서버의 작업 디렉터리 기준입니다.
파일 존재를 알아내기 위한 권한 없는 조회도 허용하지 않습니다.

## 파일 변경과 일관성

파일이 주기적으로 교체되면 같은 SQL로 조회해도 내용이 바뀔 수 있습니다.

| 필요한 일관성 | 선택할 방법 | 주의점 |
|---|---|---|
| 현재 파일을 일반 조회 | 기본 `best_effort` | 실행 중 원본 전체가 고정되지는 않음 |
| 한 번의 조회에서 고정된 내용 필요 | 지원되는 입력에서 `source.consistency=strong` | 복사·검사 및 임시 공간 필요 |
| 전달받은 원본과 같은 파일인지 대조 | [SHA-256 확인](/kr/dbms/files/read/remote-read/file-http/#조회-범위와-원본-확인) | 예상 해시가 다르면 `SOURCE_CHANGED` |

원본 revision 및 mapping token과 구조 schema ID는 서로 다릅니다. 재조회에서
SOURCE_CHANGED와 MAPPING_CHANGED가 나면 오래된 token을 다른 설정에 재사용하지 않고
다시 탐색합니다. SQL 입력에는 파일 snapshot 옵션을 붙이지 않습니다.

## 병렬, 메모리, 임시 디스크

| 확인 항목 | 적용 범위 |
|---|---|
| `parallel`, `threads` | CSV·TSV, JSON·JSONL은 형식별 병렬 처리 규칙을 따릅니다. `CPU_COUNT`와 실제 작업자 수를 확인합니다. |
| 동기 조회 | Parquet, NumPy, MCAP, HDF5, LeRobot에는 CSV의 작업자 수 규칙을 그대로 적용하지 않습니다. |
| `MAX_QPX_MEM` | SQL 작업 메모리와 별도로 레코드 크기, 압축 해제, 임시 저장 및 메타데이터의 형식별 한도도 적용됩니다. |

일부 연산은 가용 메모리가 부족하면 임시 디스크를 사용합니다. 내부 디코더의 전체 메모리 사용량은
`MAX_QPX_MEM` 값과 다를 수 있습니다. 오류나 디스크 부족으로 중단된 결과는 일부 행만 반환했을 수 있습니다.

## 취소와 측정

시간 제한은 `QUERY_TIMEOUT`으로 설정합니다. 중단할 때는 `SQLCancel`이나 관리 연결의 세션 취소를 사용하고
열린 커서를 정리합니다. 일부 행만 도착했다면 최종 결과로 사용하지 마세요.

`EXPLAIN FULL`은 쿼리를 실제로 실행합니다. 파일 구조 추론, 쿼리 실행, 클라이언트의 모든 행 수신과
디코딩은 서로 다른 단계입니다. 단순 건수 집계와 파일 본문 전체를 전송하는 작업의 비용도 구분하세요.

LIMIT 성공은 파일 전체 검사의 성공이 아닙니다. 압축 chunk의 손상은 해당 chunk를 읽을 때
발견될 수 있습니다. LeRobot 미디어의 목록 조회는 실제 영상의 존재, 내용, 시간 정합성을
모두 확인한 것이 아닙니다.

## CSV/TSV 병렬 처리와 실행 통계

`threads`는 동시에 제출할 작업 수의 상한입니다. 1~32를 지정할 수 있으며 기본값은 `min(4, CPU_COUNT)`입니다.
CPU_COUNT 기본 1이면 auto도 순차이며 threads=1도 순차입니다. auto는 입력 크기와 실측
압축률을 사용해 디코딩 입력이 8 MiB 이상으로 추정되거나 관측되면 병렬 처리를 시작합니다.
true는 작은 입력에서도 병렬 경로를 요청하지만 실제 작업자 사용을 보장하지 않습니다.

```sql
EXPLAIN FULL SELECT id,label FROM READ('/srv/dfq/sensor.csv',
 'parallel=auto','threads=4','type.label=TEXT') ORDER BY label LIMIT 3;
```

CSV_PARALLEL의 requested, effective, used, worker_rows, auto_decision을 확인합니다.
작은 샘플은 순차가 정상입니다. workers는 실행 중 사용한 고유 작업자 수여서 threads와
같지 않을 수 있습니다. decoded_bytes는 UTF-8 디코딩 후의 논리 바이트이며 물리 디스크 I/O가 아닙니다.

TEXT_TOPN은 K=LIMIT+OFFSET, seen, stored, peak_rows, peak_bytes, transitions를 표시합니다.
후보 메모리가 부족하면 임시 디스크 정렬로 전환하며, 작은 LIMIT이 모든 입력의 읽기와
표현식 검사를 없애지 않습니다. GROUP_CONCAT 결과의 32 KiB 한도는 유지합니다.

## EXPLAIN FULL의 READ 실행 계수

- `READ_SCAN`은 reader가 순회에서 반환한 행을 셉니다. `row=` 선택 이전에 순회한 행도
  포함하며 선택 행의 위치를 다시 읽어 값을 구성할 때는 행 수가 늘지 않습니다.
- `READ_INPUT.source_bytes`는 DATA 실행 중 source 인터페이스가 반환한 바이트입니다.
  `decoded_bytes`는 CSV와 JSON의 변환 입력, NPY와 NPZ의 NPY 디코더 입력,
  MCAP의 디코딩된 메시지 입력을 셉니다. HDF5와 Parquet은 디코더가 전달한 수치 값과
  문자열과 바이너리의 논리 바이트를 셉니다. LeRobot은 단계 Parquet 파일의 계수를 합산합니다.
- `READ_ARRAY`는 SQL 결과에 전달한 native ARRAY payload를 기록합니다.

### 파일 크기보다 큰 source_bytes {#source-bytes}

[메시지 수 실습](/kr/dbms/files/read/formats/mcap/#count-messages)의 `frame.mcap`은 811,715바이트입니다. 다음 문장은 쿼리를 실제로 실행하고 실행 통계를
보여 줍니다.

```sql
EXPLAIN FULL SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

기본 조회의 실행 계획에서 `READ_SCAN`과 `READ_INPUT`을 확인합니다.

```text
READ_SCAN rows=201
READ_INPUT source_bytes=2555244 decoded_bytes=801612
```

Linux x86-64의 Machbase 9.0 Standard Edition에서 같은 파일을 조회한 예입니다. `READ`의 마지막 옵션만 바꿔 비교합니다.

| 설정 | 메시지 수 | `source_bytes` | `decoded_bytes` |
|---|---:|---:|---:|
| 생략 | 201 | 2,555,244 | 801,612 |
| `decode=auto` | 201 | 2,555,244 | 801,612 |
| `decode=none` | 201 | 2,509,934 | 0 |

`source_bytes`는 실행 중 입력 계층이 반환한 바이트를 누적합니다. 같은 구간을 다시 읽으면 그만큼 더합니다. MCAP은 청크의 CRC를 검사하고 메시지 인덱스의 위치와
시각을 원본과 대조할 수 있습니다. 이때 이미 읽은 메시지 헤더를 재사용할 수 있지만 무결성 검사는 유지합니다.

`decoded_bytes`는 디코딩 경로에 들어간 메시지의 바이트 수입니다. 배열을 TEXT로 만드는 작업이 줄어도 입력 바이트 수는 같을 수 있습니다.
`decode=none`의 0은 본문 해석을 생략했다는 뜻입니다.

읽기 경로와 버전에 따라 수치가 달라집니다. 실행 시간은 별도로 측정하고, 실제 디스크 읽기량은 운영체제 통계에서,
[HTTP 전송량](/kr/dbms/files/read/remote-read/file-http/#mcap-transfer)은 서버 로그에서 확인하세요.

[04-explain.sql](/assets/dbms-9.0/dfq/mcap-count/04-explain.sql)

## BINARY 크기와 메모리 확인 {#binary-size}

READ가 반환하는 BINARY 한 값의 상한은 64 MiB(67,108,864바이트)입니다. 리더의 레코드 크기나 작업 메모리 제한이 먼저 적용될 수 있습니다. `LENGTH`
또는 SDK가 받은 바이트 수로 실제 크기를 확인합니다.

```sql
SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
```

[실습 파일](/kr/dbms/files/read/#binary-lab)의 두 행은 10,016바이트와 2,672바이트입니다. `LIMIT`은 행 수를 제한합니다. 큰 값 하나를 나눠야 하면 해당 포맷의
[RAW 표현](/kr/dbms/files/read/extract/#binary-or-raw)을 확인하고, 여러 행은 [스트리밍](/kr/dbms/files/read/clients/#stream)으로 처리합니다.

## 원격 ENDPOINT 읽기 권한 {#endpoint-read-permissions}

로컬 경로와 `file://`에는 디렉터리 권한을 적용합니다. 원격 요청에서는 SYS가 현재
데이터베이스의 기존 사용자에게 **실제 접속 주소와 자격증명 출처**의 조합을 허용합니다.
VIEW로 읽을 때도 실행 사용자의 권한을 확인합니다. VIEW 자체의 SELECT 권한도 필요합니다.

| 인증 절 | 실제 요청에 사용하는 인증 |
|---|---|
| 생략 | 공개 HTTP(S), 익명 S3과 FTP(S), 사전 서명 HTTPS URL, TFTP |
| `PROFILE 'production'` | 해당 AWS 공유 파일 프로필의 키 |
| `USING ENVIRONMENT` | 서버의 AWS 자격증명 환경변수 |
| `USING NETRC` | 서버 .netrc의 FTP와 FTPS 계정 |

[전용 실습 환경](/kr/dbms/files/read/remote-read/#setup)에서만 계정·뷰 생성 및 권한 변경을 진행합니다.
`DFQ_REMOTE_LAB` 계정과 `DFQ_REMOTE_LAB_VIEW` 이름이 사용 중이라면 다른 실습 DB를 준비합니다.
실습 서비스가 생성한 `/tmp/dfq-read-lab/sql/grant.sql`은 디렉터리,
공개 HTTP, 같은 S3 주소의 두 인증 출처, FTPS 계정과 VIEW의 SELECT 권한을 각각
설정합니다. 다음은 문서의 실습 포트를 기준으로 한 원격 권한 부분입니다.

```sql
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' PROFILE 'dfq-lab' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' USING ENVIRONMENT TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'ftps://127.0.0.1:18990' USING NETRC TO DFQ_REMOTE_LAB;
```

- 스킴, 호스트, 유효 포트를 정규화해 비교합니다. `https://files.example`과
  `https://files.example:443`은 같은 권한 대상입니다. 주소에 경로와 호스트 패턴을
  넣어 권한을 나누지 않습니다.
- `s3://`는 변환 후 실제 HTTP(S) 주소를 사용합니다. virtual 방식은 버킷이 포함된
  호스트, path 방식은 endpoint 호스트가 권한 대상입니다. SQL에서 주소를 덮어쓰면
  변경한 주소에 맞는 권한을 부여합니다.
- `AWS_PROFILE`에서 접속 설정을 읽더라도 키를 환경변수에서 가져오면 `USING ENVIRONMENT`
  권한이 필요합니다. 실제 인증 출처에 맞춰 승인합니다.
- 원격 요청 전과 redirect 목적지마다 권한을 검사합니다. 자격증명 또는 사전 서명을
  사용하는 요청은 다른 접속 주소로 redirect할 수 없습니다. HTTPS에서 HTTP로의
  전환도 거부합니다.
- `REVOKE`는 다음 실행에 적용되며 이미 준비한 SQL을 다시 실행할 때도 확인합니다.

두 주소의 권한을 함께 시험하려면 다음 절의 `multi-analyst.sql`까지 실행한 뒤에만 아래 권한을 회수합니다.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

먼저 `analyst.sql`로 일반 사용자의 조회 결과를 확인합니다. 권한을 회수한 뒤 같은 VIEW를 조회하면 `ACCESS_DENIED`가 발생합니다. 문법은 [ENDPOINT READ 권한](/kr/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint)을 참고하십시오.

### 두 번째 파일의 권한 확인 {#list-privileges}

목록의 각 로컬 파일에는 디렉터리 및 OS 권한이, 각 원격 주소에는 해당 endpoint와 인증 방식에 맞는 권한이 필요합니다. 서로 다른 호스트를 지정할 수 있어도 첫 주소에
대한 권한만으로 다른 주소를 읽을 수 없습니다.

[실습 환경](/kr/dbms/files/read/remote-read/#multi-lab)에서 관리자가 `grant.sql`을 한 번 실행한 뒤 `DFQ_REMOTE_LAB`으로 `multi-analyst.sql`을 실행합니다. 이전 절에서 계정을 만들었다면 다시 생성하지 마세요. 두 주소에 모두 권한이 있으면 결과는 4입니다.

```sql
SELECT COUNT(*) AS n
FROM READ(
    'http://127.0.0.1:18081/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'header=true'
);
```

SYS로 `revoke-http.sql`을 실행해 두 번째 주소의 권한을 회수하면 같은 사용자의 다음 실행은 ACCESS_DENIED로 실패합니다. 미리 준비한 SQL도 실행할 때
다시 확인합니다. 실습 후 SYS로 `cleanup.sql`을 실행합니다.

한 문장에서 원격 파일은 최대 4,096개이며 strong 입력 집합은 최대 256개입니다. 리더별 한도가 더 작으면 그 한도를 적용합니다. 파일이 바뀔 수 있는 준비문은 재실행 시 원본과 권한을 확인하세요. strong에서 변경이 감지되거나 전송이 취소되면 부분 결과를 전체 결과로 사용하지 마세요. [전송과 임시 공간](#remote-read-spool)도 함께 점검합니다.

## TLS와 계정 파일 {#remote-read-auth}

| 서버 설정 | 역할 |
|---|---|
| `READ_REMOTE_CA_FILE` | TLS에서 서버 인증서 검증에 사용할 PEM CA 번들 경로 |
| `READ_REMOTE_NETRC_FILE` | FTP와 FTPS의 호스트별 계정 정보를 찾을 서버 측 파일 경로 |

CA 번들을 생략하면 Linux는 `/etc/ssl/certs/ca-certificates.crt`, macOS는
`/etc/ssl/cert.pem`, Windows는 `MACHBASE_HOME/conf/read-remote-ca.pem`을
사용합니다. HTTPS, HTTPS S3, 명시적 FTP TLS, FTPS는 신뢰 체인과 호스트명을 검사합니다.

관리자는 .netrc 파일에 대상 호스트의 `machine` 항목을 등록합니다.

```text
machine archive.example
    login read-service
    password <FTP_PASSWORD>
```

파일 권한은 서버 실행 계정이 읽을 수 있도록 제한합니다. 파일을 지정하지 않았거나
호스트 일치 항목이 없으면 익명 FTP(S)를 사용합니다. 파일 읽기가 실패하거나 해당
항목의 계정이 불완전하면 오류가 발생합니다. `default`로 다른 호스트의 계정을
대체하지 않습니다. URL의 `user:password@`나 READ 옵션에 직접 계정을 넣지 않습니다.

SYS는 READ 호출에 `source.tls.ca_file`과 `source.ftp.netrc_file`을 지정해 해당
호출에서 사용할 서버 파일을 선택할 수 있습니다. 생략하면 서버 설정을 적용합니다.
일반 사용자는 호출별 서버 파일 경로를 지정할 수 없으며 VIEW를 통해서도 해당 제한을
적용합니다. [FTP TLS 옵션](/kr/dbms/files/read/remote-read/ftp-tftp/)을 참고하십시오.

## 원격 다운로드와 임시 공간 {#remote-read-spool}

HTTP(S)와 S3에서 필요한 범위를 먼저 받으려면 원격 서비스가 유효한 Range 응답과
강한 ETag를 제공해야 합니다. [같은 SQL에서 범위 요청과 전체 응답 비교](/kr/dbms/files/read/remote-read/ranges/)를
통해 첫 요청과 첫 응답을 구별할 수 있습니다.

아래 표의 CSV, JSONL, MCAP 조건은 단일 원격 파일의 일반 데이터 조회에 적용합니다.
여러 파일을 읽는다면 [목록 제약](/kr/dbms/files/read/multiple-files/)을 별도로 확인하세요.

| 단일 파일 | 일부 범위부터 읽는 조건 |
|---|---|
| CSV | `auto_detect=false`를 지정한 경우. 헤더, 구분자, 열 타입은 파일에 맞게 설정 |
| JSONL | `sample_size`를 양수로 지정한 경우 |
| MCAP | 토픽을 선택하고 `remote_range=true`를 지정한 경우 |
| Parquet | 파일 끝의 구조 정보와 쿼리에 필요한 열의 위치를 확인할 수 있는 경우 |

### Parquet의 열 검증과 읽기 범위 {#parquet-column-checks}

Parquet은 파일 끝의 메타데이터를 읽어 행 그룹과 열별 위치를 찾습니다.
적용 가능한 시간 조건은 Parquet 통계로 row group을 선별하며, 통계가 없으면 해당 그룹을 읽어 SQL 조건을
평가합니다. 같은 조회에서 객체 버전이 바뀌면 `SOURCE_CHANGED`를 반환합니다.

기본값 `validate_columns=all`은 접근한 행의 모든 native 열을 검증합니다.
원격 native Parquet에서 `validate_columns=projected`를 지정하면 출력·필터·조인에 필요한 열의 값을
검증합니다. 실제로는 인접 열이나 메타데이터를 함께 전송할 수 있습니다. 읽지 않은 열의 값 오류는 검사 범위에서 빠집니다.

작은 Parquet 파일도 열과 행 그룹이 많으면 여러 번의 Range GET이 필요할 수 있습니다.
요청마다 지연이 발생하므로 전송량이 비슷해도 조회 시간이 달라집니다. 전체 열을 연속해서
읽을 때 서버는 인접한 범위를 미리 읽어 요청 수를 줄입니다. 이때 LIMIT으로 조회가 일찍
끝나면 반환한 행에 필요한 양보다 더 많은 데이터를 받을 수 있습니다.
같은 행 그룹에서 가까운 열 구간은 묶어서 요청할 수 있고 떨어진 구간은 최대 네 개까지
동시에 요청할 수 있습니다. 작은 `LIMIT`으로 첫 행 그룹 안에서 결과를 모두 얻더라도
열 청크나 행 그룹이 크면 반환한 행보다 훨씬 많은 바이트를 읽을 수 있습니다.
S3 객체를 여럿 읽을 때는 연결과 파일 메타데이터를 재사용할 수 있지만 다시 열 때마다 접근 권한과 버전을 확인합니다.

### 전체 파일을 받을 때 {#full-download}

`source.consistency=strong`은 고정된 내용이 필요할 때 사용하며 전체 전송과 임시 공간이 필요합니다.

Range를 지원하지 않거나 강한 ETag가 없으면 전체 다운로드를 사용합니다.
자동 감지를 켠 CSV, 모든 행으로 구조를 추론하는 JSONL, 기본 MCAP 조회, 물리 RAW,
SHA-256 일관성 검증을 요청한 조회도 전체 파일을 받습니다.
부분 응답의 구간이 잘못됐거나 읽는 도중 원본이 바뀌면 오류가 발생합니다.
전체 다운로드는 `DBS_PATH` 아래에
비공개 임시 파일로 저장합니다. 기본 위치는 `MACHBASE_HOME/dbs`입니다.

`READ_REMOTE_MAX_SPOOL_BYTES`의 기본값은 **1 TB**(1,000,000,000,000바이트)입니다.
같은 SQL 문의 원격 파일, 중첩 SQL 소스와 다른 READ 임시 저장을 합산합니다.
임시 파일을 만들거나 쓸 수 없으면 `IO_ERROR`, 한도를 넘으면 `LIMIT_EXCEEDED`입니다.
쿼리가 끝나거나 오류, 취소, 연결 종료가 발생하면 파일과 예약 공간을 반환합니다.

| 실행 방식 | 다운로드 수명 |
|---|---|
| `machsql -f`의 일반 SELECT처럼 한 요청 안에서 준비와 실행 | 동일 READ의 준비 단계 파일을 실행에 넘깁니다. |
| PREPARE와 EXECUTE를 분리 | 준비에서 스키마를 확인한 뒤 파일을 닫습니다. 실행마다 현재 권한과 자격증명으로 원본을 받습니다. |

`source.consistency=strong` 또는 `source.expected_revision=sha256:...`를 지정하면
받은 원본 바이트의 SHA-256을 계산합니다. 해시가 다르면 `SOURCE_CHANGED`입니다.
기본 best_effort 임시 파일에는 공개 SHA-256 revision을 발급하지 않습니다.
실행 시 키를 다시 읽으므로 다음 실행에 새 자격증명이 적용될 수 있습니다.
환경변수를 바꾸려면 서버 프로세스에 변경 값이 전달되도록 설정합니다.

전송 중인 SQL을 중지하려면 별도 SYS 세션에서 `V$SESSION.ID`를 확인하고
`ALTER SYSTEM CANCEL SESSION <SID>`를 실행합니다. SQLCLI의 취소나 연결 종료로도
진행 중인 전송과 임시 공간이 정리됩니다. 중단된 파일은 reader에 전달하지 않습니다.
[원격 READ 오류 해결](/kr/dbms/files/read/troubleshooting/#remote-read-errors)을 참고하십시오.

### 전송량 확인 {#remote-parquet-io}

{{< dbms_since "v9.0.0" >}}

아래 공개 S3 예제는 AWS 자격증명 없이 실행할 수 있습니다. 일반 DB 계정은 익명 요청에 대한
ENDPOINT 권한이 필요합니다. `EXPLAIN FULL`은 실제로 조회를 실행합니다.

```sql
EXPLAIN FULL
SELECT VendorID
FROM READ(
    's3://athena-examples-us-east-1/notebooks/yellow_tripdata_2016-01.parquet',
    'format=parquet', 'source.s3.region=us-east-1',
    'source.s3.auth=anonymous', 'validate_columns=projected'
)
LIMIT 5;
```

실행 계획의 `PARQUET_IO`에서 다음 값을 확인합니다. 실제 행은 `EXPLAIN FULL`을 빼고 조회합니다.
전송량은 파일 구조와 선택한 열, 조건에 따라 달라집니다.

| 필드 | 의미 |
|---|---|
| list_requests | S3 객체 목록 요청 수 |
| selected_files | 선택한 파일 수 |
| row_groups | 실제로 읽은 row group 수 |
| transferred_bytes | 실제 원격 전송 바이트 수 |

<a id="dfe--copy"></a>

## 파일 반출 권한과 임시 공간

입력의 `READ`와 출력의 권한은 각각 확인합니다. 출력 경로를 직접 쓰면 `COPY`, STAGE 이름으로 쓰면 `WRITE`가 필요합니다. 테이블이나 뷰를 내보내려면 SELECT 권한도 필요합니다. 준비문도 실행마다 다시 검사합니다.

파일을 변환할 때는 [입력 임시 공간](#remote-read-spool)에 NPY·NPZ·HDF5 작업 파일과 HTTPS 출력이 함께 포함될 수 있습니다. [반출 권한과 임시 공간](/kr/dbms/files/export/operations/)을 확인하세요.

## 파일 검증과 적재 권한 {#load-access}

`VALIDATE COPY`에도 파일 읽기 권한과 대상 INSERT 권한이 모두 필요합니다.
기존 사용자 LOADER와 SYS 소유 ZZ_MAP을 예로 듭니다.
관리자는 필요한 경로와 테이블만 허용합니다.

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO LOADER;
GRANT INSERT ON SYS.ZZ_MAP TO LOADER;
```

다른 소유자의 테이블은 `SYS.ZZ_MAP`처럼 지정합니다. READ 권한을 회수하면 검사와 적재 모두 실패합니다. COPY TO의 출력 권한은 별도입니다.
