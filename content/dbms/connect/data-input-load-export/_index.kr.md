---
type: dbms
title: 앱에서 데이터 입력과 파일 반출
weight: 100
toc: true
description: 측정값이 프로그램·클라이언트 파일·서버 파일 중 어디에 있는지에 따라 입력 방식을 정하고 검증, 실제 저장, 반출 결과를 대조합니다.
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/data-input-load-export/
  - /dbms/application-integration/data-input-load-export/
  - /dbms-9.0/development-tools-integration/data-input-load-export/
  - /dbms-9.0/application-integration/data-input-load-export/
---

**데이터 입력**은 앱에서 만든 값이나 파일을 읽어 테이블에 행으로 남기는 과정입니다. **반출**은 필요한 행을 조회해
외부 프로그램이 읽을 수 있는 파일로 저장하는 과정입니다. 한쪽은 DB에 들어간 행을, 다른 쪽은 파일에 기록된 결과를
확인해야 합니다.

{{< dbms_since >}}

온도 기록을 파일에서 가져오거나 다른 시스템으로 보내려면 **파일을 여는 프로세스**부터 정하세요.
노트북에서 실행하는 `machsql`에 쓴 파일 경로를 서버가 직접 해석할 수 있어야 하는 경우가 있습니다.

{{< dbms-path "실패한 입력을 안전하게 재처리하는 순서" "원본 행 수 확인" "검사" "실제 입력" "성공과 실패 대조" "누락분만 재처리" >}}

| 현재 데이터 위치 | 첫 작업 |
|---|---|
| 센서 수집기 메모리 | [단일 SQL](#sql-insert) 또는 [연속 Append](#append) |
| PC의 원본 파일을 공유하거나 SQL로 분석 | [PUT → READ](/kr/dbms/stage/transfer/) 또는 [SDK 전송](/kr/dbms/connect/stage-transfer/) |
| 앱이나 운영자 PC의 CSV | [machloader](#import-machloader) 또는 [CSV 전용 도구](#import-csvimport) |
| DBMS가 직접 읽을 수 있는 파일 | [검사와 적재](#validate-file), [LOAD DATA INFILE](#load-data-infile) |
| 마크베이스 안의 조회 결과 | [파일로 내보내기](#export) |

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/) · [CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/)

실제 인수와 옵션은 [입력 안내](/kr/dbms/ingestion/)와 [명령행 도구](/kr/dbms/reference/command-line-tools/)를 확인하세요.

<a id="selection-input-method"></a>

## 입력 방식 선택

<a id="selection-input-method-table-types-type"></a>

| 방식 | 적합한 경우 | 주요 확인값 |
|------|-------------|-------------|
| 단건 INSERT | 소량 입력, 즉시 오류 확인 | 영향 행 수, generated ID |
| prepared 배치 | 같은 SQL의 반복 실행 | 항목별 결과와 실패 위치 |
| Append API | 지속적인 TAG와 LOG 대량 수집 | 서버 처리 응답, 성공과 실패 건수 |
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | 데이터 변경 없이 서버 파일이나 조회 결과 검사 | 반환된 검사 결과와 세션 진단 |
| `COPY ... FROM FILE`, `INSERT ... SELECT` | 서버 파일 또는 조회 결과 적재 | 실제 입력 건수와 거부 원인 |
| `LOAD DATA INFILE` | 서버가 읽을 수 있는 파일 적재 | 서버 파일 권한, 입력 건수 |
| `machloader`, `csvimport` | 클라이언트 파일 적재 | 로그와 오류 행 파일, 입력과 실패 건수 |

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

### 경로와 도구 비교

| 경로와 도구 | 실행 위치와 용도 |
|---|---|
| SDK Append | 애플리케이션이 지속적으로 여러 TAG와 LOG 행 전송 |
| SQL INSERT | 소량 입력과 일반 SQL 연동 |
| `LOAD DATA INFILE` | 서버가 읽을 수 있는 파일을 SQL로 적재 |
| `machloader` | 클라이언트 파일의 매핑, 로그, 오류 행 파일을 세밀하게 제어 |
| `csvimport`, `csvexport` | 단순 CSV 입출력 래퍼 |
| `tagmetaimport` | 신규 태그 메타데이터를 일괄 등록 |

`tagmetaimport`는 메타데이터를 삽입합니다. 측정값은 TAG에 별도로 입력합니다.
이미 등록된 이름은 중복 오류가 나므로, 기존 속성을 수정하려면 메타데이터 변경 SQL을 사용하세요.
[태그 이름 중복 진단](/kr/dbms/reference/command-line-tools/tagmetaimport/#동작-방식)을 확인하세요.

<a id="selection-input-method-selection-input-method-guide"></a>

원본 보존이 필요한 시계열과 이벤트는 TAG 또는 LOG에 넣습니다. 관계형 변경은 TRANSACTION,
작은 참조 데이터는 LOOKUP, 재생성 가능한 메모리 캐시는 VOLATILE을 사용합니다. 테이블
선택이 끝난 뒤 예상 건수, 지연 허용치, 재시도 단위, 중복 정책을 기준으로 입력 방식을
결정합니다.

<a id="sql"></a>
<a id="insert"></a>

## SQL INSERT

실습용 데이터베이스에서 새 LOG 테이블을 만듭니다. 같은 이름의 테이블이 있거나
생성 단계에서 실패하면 중단합니다. 다른 이름으로 바꾸려면 이후 SQL에도 똑같이 적용하세요.

```sql
CREATE LOG TABLE integration_insert_demo (
    event_time DATETIME,
    sensor_id  VARCHAR(32),
    value      DOUBLE
);
```

생성에 성공하면 다음 입력과 조회를 실행합니다.

```sql
INSERT INTO integration_insert_demo
VALUES (TO_DATE('2026-01-01 00:00:00'), 'TEMP-01', 25.3);

SELECT sensor_id, value
FROM integration_insert_demo;
```

`TEMP-01`과 `25.3`이 한 행에 표시됩니다. 결과 확인 후 이번에 직접 만든 테이블만 정리하세요.

```sql
DROP TABLE integration_insert_demo;
```

애플리케이션에서는 값을 prepared 매개변수로 바인딩하고 반환된 영향 행 수를 확인합니다.

<a id="append"></a>
<a id="sql-append"></a>

## Append API

Append는 각 SDK의 전용 API로 테이블을 열고 여러 행을 보낸 뒤 flush와 close하는 흐름입니다.
컬럼 순서와 타입을 대상 스키마에 맞추고, 일반 쿼리와 연결을 분리합니다. 전송 호출이 성공해도 모든 행이 저장됐다고 판단할 수 없습니다.
[JDBC](/kr/dbms/connect/jdbc/append-api/), [Python](/kr/dbms/connect/python/#append),
[Go](/kr/dbms/connect/go/#appender)의 예제처럼 종료 시 응답과 실제 저장 건수를 대조하세요.

Machbase DBMS 8.7.0에서는 Append Open 단계에서 입력할 컬럼이나 `ARRAY` 요소 대상을
선택할 수 있습니다. 행마다 다른 ARRAY 위치를 입력할 때는 SDK의 희소 ARRAY 객체를
사용합니다. 선택 기준, API와 검증 예제는
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를 참고하십시오.

## 서버 파일을 쓰기 전에 검사 {#validate-file}

{{< dbms_since "v9.0.0" >}}

같은 연결에서 [검증할 파일을 준비](/kr/dbms/ingestion/validate-load/#prepare)하고
[검사와 오류 행 확인](/kr/dbms/ingestion/validate-load/#validate)을 진행하세요.

| 호출 | 데이터 변경 | 결과 읽기 |
|---|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | 없음 | 검사 결과 한 행을 읽습니다. |
| `COPY ... FROM FILE`, `INSERT ... SELECT` | 있음 | 실행 결과를 확인합니다. 오류를 수집했다면 같은 세션에서 진단을 읽습니다. |
| `COPY ... TO FILE` | 파일 출력 | 완료 상태와 출력 파일을 확인합니다. 출력 데이터를 SELECT 결과처럼 읽지 않습니다. |

다섯 행 중 하나의 숫자가 잘못됐고, 한 행은 열 길이를 초과하고, 한 행은 같은 키를 다시 쓴다면
검사에서 정상 2건과 거부 3건, 입력 0건이 나옵니다. 실제로 두 행을 먼저 저장하려면
[부분 적재](/kr/dbms/ingestion/validate-load/#load)처럼 읽기 오류와 대상 행 오류의 처리를 각각 결정하세요.
`on_error=skip`과 `ON ERROR IGNORE`의 적용 단계가 다릅니다.

다른 연결로 바꾸기 전에 `V$INSERT_RESULT`, `V$INSERT_ERRORS`, `V$INSERT_ERROR_SUMMARY`를
확인하세요. 다음 검사나 오류 수집 작업에서 직전 내역이 교체될 수 있습니다.
[SDK에서 결과 읽기](/kr/dbms/files/read/clients/#validate-client)를 참고하세요.

<a id="sql-load-data-infile"></a>

## LOAD DATA INFILE

`LOAD DATA INFILE`은 서버가 접근할 수 있는 파일을 SQL로 적재합니다. 파일 경로는 서버
프로세스 관점에서 해석되므로 다음을 확인합니다.

- 서버 호스트에 파일이 존재하는지
- 서버 프로세스 계정이 파일을 읽을 수 있는지
- 구분자, 인용 문자, 인코딩, 날짜 형식이 원본과 일치하는지
- 실패 행을 식별할 로그와 오류 행 파일을 어디에 남길지

구문과 지원 옵션은
[LOAD DATA INFILE](/kr/dbms/sql/syntax/load-data-infile-syntax/)을
참고하십시오.

<a id="file"></a>
<a id="file-csv"></a>
<a id="file-file-csv"></a>

## CSV 파일 준비

아래 파일 도구는 [공통 연결 환경](/kr/dbms/connect/#공통-연결-정보)의 네 변수를 설정한
터미널에서 실행합니다. `SENSOR_LOG`는 대상 테이블명입니다. `/data`는 도구를 실행하는
컴퓨터의 경로로 바꾸세요. `-p` 인자는 운영체제의 프로세스 목록에 표시될 수 있으므로
인증 정보가 노출되지 않는 실습 환경에서만 사용하세요.

첫 행을 헤더로 사용할지 결정하고, 모든 행에서 컬럼 수와 순서를 일정하게 유지합니다.
NULL, 빈 문자열, 구분자가 포함된 문자열, 줄바꿈, DATETIME 형식을 표본 파일로 먼저
검증합니다. 대량 파일은 전체 실행 전에 작은 표본으로 테이블 스키마와 변환 규칙을 확인합니다.

<a id="import-machloader"></a>
<a id="file-import-machloader"></a>

## machloader로 가져오기

다음 예제는 헤더가 없는 파일을 읽습니다. 기존 대상 테이블과 CSV의 열 순서가 일치해야 합니다.

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -i -t SENSOR_LOG -d /data/sensor.csv \
  -l /data/sensor.log -b /data/sensor.bad
```

헤더가 있으면 `-H`, 구분자가 쉼표가 아니면 `-D`, 날짜 형식이 다르면 `-F`를
명시합니다. 전체 옵션은
[machloader](/kr/dbms/reference/command-line-tools/machloader/)를 참고하십시오.

<a id="import-csvimport"></a>
<a id="file-import-csvimport"></a>

## csvimport로 가져오기

`csvimport`는 machloader의 자주 쓰는 CSV 옵션을 간소화한 도구입니다.
아래 예제는 헤더가 있는 파일을 읽습니다. `-H`는 첫 행을 건너뜁니다. 열 이름으로 입력 순서를
재배치하지 않습니다. 이미 위에서 불러온 파일을 다시 넣으면 같은 행이 중복될 수 있습니다.

```bash
"$MACHBASE_HOME/bin/csvimport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor.csv -H \
  -l /data/sensor.log -b /data/sensor.bad
```

`-C` 자동 생성은 모든 컬럼을 의도한 업무 타입으로 만들지 않을 수 있습니다. 운영 적재는
테이블을 명시적으로 생성하고 스키마를 확인한 뒤 실행합니다.

<a id="export"></a>

## 반출 방식 선택

| 방식 | 적합한 경우 |
|------|-------------|
| [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/) (9.0.0) | SELECT 결과를 로컬 파일, S3 객체 또는 HTTPS 업로드 하나로 저장할 때 COPY를 사용합니다. |
| `SAVE DATA INTO` | SQL 조건과 조회 컬럼 선택으로 서버 파일 생성 |
| `machloader -o` | 테이블 단위 반출과 상세 옵션 사용 |
| `csvexport` | 단순 CSV 반출 |
| SDK SELECT | 애플리케이션이 행을 변환하고 전송해야 하는 경우 |

<a id="export-ownership"></a>
<a id="export-export-ownership"></a>

## 파일 소유권과 경로

`SAVE DATA INTO`의 경로와 파일 권한은 서버 프로세스 기준입니다. machloader와 csvexport가
만드는 파일은 도구를 실행한 OS 사용자 기준입니다. 상대 경로를 피하고, 기존 파일 덮어쓰기
정책과 사용 가능한 디스크 공간을 먼저 확인합니다.

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

서버가 SELECT 결과를 파일 하나로 저장합니다. READ를 사용하면 파일을 변환할 수 있고 테이블도 직접 조회할 수 있습니다. 로컬 출력에는 실행마다 새 서버 경로를 사용합니다.

[DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/) · [테이블 데이터 추출과 분석 결과 저장](/kr/dbms/files/export/table-export/) · [애플리케이션에서 COPY 실행하기](/kr/dbms/files/export/clients/)

<a id="export-sql-save-data-into"></a>
<a id="export-export-sql-save-data-into"></a>

## SAVE DATA INTO

SQL 조건으로 결과를 반출할 때 사용합니다. 운영 경로에서 실행하기 전에 작은 결과와 별도
검증 경로로 파일 생성, 인코딩, 헤더를 확인합니다. 전체 구문은
[SAVE DATA INTO](/kr/dbms/sql/syntax/save-data-into-syntax/)를
참고하십시오.

<a id="export-machloader"></a>
<a id="export-export-machloader"></a>

## machloader로 내보내기

`-o`로 반출 방향을 지정합니다. 이 예제와 다음 `csvexport` 예제 중 하나를 선택하세요.
기존 파일을 덮어쓰지 않도록 새 경로를 지정하고 디렉터리의 쓰기 권한을 확인합니다.

```bash
"$MACHBASE_HOME/bin/machloader" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -o -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

<a id="export-csvexport"></a>
<a id="export-export-csvexport"></a>

## csvexport로 내보내기

```bash
"$MACHBASE_HOME/bin/csvexport" \
  -s "$MACH_HOST" -P "$MACH_PORT" -u "$MACH_USER" -p "$MACHBASE_PASSWORD" \
  -t SENSOR_LOG -d /data/sensor-export.csv -H \
  -l /data/sensor-export.log
```

두 반출 예제에서 `-H`는 첫 행에 열 이름을 기록합니다.
요약 건수는 헤더를 제외한 데이터 행 수와 비교하세요.
[CSV 가져오기와 내보내기](/kr/dbms/reference/command-line-tools/csvimport-csvexport/)에 실제 파일의 예가 있습니다.

<a id="error-handling"></a>
<a id="batch"></a>
<a id="error-handling-batch"></a>

## Batch 처리

- 배치 크기는 행 크기와 지연 요구사항을 기준으로 부하 테스트합니다.
- 각 배치의 소스 오프셋과 대상 성공 건수를 기록합니다.
- 부분 실패 시 전체 재실행보다 실패 행만 분리해 재처리합니다.
- 같은 행을 재전송해도 안전하도록 업무 키와 중복 정책을 정의합니다.

<a id="error-handling-bulk"></a>
<a id="error-handling-error-handling-bulk"></a>

## 대량 입력 오류 처리

1. 도구 종료 코드와 요약 건수를 확인합니다.
2. 로그에서 서버 오류 코드와 최초 실패 원인을 확인합니다.
3. 오류 행 파일의 컬럼 수, 타입, NULL, 날짜 형식, 인코딩을 원본과 비교합니다.
4. 수정한 소량 파일로 재검증한 뒤 실패 행만 다시 입력합니다.
5. 대상 테이블의 최종 건수와 시간 범위, 표본 행을 확인합니다.

자격 증명과 원문 민감 데이터가 로그 및 오류 행 파일에 남을 수 있으므로 접근 권한과 보존 기간을
설정합니다.

## Native 4.0.5와 APPEND

{{< dbms_since "v9.0.0" >}}

9.0 서버와 SDK는 가변 길이 ARRAY와 대형 ARRAY 메타데이터를 사용합니다. SQLCLI APPEND의 mBoolean은 0 또는 1, mDateOnly는
2000-01-01 기준 일수, mTimeNanos는 자정 이후 나노초입니다.

[SDK 지원 범위](/kr/dbms/connect/sdk-support-scope/)

## ISO 날짜 입력과 범위 조회 {#append90}

{{< dbms_since "v9.0.0" >}}

명시적 시차가 우선합니다. 아래 조회는 끝 시각을 제외하여 첫 행만 남깁니다. 나노초 값은 `1714978800123456789`입니다.

```sql
CREATE LOG TABLE MB90_iso_readings (sensor VARCHAR(20), tm DATETIME, value DOUBLE);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06T07:00:00.123456789Z', 20.5);
INSERT INTO MB90_iso_readings VALUES ('a', '2024-05-06 16:00:01+09:00', 21.0);
SELECT sensor, TO_TIMESTAMP(tm) AS ns, value
  FROM MB90_iso_readings
 WHERE sensor = 'a'
   AND tm >= '2024-05-06T07:00:00Z'
   AND tm <  '2024-05-06T07:00:01Z';
```

Python의 열린 연결 `conn`에서 같은 형식을 APPEND에 전달할 수 있습니다.

```python
conn.append("MB90_ISO_READINGS", [
    ("b", "2024-05-06T07:00:00.123456789Z", 22.0),
    ("b", "2024-05-06T16:00:01+09:00", 23.0),
])
```

| SDK | DATETIME |
|---|---|
| SQLCLI / ODBC | `SQL_APPEND_DATETIME_STRING`, `mDateStr`, `mFormatStr = "YYYY-MM-DD HH24:MI:SS"` |
| JDBC | APPEND, String |
| Node.js | `appendOpen`, `appendBatch`, `{ name: 'TM', type: 'datetime' }` |
| .NET | `AppendData`, String |

APPEND가 클라이언트에서 먼저 변환할 수 있어 서버와 SDK를 함께 갱신합니다. 구버전 서버에는 시차를 명시하고 .NET의 밀리초 절삭 옵션은 끕니다. 과거 관측은 도착 순서를
유지하는 `_ARRIVAL_TIME`과 별개로 DATETIME 컬럼에 저장합니다.

해당 날짜 실습에서 직접 만든 테이블만 정리하세요.

```sql
DROP TABLE MB90_iso_readings;
```
