---
type: dbms
title: "소유자와 접근 권한"
weight: 50
toc: true
description: "READ ONLY와 READ WRITE가 허용하는 작업, 계정별 권한과 저장소 권한을 구분합니다."
nextstep: stage/file-actions
aliases:
  - /dbms/files/stage/privileges/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

보고서를 만들 수는 있는데 다시 열 수 없다면 먼저 `DESC STAGE SYS.REPORTS`를 실행하세요. `CAN_WRITE=1`이고 `CAN_READ=0`이면 새 파일은
생성할 수 있지만 그 파일을 읽거나 목록을 볼 수 없습니다.

## 관리 권한 {#roles}

| 작업 | Internal | External |
|---|---|---|
| 생성 | 일반 사용자 본인 소유 | SYS만 가능 |
| SET READ ONLY / READ WRITE | SYS 또는 소유자 | SYS |
| 이름 변경, 권한 부여·회수, 삭제 | SYS 또는 소유자 | SYS 또는 소유자 |

개인 공간은 공유할 수 없습니다. 이름 있는 STAGE의 권한은 모든 논리 DB에 적용됩니다. 계정을 삭제하기 전에 소유한 STAGE를 정리하고 개인 폴더를 비우세요.

## 작업에 필요한 권한 {#actions}

| 작업 | STAGE 권한 | 추가 조건 |
|---|---|---|
| [SELECT](/kr/dbms/stage/listing/#browse) | READ | 저장소에서 목록 조회 허용 |
| PUT | WRITE | READ WRITE 모드. 이미 있는 파일은 교체하지 않음 |
| GET | READ | PC 대상 폴더에 쓰기 권한 필요 |
| `READ()`, 스키마 확인 | READ | 원본 읽기 가능 |
| `VALIDATE COPY`, `COPY … FROM FILE` | READ | 대상 테이블의 INSERT |
| `COPY … TO FILE` | WRITE | READ WRITE 모드, 입력 조회 권한과 저장소 쓰기 권한 |

직접 경로나 URI에는
[DIRECTORY·ENDPOINT 권한](/kr/dbms/reference/support-scope-constraints/privileges/#file-actions)을
적용합니다. `READ ON STAGE`로는 물리 경로를 직접 읽을 수 없습니다. 반대로 `COPY ON DIRECTORY`를 받아도 `@SYS.REPORTS/…`에 쓸 권한이
생기지 않습니다.

## 파일 변경에 필요한 권한 {#changes}

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

| 작업 | 원본 또는 작업 위치 | 대상 |
|---|---|---|
| COPY FILE / DIRECTORY | READ | WRITE |
| `file://` → STAGE | DIRECTORY READ | WRITE |
| STAGE → `file://` | READ | DIRECTORY COPY |
| RENAME FILE / DIRECTORY | READ + WRITE | WRITE |
| DROP FILE | WRITE | — |
| ADD DIRECTORY / DROP DIRECTORY RESTRICT | WRITE | — |
| DROP DIRECTORY CASCADE | READ + WRITE | — |

같은 STAGE에서 복사하려면 두 열을 합쳐 READ와 WRITE가 모두 필요합니다. WRITE만 받은 B는 아래 첫 문장을 실행할 수 있지만 두 번째 문장은 READ가 없어 실패합니다. 각 예제는 별개이며 테스트용 파일만 지정하세요.

```sql
ALTER STAGE SYS.DATA DROP FILE 'scratch.csv';
ALTER STAGE SYS.DATA RENAME FILE 'draft.csv' TO 'final.csv';
```

`READ ONLY`에서는 SYS와 소유자도 변경할 수 없습니다. 저장소 자체의 권한도 필요합니다.

## 전체 쓰기 일시 중지와 개별 회수 {#pause}

다음 예제는 [External 실습](/kr/dbms/stage/quick-start/)의 REPORTS에 변경을 가합니다. 반출을 마치고 등록을 해제하기 전에 SYS로 한 단계씩 실행하세요.

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE WRITE ON STAGE REPORTS FROM ANALYST;
ALTER STAGE REPORTS SET READ WRITE;
```

| 실행 직후 | ANALYST의 WRITE 부여 기록 | ANALYST의 CAN_WRITE |
|---|---|---:|
| 처음 실습 상태 | 있음 | 1 |
| `SET READ ONLY` | 있음 | 0 |
| `REVOKE WRITE` | 없음 | 0 |
| `SET READ WRITE` | 없음 | 0 |

다른 사용자의 WRITE 부여 기록은 유지되므로 모드를 복구하면 다시 쓸 수 있습니다. ANALYST도 원래 상태로 돌리려면 SYS가 다음을 실행합니다.

```sql
GRANT WRITE ON STAGE REPORTS TO ANALYST;
```

- `READ ONLY`에서 `GRANT READ, WRITE`를 실행하면 문장 전체가 실패합니다. READ도 새로 부여되지 않습니다.
- 변경은 다음 실행과 다음 파일 열기부터 적용됩니다. PUT·GET은 전송 중에도 권한을 재확인합니다. 권한 회수나 READ ONLY 전환으로 전송이 중단될 수 있으며 PUT은 파일 공개 직전에도 검사합니다. 이미 열려 있는 서버 측 작업은 완료될 수 있습니다.
- 공유 뷰와 준비된 SQL도 실행자의 현재 권한을 확인합니다. `M$SYS_STAGES`에서 실효 권한을, `M$SYS_STAGE_GRANTS`에서 [직접 부여한 권한](/kr/dbms/reference/system-catalog/meta/#stage-grants)을 확인하세요.

[SYS가 ALICE에게 PC 전송 권한을 부여하는 실습](/kr/dbms/stage/transfer/#share)

## SYS와 ALICE의 공유 실습 {#share}

SYS의 `@~`는 SYS 전용입니다. 권한은 STAGE 전체에 적용되므로 공유할 파일만 담을 새 MYSTAGE를 준비합니다. 기존 ALICE 계정과 사용하지 않는 이름으로 시작하세요.

### 1. SYS

```sql
CREATE STAGE MYSTAGE;
-- ALTER STAGE MYSTAGE COPY FILE '@~/data.csv' TO 'data.csv';
GRANT READ, WRITE ON STAGE SYS.MYSTAGE TO ALICE;
SELECT PRIVILEGE FROM M$SYS_STAGE_GRANTS
WHERE OWNER_NAME = 'SYS' AND STAGE_NAME = 'MYSTAGE' AND GRANTEE_NAME = 'ALICE'
ORDER BY PRIVILEGE;
```

`data.csv`가 있고 공유해도 될 때만 주석을 풉니다. 결과는 READ, WRITE 두 행입니다. READ ONLY에서 WRITE를 포함하면 GRANT 전체가 실패합니다.

### 2. ALICE

```sql
COPY (SELECT CAST(7 AS LONG) AS ID) TO FILE '@SYS.MYSTAGE/alice.csv' FORMAT CSV;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES FROM '@SYS.MYSTAGE/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@SYS.MYSTAGE/alice.csv', 'header=true');
```

결과는 7입니다. 사용량은 소유자인 SYS에 합산됩니다.

### 3. SYS · REVOKE

두 권한을 모두 가진 상태에서 한 행만 선택합니다. 회수 후 1단계 SELECT로 확인하세요.

| SQL | 남는 권한 |
|---|---|
| `REVOKE WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | 목록과 내용 조회 |
| `REVOKE READ ON STAGE SYS.MYSTAGE FROM ALICE;` | 생성과 경로를 아는 파일 삭제. 목록 조회 불가 |
| `REVOKE READ, WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | 없음 (0행) |

REVOKE는 파일을 지우지 않습니다. 진행 중인 PUT·GET도 중단될 수 있습니다. SYS가 이번 실습 파일만 삭제하고 비어 있을 때 등록을 제거합니다.

```sql
ALTER STAGE SYS.MYSTAGE DROP FILE 'alice.csv';
-- ALTER STAGE SYS.MYSTAGE DROP FILE 'data.csv';
DROP STAGE SYS.MYSTAGE;
```
