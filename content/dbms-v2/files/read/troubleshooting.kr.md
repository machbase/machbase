---
type: dbms-v2
title: 파일 조회 · 문제 해결과 지원 범위
weight: 110
toc: true
original: /kr/dbms/dfq/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

오류 이름과 발생 단계, 파일, target, row를 함께 확인합니다. 오류를 무조건 skip하거나
타입을 VARCHAR로 바꿔 성공시키기 전에 원래 데이터 의미를 확인합니다.

| 증상과 오류 | 확인과 해결 |
|---|---|
| ACCESS_DENIED | 실행 사용자와 catalog의 디렉터리 또는 원격 endpoint 권한 확인 |
| IO_ERROR | 서버 OS 권한, 서버 경로, 일반 파일 여부 확인 |
| UNSUPPORTED_FORMAT | 실제 형식과 reader 지원 확인. format을 명시해 진단 |
| UNSUPPORTED_ENCODING | 원본 인코딩 확인. UTF-32 BOM 등은 지원하지 않으므로 변환해 적재 |
| INVALID_OPTION | 옵션 철자, 대소문자, 허용 모드, 값, 중복 확인 |
| OPTION_CONFLICT | 위치형/source/sources 혼합, profile 고정 옵션과 중복 확인 |
| UNKNOWN_TARGET | `mode=list`가 반환한 target 이름을 그대로 사용했는지 확인 |
| ROW_NOT_FOUND | `row`가 가리키는 부모 행이 있는지 확인. WHERE나 정렬 후 번호가 아님 |
| SCHEMA_UNAVAILABLE | 빈 입력, 부족한 표본, 대상 선택 확인. 명시 스키마 또는 표본 보완 |
| SCHEMA_CHANGED / SCHEMA_MISMATCH | 구조와 여러 파일의 타입 및 선택 대상을 확인하고 새 prepare |
| NATIVE_VALUE_UNREPRESENTABLE | NULL 예약값, 길이, dtype, NUL 등 native 표현 경계 확인 |
| FIELD_NOT_FOUND / MISSING_VALUE | 원래 경로와 출력 별칭, 없는 필드와 배열 위치 확인 |
| CORRUPT_DATA | 원본 framing, 압축, CRC, 포맷 구조 확인. 손상은 정상 빈 결과 아님 |
| LIMIT_EXCEEDED | 레코드, 컬럼, 해제, 작업 예산 확인. 청크와 선택 필드 활용 |
| SOURCE_CHANGED / MAPPING_CHANGED | 재조회 token과 실제 원본 및 해석 설정 확인 |
| SNAPSHOT_UNAVAILABLE | 서버, DB, context와 source 주소의 수명, 권한 확인 |
| CANCELED | 쿼리 취소나 연결 종료로 중단됨. 부분 결과를 성공으로 처리하지 않음 |

각 코드의 의미는 [READ 오류 코드](/kr/dbms-v2/reference/error-codes/#read-error-codes)에
정리되어 있습니다.

## MCAP 메시지 수와 본문 오류 {#mcap-decode-errors}

**메시지 수만으로 모든 본문이 정상인지 판단할 수 없습니다.** [집계 실습](/kr/dbms-v2/files/read/formats/mcap/#count-messages)의 `invalid-length.mcap`에는 실제 배열이 4바이트인데 길이가 8로 기록된 메시지가 하나 있습니다. 각 문장을 따로 실행합니다.

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| 설정 | 이 파일의 결과 |
|---|---|
| 생략 | `CORRUPT_DATA` |
| `decode=auto` | 1 |
| `decode=none` | 1 |

기본 조회는 CDR의 배열 범위를 확인합니다. `decode=auto`는 공통 메시지 행에 해석 상태를 제공하고, `decode=none`은 본문을 해석하지 않습니다. 본문을
사용하려면 필요한 필드를 직접 조회해 결과와 오류를 확인하세요.

이 차이는 본문 오류에 해당합니다. 컨테이너, CRC 또는 메시지 인덱스가 손상되면 원본 파일을 점검하세요. 실습을 마치면 정상 `frame.mcap`을 다시 조회해 201을
확인합니다.

[06-errors.sql](/assets/dbms-9.0/dfq/mcap-count/06-errors.sql)

## BINARY 조회와 이미지 파일 문제 해결 {#binary-errors}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 `06-errors.sql`은 한 문장씩 실행합니다. 두 문장 모두 `ERR-02848`을 반환합니다. 첫 문장은 Parquet
LIST 전체를 요청합니다. 둘째 문장은 두 번째 메시지의 원소 4,000개가 상한 16을 초과합니다.

```sql
SELECT items
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.items=BINARY'
);

SELECT d
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]'
)
LIMIT 2;
```

| 현상 | 확인할 내용 |
|---|---|
| `NATIVE_VALUE_UNREPRESENTABLE` | 독립적으로 바이트를 복원할 수 있는 하위 필드를 선택하거나 타입 지정을 생략합니다. |
| `LIMIT_EXCEEDED` | 예제는 `DOUBLE[4000]`으로 변경합니다. BINARY는 [값 크기와 리더 한도](/kr/dbms-v2/files/read/operations/#binary-size)를 확인합니다. |
| JPEG·PNG가 열리지 않음 | [SDK](/kr/dbms-v2/files/read/clients/#save-images)로 `data` 바이트만 저장합니다. CDR 헤더나 16진수 문자열이 포함됐는지 확인합니다. |
| 첨부 파일이 없음 | [카메라 토픽](/kr/dbms-v2/files/read/formats/mcap/#mcap-images)도 확인합니다. |
| `sensor_msgs/msg/Image` | 원시 픽셀입니다. `width`, `height`, `encoding`, `step`으로 행과 색상 채널을 해석합니다. |
| 동영상이 재생되지 않음 | H.264 메시지라면 프레임 순서와 코덱, 컨테이너를 확인합니다. |
| 일부만 수신됨 | SDK 수신 길이와 `LENGTH`, 첨부의 `SIZE`를 비교합니다. CDR 길이가 잘못된 경우 원본을 검사합니다. |

## 여러 파일 중 하나가 실패할 때 {#multi-errors}

`source[2]`는 입력 목록의 두 번째 파일입니다. [실습 환경](/kr/dbms-v2/files/read/remote-read/#multi-lab)의 `multi-errors.sql`에서 다음 세 문장을 각각 실행해 보세요.

```sql
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| 오류 | 원인과 조치 |
|---|---|
| `UNSUPPORTED_FORMAT` · `source[2] format parquet is incompatible with csv` | CSV와 Parquet를 [각각 읽고 UNION ALL로 결합](/kr/dbms-v2/files/read/remote-read/#https-union)합니다. |
| `UNSUPPORTED_FORMAT` · `source[2] format unknown or ambiguous` | 두 번째 객체의 내용을 확인합니다. 모두 같은 형식임을 확인한 경우에만 `format=`을 지정합니다. |
| `CORRUPT_DATA` | `format=parquet`는 파일을 변환하지 않습니다. 손상된 두 번째 객체를 교체합니다. |

`INVALID_OPTION`이면 서로 다른 URI 방식이나 중복 경로가 있는지, `OPTION_CONFLICT`이면 `sources=`를 중복 지정했는지 확인합니다. `SCHEMA_UNAVAILABLE`이면 [포맷별 결합 규칙](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 확인합니다.

`ACCESS_DENIED`이면 [각 주소와 인증 정보의 권한](/kr/dbms-v2/files/read/operations/#list-privileges)을, `IO_ERROR`와 HTTP 404가 함께 나오면 해당 경로에 파일이 있는지 확인합니다. 파일 하나씩 같은 옵션으로 다시 읽으면 원인을 좁힐 수 있습니다.

## 지원표

| 포맷 | 주요 대상 | 배열과 중첩 | 핵심 제약 |
|---|---|---|---|
| CSV/TSV | rows | 문자열 셀을 자동 구조화하지 않음 | 인코딩, 타입, 레코드 예산 |
| JSON/JSONL | rows/document | 객체와 배열 | records와 물리 줄 및 부모 행 구분 |
| Parquet | rows | STRUCT/LIST/MAP | 여러 파일은 동일 선언 스키마 |
| NPY/NPZ | rows / 배열 | dtype과 shape | 첫 축 행, NPZ member 선택 |
| MCAP | messages/topics/schemas/attachments/metadata | 지원되는 payload 해석 | 모든 메시지 codec과 센서 타입을 의미하지 않음 |
| HDF5 | dataset/group | dtype, shape, compound | 외부 링크, VDS, plugin 제외 |
| LeRobot | steps/episodes/tasks/media | 배열과 미디어 참조 | v2.1/v3.0 root 하나, 미디어 디코딩 제외 |

DFQ는 Standard Edition 기능입니다. Cluster의 분산 파일 읽기를 의미하지 않습니다.
지원 reader와 옵션은 해당 서버 빌드의 HELP, inspect, capability 및 포맷별 설명으로 확인합니다.
Arrow 라이브러리가 포함되어 있다고 독립 Arrow 파일 reader가 제공되는 것은 아닙니다.
YAML, ROS bag, Zarr 등 예정, 관련 형식을 지원 목록에 추가하지 않습니다.

on_error=skip은 일부 reader의 완전한 레코드 오류 복구에만 사용합니다. Parquet와 LeRobot은
skip을 허용하지 않으며 I/O, 자원, 취소, 경계를 복구할 수 없는 손상은 쿼리를 중단합니다.

[포맷별 상세 사용법](/kr/dbms-v2/files/read/formats/)의 오류 예제를 정상 실행 파일과 분리해 사용합니다.

## 실행 환경

Standard 배포판의 Linux x86-64와 ARM64, macOS x86-64와 ARM64, Windows UCRT64 환경에서
지원 reader가 포함된 패키지를 사용합니다. Parquet, LeRobot, HDF5는 해당 reader가 활성화된
패키지가 필요합니다. Cluster에서 같은 파일과 분산 실행 지원을 가정하지 마십시오.
Windows는 드라이브가 있는 서버 절대 경로를 사용합니다. 포맷별 codec, plugin, 미디어
지원 범위는 플랫폼 이름만으로 확대되지 않습니다.

Linux의 Parquet 배포는 glibc 2.17 이상, HDF5 배포는 glibc 2.27 이상을 대상으로 합니다.
macOS의 해당 reader 배포는 11.0 이상을 대상으로 합니다. 실제 설치 패키지의 reader 포함
여부를 확인합니다.

## 원격 READ 오류 해결 {#remote-read-errors}

| 증상 | 확인과 조치 |
|---|---|
| `INVALID_OPTION` 또는 옵션 충돌 | 주소 스킴, `source=` 표기, 프로토콜별 옵션을 확인합니다. 예를 들어 `ftps://`에서 `source.ftp.tls=none`을 제거합니다. |
| `ACCESS_DENIED` | 실행 사용자의 실제 스킴, 호스트, 포트와 자격증명 출처를 확인합니다. S3 변환 주소, VIEW 실행자, redirect 목적지와 최근 REVOKE도 확인합니다. |
| AWS 리전, 프로필, 키 부족 또는 .netrc 설정 오류 | 서버의 파일, 환경변수와 키 쌍, 임시 토큰, 대상 FTP 호스트의 machine 항목을 확인합니다. 다른 출처의 키를 섞으면 안 됩니다. |
| HTTP 403 또는 사전 서명 만료 | 접근 권한, 서명 리전, 서버 시각을 확인하고 만료 시 새 URL을 발급받습니다. |
| HTTP 404 | 파일 경로, 버킷과 객체 키, percent-encoding과 실제 endpoint를 확인합니다. |
| HTTPS와 FTPS 인증서 오류 | 신뢰 CA 및 서버 인증서의 이름과 유효 기간을 확인합니다. |
| `SOURCE_CHANGED` | 기대 SHA-256과 원격 원본이 같은지 확인합니다. 새 원본을 읽어야 한다면 재탐색한 revision으로 실행합니다. |
| `LIMIT_EXCEEDED` 또는 `IO_ERROR` | 원본 파일 전체 크기, SQL 문당 한도와 DBS_PATH의 쓰기 권한 및 여유 공간을 확인합니다. 전송 중단과 불완전한 응답도 점검합니다. |

실습 서비스가 생성한 `/tmp/dfq-read-lab/sql/errors.sql`은 대상이 없는 파일,
잘못된 TLS 옵션과 CA 파일, revision 불일치와 잘못된 S3 옵션을 비교합니다.
정상 조회를 먼저 확인하고 오류 SQL은 문장별로 실행합니다.

## DFE · COPY

READ 입력은 10종, COPY 출력은 8종입니다. MCAP과 LeRobot은 입력 전용입니다.

[문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/)

## 거부된 행 수정 {#load-errors}

[12.13](/kr/dbms-v2/ingestion/validate-load/) · [V$INSERT_ERRORS](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors)

파일은 SOURCE와 START_LINE으로 찾습니다.
한 레코드가 여러 줄에 걸칠 수 있습니다.
조인·정렬·집계 후 원본 위치를 알 수 없다면 SELECT_ROW와 키를 확인하세요.

| REASON | 조치 |
|---|---|
| EMPTY_UNSUPPORTED | 신규 TRANSACTION 사용 또는 결측값 변환 |
| NOT_NULL_VIOLATION | 필수값과 NULL 옵션 확인 |
| INVALID_NUMBER, OUT_OF_RANGE | 숫자 형식, 범위와 예약값 확인 |
| VALUE_TOO_LONG | UTF-8 바이트 길이 확인. 오류 수집 시 잘라 넣지 않고 거부 |
| COLUMN_COUNT_MISMATCH | 구분자, 인용부호, 누락 필드 확인 |
| INVALID_DATETIME, INVALID_IP, INVALID_JSON | 날짜, IP, JSON 형식 수정 |
| DUPLICATE_KEY | TARGET은 기존 키, INPUT은 먼저 통과한 입력 키 |
| TAG_LIMIT_VIOLATION, TAG_NOT_FOUND | 상하한과 등록 조건 확인 |

```sql
SELECT SELECT_ROW, COLUMN_NAME, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
WHERE REASON = 'DUPLICATE_KEY'
ORDER BY ERROR_NO;
```

입력 중복 검사는 통과한 키를 메모리에 유지합니다. `MAX_QPX_MEM`을 확인하고 파일을 나누면 파일 간 중복도 별도로 확인하세요.
