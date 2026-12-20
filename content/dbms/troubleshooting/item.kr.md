---
type: dbms
title: 입력·적재 실패와 행 누락
weight: 30
toc: true
description: "입력 도구마다 파일을 읽는 위치와 실패 기록이 다릅니다. 이미 반영된 행을 확인하고 누락된 행만 다시 넣으세요."
aliases:
  - /dbms-9.0/troubleshooting/item/
---

{{< dbms_since >}}

| 실행한 작업 | 원본을 읽는 곳 | 먼저 확보할 자료 |
|---|---|---|
| `INSERT` 또는 APPEND | 애플리케이션 | [요청 오류와 반영 결과](#failure), 입력 순번, 배치 경계 |
| `machloader -i` | machloader를 실행한 호스트 | [실행 로그와 실패 행 파일](#failure-csv-import) |
| `VALIDATE COPY` 또는 `COPY FROM FILE` | DB 서버 | [같은 물리 연결의 진단 뷰](#check-insert) |
| `COPY TO FILE` | DB 서버에서 파일로 출력 | [대상 파일이나 원격 객체의 최종 상태](/kr/dbms/files/export/troubleshooting/) |

<a id="failure"></a>

## 입력이 실패할 때

클라이언트가 보고한 전체 오류, 대상 데이터베이스와 테이블, 입력 방식, 마지막 성공 행을 먼저
기록합니다. [오류 코드 사전](/kr/dbms/reference/error-codes/)에서 전체 메시지와 코드를 대조합니다.
아래 `target_table`은 실제 테이블 이름으로 바꾸세요. `DESC`는 machsql 명령입니다.

```sql
DESC target_table;
SELECT NAME, TYPE, COLCOUNT
  FROM M$SYS_TABLES
 WHERE NAME = 'TARGET_TABLE';
```

다음을 확인합니다.

- 입력 열 수, 순서, 타입과 NULL 허용 여부
- 현재 데이터베이스와 테이블 소유자
- 사용자 `CONNECT`와 테이블 `INSERT` 권한
- 시간 문자열 형식과 연결 시간대
- 파일 시스템 공간과 `V$STORAGE_USAGE`
- Append API의 반환값, 실패 행과 flush 결과

시간 역순 입력 가능 여부나 UPDATE/DELETE 조건은 테이블 타입에 따라 다르므로 해당 활용 장의
제약 문서를 확인합니다.

<a id="failure-csv-import"></a>

<a id="csv-import가-실패할-때"></a>

## machloader로 CSV 가져오기가 실패할 때

현재 배포본의 옵션은 `machloader -h`로 확인합니다. `-i`는 입력 모드이고 실제 파일은 `-d`로
지정합니다. 예제는 헤더가 없는 파일을 가정합니다. 첫 줄이 열 이름이면 `-H`도 사용합니다.
`MACH_SAMPLE_PASSWORD`에는 시험용 계정의 비밀번호가 설정되어 있어야 합니다.

```bash
machloader -h
machloader -s 127.0.0.1 -P 5656 -u app_user -p "$MACH_SAMPLE_PASSWORD" \
  -t target_table -i -d /data/input.csv \
  -b /data/input.bad -l /data/input.log
```

실패 시 다음 순서로 작은 파일부터 재현합니다.

1. machloader를 실행한 호스트에서 파일의 절대 경로와 읽기 권한을 확인합니다.
2. CSV 한 행의 열 수와 `DESC target_table` 결과를 비교합니다.
3. 인코딩 이름을 현재 도움말과 대조합니다. 배포본에서 확인되는 이름에는 `UTF8`, `MS949`,
   `KSC5601`, `EUCJP` 등이 있습니다.
4. 구분자와 인용 문자 옵션을 실제 파일과 맞춥니다.
5. 날짜 형식 옵션에는 대상 열 이름과 형식을 함께 지정합니다.
6. bad 파일의 첫 실패 행을 고친 뒤 별도 검증 테이블에 다시 적재합니다.

`-F` 구문의 정확한 형식과 loader 옵션은
[machloader 명령/옵션 사전](/kr/dbms/reference/command-line-tools/machloader/)을
사용하십시오. 일부 성공 뒤 재시도할 때는 이미 입력된 범위를 확인해 중복을 방지합니다.

## COPY 또는 INSERT SELECT가 일부 행만 넣었을 때 {#check-insert}

`FROM FILE '@SYS.PLC_DATA/…'`에서 파일을 열기 전에 거부됐다면 [STAGE의 활성 상태와 READ](/kr/dbms/files/stage/operations/) 및 대상 테이블의 INSERT부터 확인합니다. 파일이 열렸다면 같은 연결에서 아래 결과를 확인하세요.

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 **검사·적재에 사용한 물리 연결**을 유지합니다. 연결을 풀에 반환하거나
다른 `VALIDATE` 또는 `ON ERROR IGNORE`를 실행하면 기존 오류 상세를 읽지 못할 수 있습니다.

1. [V$INSERT_RESULT](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)에서
   `EXECUTION_ID`, `TARGET_TABLE`, `EXECUTION_MODE`를 대조합니다. 기본 적재, `ON ERROR STOP`,
   실행 전 실패 뒤에는 앞선 검사 결과가 남을 수 있습니다.
2. [STATUS와 APPLY_STATUS](/kr/dbms/sql/syntax/validate/#apply)를 함께 봅니다.
   `NOT_APPLIED`는 검사로 끝난 경우입니다. `PENDING_COMMIT`은 아직 확정 전입니다.
   `PARTIAL` 또는 `UNKNOWN`이면 먼저 대상의 행과 키를 대조합니다.
3. `V$INSERT_ERROR_SUMMARY`에서 원인별 건수를 보고 `V$INSERT_ERRORS`의 `SOURCE`와
   `START_LINE`으로 원본을 찾습니다. 상세는 처음 1,000건까지이므로 전체 거부 건수는
   `V$INSERT_RESULT.REJECTED_ROWS`에서 확인합니다.
4. 입력 중복과 기존 키 충돌을 구분한 뒤 실제로 빠진 행만 고쳐 재검사합니다.
   [오류 원인별 조치](/kr/dbms/files/read/troubleshooting/#load-errors)에서 수정 기준을 확인하세요.

### 파일 5건 중 2건만 들어간 경우

{{< dbms-lab "validate" "검증만 한 결과와 정상 행을 먼저 저장한 결과 비교" >}}

실행 방식을 바꾸면서 같은 정상 2건이 언제 실제로 저장되는지 확인하세요.
`VALIDATE COPY`와 `COPY · 오류 수집`의 통과 건수는 같아도 삽입 건수는 각각 0과 2입니다.

[적재 전 검증과 오류 행 재처리](/kr/dbms/ingestion/validate-load/) 예제에서 ID의 숫자 변환이
1건 실패하면 대상으로 전달된 `SELECT_ROWS`는 4입니다. 그중 길이 초과와 ID 중복을 한 건씩
거부하면 정상 행은 2건입니다. 누락된 두 값만 고쳐 넣고 중복 행은 제외합니다.
대상의 ID가 1, 2, 3, 4인지 확인합니다. 원본의 5건을 그대로 다시 넣는 방법은 사용하지 않습니다.

### 빈 문자열 때문에 거부된 경우

`EMPTY_UNSUPPORTED`는 대상의 빈 값 저장 제약입니다. `NOT_NULL_VIOLATION`은 NULL 금지 열에
SQL NULL을 넣은 경우입니다. 업무상 빈 문자열과 결측값이 다르면 일괄 변환 전에
[빈 필드 저장 방식](/kr/dbms/files/read/formats/csv/#empty-load)을 먼저 선택하세요.

### 오류 값 자체가 필요할 때

기본 설정에서도 진단은 수집됩니다. 실제 입력값 확인이 꼭 필요하면 다음 검사 전에만
[미리보기](/kr/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)를 켭니다.
진단 결과를 확인한 뒤 연결을 풀에 돌려보내기 전에 초기화합니다.
