---
type: dbms
title: "STAGE · 화일 위치와 권한 관리"
weight: 234
toc: true
description: "STAGE를 등록·변경·삭제하고 파일을 찾거나 사용자 권한을 부여·회수하는 SQL 문법을 확인합니다."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

관리 명령에는 `SYS.PLC_DATA`처럼 객체 이름을 씁니다. 파일을 열 때는 `'@SYS.PLC_DATA/part-01.csv'`처럼 `@`와 상대 경로를 포함한 SQL
문자열을 씁니다. [센서 CSV 실습](/kr/dbms/files/stage/quick-start/)에서 실행 순서와 결과를 확인하세요.

| 작업 | 명령 | 실행 계정 |
|---|---|---|
| 등록·모드 변경 | [CREATE](#create) · [ALTER SET](#alter) | SYS |
| 소유한 객체 관리 | [ALTER RENAME](#alter) · [DROP](#drop) · [GRANT](#grant) · [REVOKE](#revoke) | SYS 또는 소유자 |
| 등록 정보 확인 | [SHOW](#show) · [DESC](#desc) | 해당 계정의 공개 범위 |
| 파일 목록 조회 | [LIST](#list) | READ 권한 필요 |

이 페이지의 예제는 명령별로 선택해서 실행하세요. `REPORTS`와 `ANALYST`는 실습에서 준비한 출력용 STAGE와 사용자입니다. `REVOKE`, `ALTER`,
`DROP`은 기존 설정을 바꿉니다.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| 항목 | 의미와 생략 시 동작 |
|---|---|---|
| `IF NOT EXISTS` | 같은 소유자의 동명 STAGE가 있으면 정의와 권한을 그대로 유지 |
| `[owner.]name` | 따옴표 없는 이름. 생성 시 소유자를 생략하면 SYS |
| `LOCATION` | 필수. 기존 절대 디렉터리, 로컬 file URI 또는 `/`로 끝나는 원격 기준 주소 |
| `PROFILE` | S3에 사용할 서버 프로필 이름. SQL에 접속 키를 넣지 않음 |
| `READ ONLY` · `READ WRITE` | 기본은 읽기 전용. 쓰기 지원은 [저장소](/kr/dbms/files/stage/storage/)에 따라 다름 |
| `COMMENT` | 용도 설명. 생략 가능 |

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

`OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE`, `COMMENT`를 반환합니다. 활성 여부는
[M$SYS_STAGES](/kr/dbms/reference/system-catalog/meta/#stages)에서 확인합니다.

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```sql
DESC STAGE SYS.PLC_DATA;
```

SHOW의 열에 `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME`, `MODIFIED_TIME`이 추가됩니다. 소유자를 생략하면 현재
사용자가 소유한 이름만 찾습니다.

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

`PREFIX`로 시작하는 상대 경로 중 `AFTER`보다 뒤에 오는 파일을 경로 순으로 최대 100개 반환합니다.
[저장소 지원 범위](/kr/dbms/files/stage/storage/)와 [페이지 이동 예제](/kr/dbms/files/stage/listing/#pages)를 확인하세요.

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS는 `READ WRITE` 모드여야 합니다. `READ ONLY`에서는 WRITE를 포함한 부여 문장 전체가 실패합니다.
[모드와 사용자 권한 비교](/kr/dbms/files/stage/privileges/#pause)

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST에게 따로 부여한 READ는 유지됩니다. 변경은 다음 실행 또는 새 파일 열기부터 적용됩니다.

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

`RENAME TO`에는 새 이름만 씁니다. 위치나 프로필을 바꾸려면 [새 STAGE로 전환](/kr/dbms/files/stage/manage/#move)하세요.

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

사용 중인 커서나 의존하는 뷰가 있으면 이름 변경과 등록 해제가 거부됩니다. [오류별 대처](/kr/dbms/files/stage/operations/#errors)
