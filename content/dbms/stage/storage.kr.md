---
type: dbms
title: "저장소별 연결 방법"
weight: 30
toc: true
description: "서버 디렉터리, NAS, S3와 원격 주소에 STAGE를 등록하고 저장소별 지원 작업을 확인합니다."
nextstep: stage/quick-start
aliases:
  - /dbms/files/stage/storage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

파일을 여는 주체는 **DB 서버**입니다. 로컬 폴더는 서버에서 보이는 경로를 사용하고, 원격 저장소는 서버에서 연결할 수 있는 기준 주소를 등록합니다. 아래 SQL은 SYS로
실행합니다. 위치와 프로필 이름은 실제 환경에 맞게 바꾸세요.

| STAGE의 위치 | 파일 조회 | 목록 조회 | 신규 출력 |
|---|:---:|:---:|:---:|
| 서버 디렉터리 · `file://` | 가능 | 가능 | 가능 |
| 서버에 마운트한 NAS | 가능 | 가능 | 가능 |
| S3 · S3 호환 저장소 | 가능 | 목록 권한 필요 | 조건부 |
| HTTP · HTTPS | 지정한 파일 | 불가 | 불가 |
| FTP · FTPS · TFTP | 지정한 파일 | 불가 | 불가 |

파일 생성에는 쓰기가 가능한 저장소, `READ WRITE` 모드, 사용자에게 부여된 [WRITE 권한](/kr/dbms/stage/privileges/#actions)이 필요합니다.

## 서버 디렉터리와 NAS {#local}

서버에 이미 있는 디렉터리를 절대 경로로 지정합니다. NAS는 먼저 서버에 마운트하세요. 아래 두 예제는 각각 별도의 위치를 등록합니다.

```sql
CREATE STAGE RAW_FILES LOCATION 'file:///data/factory/plc';
CREATE STAGE ARCHIVE LOCATION '/mnt/nas/archive' READ WRITE;
SELECT * FROM '@SYS.RAW_FILES/' ORDER BY RELATIVE_PATH LIMIT 10;
```

출력 파일의 상위 디렉터리를 미리 만듭니다. STAGE 범위를 벗어나는 경로나 심볼릭 링크는 사용할 수 없습니다.

## S3와 호환 저장소 {#s3}

[서버에 준비한 프로필](/kr/dbms/files/read/remote-read/s3/) 이름을 등록합니다. 접속 키는 SQL에 넣지 않습니다. 파일을 읽을 때 등록된 프로필이나
접속 설정을 다른 값으로 바꿀 수 없습니다.

```sql
CREATE STAGE LAKE LOCATION 's3://factory-data/production/'
    PROFILE 'factory-reader';

SELECT * FROM READ('@SYS.LAKE/2026/12/20.parquet',
                   'format=parquet') LIMIT 10;
```

객체 하나를 읽을 수 있어도 목록 권한이 없으면 디렉터리를 조회하거나 prefix 전체를 읽을 수 없습니다.

S3와 MinIO에서 **디렉터리 목록**은 등록된 기준 경로 아래의 한 단계입니다. `2026/12/`가 있으면 다음과 같이 조회합니다.
`stage.recursive=true`로 하위 파일도 검색할 수 있습니다. 목록에 표시된 객체를 열려면 별도의 읽기 권한이 필요할 수 있습니다.

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.LAKE/2026/12/'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;

SELECT COUNT(*) AS FILE_COUNT
FROM READ('@SYS.LAKE/2026/12/', 'stage.recursive=true', 'stage.pattern=*.parquet');
```

위의 `FILE_COUNT`는 객체 수입니다. 아래 `source.mode=prefix`의 `COUNT(*)`는
[Parquet 데이터 행 수](/kr/dbms/files/read/remote-read/s3/#s3-parquet-prefix)입니다.

```sql
SELECT * FROM '@SYS.LAKE/2026/12/' ORDER BY RELATIVE_PATH LIMIT 20;

SELECT COUNT(*) FROM READ('@SYS.LAKE/2026/12/',
                          'format=parquet', 'source.mode=prefix');
```

S3 반출에는 HTTPS, 쓰기 가능한 프로필, 조건부 신규 생성을 지원하는 저장소가 필요합니다. [S3 직접 반출](/kr/dbms/files/export/s3/)에서 허용하는
`MODE REPLACE`와 `target.s3.profile` 변경은 STAGE 출력에서 사용할 수 없습니다.

## HTTP(S) · FTP(S) · TFTP {#remote}

원격 기준 주소는 `/`로 끝냅니다. 로그인 정보, 쿼리 문자열, `#` 뒤의 조각 식별자는 포함할 수 없습니다. 파일 이름을 알고 있을 때만 직접 경로를 지정해 조회합니다.

```sql
CREATE STAGE FEED LOCATION 'https://files.example.com/plc/';
SELECT * FROM READ('@SYS.FEED/part-01.csv', 'header=true') LIMIT 5;
```

이 예제에서 `SELECT * FROM '@SYS.FEED/'`는 `UNSUPPORTED_OPERATION`을 반환합니다. HTTPS PUT으로 파일을 보내려면
[HTTPS 직접 반출](/kr/dbms/files/export/https/)의 권한과 접속 설정을 확인하세요.

[FTP 계열의 연결 방식](/kr/dbms/files/read/remote-read/ftp-tftp/) · [등록 해제](/kr/dbms/stage/manage/#move)

## 파일 관리 지원 범위 {#changes}

| 저장소 | ALTER STAGE 파일 작업 |
|---|---|
| Local / NAS | 7개 명령. 대상 부모가 필요합니다. 같은 파일시스템에서는 원자적 이름 변경을 우선합니다. |
| S3 | 키 접두어와 `/`로 구분합니다. 빈 폴더는 이름이 `/`로 끝나는 0바이트 객체입니다. |
| HTTP(S), FTP(S), TFTP | 지정한 단일 파일을 COPY FILE의 원본으로만 사용합니다. |

S3에서 `old/`를 복사해도 `old2/`는 포함되지 않습니다. 파일과 폴더를 구분할 수 없거나 필요한 조건부 작업을 지원하지 않으면 변경이 거부될 수 있습니다. [이동 후 원본이 남은 경우](/kr/dbms/stage/operations/#partial)

## PUT / GET {#transfer}

실제 원격 저장소에는 DB 서버가 연결합니다. PC에 NAS를 마운트하거나 S3 키를 저장할 필요가 없습니다. External의 기본 모드는 READ ONLY입니다.

| STAGE | PUT | GET |
|---|---|---|
| `@~` | 본인 | 본인 |
| Internal / Local / NAS | READ WRITE + WRITE | READ |
| S3 / MinIO | READ WRITE + WRITE | READ |
| HTTP(S) / FTP(S) / TFTP | — | READ |

서버 로컬·NAS·개인·Internal은 상위 폴더를 먼저 만듭니다. S3는 키 접두어를 사용합니다. 아래는 SYS가 미리 준비한 서버 프로필로 등록하는 예입니다. HTTPS와 조건부 생성, 객체 읽기·쓰기 권한이 필요합니다. 목록에는 별도 목록 권한도 필요합니다.

```sql
CREATE STAGE S3_DATA LOCATION 's3://factory-data/production/'
    PROFILE 'factory-writer' READ WRITE;
GRANT READ, WRITE ON STAGE S3_DATA TO ALICE;
```

ALICE가 machsql에서 실행합니다. 전체 키는 `production/2026/sensor.csv`입니다. S3 PUT은 파일당 16 MiB씩 최대 10,000파트(156.25 GiB)입니다.

```text
PUT ./sensor.csv @SYS.S3_DATA/2026/sensor.csv;
GET @SYS.S3_DATA/2026/sensor.csv ./s3-copy.csv;
```

읽기 전용 원격 프로토콜은 목록을 탐색할 수 없으므로 알려진 파일 경로를 지정합니다. FEED에 READ를 부여받은 계정에서 실행하세요.

```text
GET @SYS.FEED/part-01.csv ./web-copy.csv;
```

## S3 · BACKUP {#backup-destination}

[온라인 S3 백업](/kr/dbms/backup/stage/)에서 External STAGE를 목적지로 쓸 수 있습니다. 개인·Internal·로컬 경로에는 적용되지 않습니다. 백업 저장소 안의 파일을 ALTER STAGE로 삭제하지 마세요. [시점 삭제](/kr/dbms/backup/cleanup/)
