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

## 누가 관리할 수 있나요? {#roles}

| 작업 | SYS | 소유자 | 권한을 받은 사용자 |
|---|:---:|:---:|:---:|
| 생성, 읽기·쓰기 모드 변경 | O | — | — |
| 이름 변경, 등록 해제 | O | O | — |
| 권한 부여·회수, 실제 위치와 프로필 확인 | O | O | — |
| 파일 이용 | 모드 범위 | 모드 범위 | 부여받은 권한과 모드 범위 |

**모드**는 전체 사용자에게 적용됩니다. 기본값 `READ ONLY`에서는 SYS와 소유자도 새 파일을 쓸 수 없습니다. **권한**은 해당 모드 안에서 사용자가 할 수 있는 작업을 정합니다.

## 작업에 필요한 권한 {#actions}

| 작업 | STAGE 권한 | 추가 조건 |
|---|---|---|
| `LIST STAGE` · [SELECT](/kr/dbms/stage/listing/#browse) | READ | 저장소에서 목록 조회 허용 |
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

다음 예제는 [첫 실습](/kr/dbms/stage/quick-start/)의 REPORTS에 변경을 가합니다. 반출을 마치고 등록을 해제하기 전에 SYS로 한 단계씩 실행하세요.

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
- 변경은 다음 실행과 다음 파일 열기부터 적용됩니다. 이미 시작한 전송은 완료될 수 있습니다.
- 공유 뷰와 준비된 SQL도 실행자의 현재 권한을 확인합니다. `M$SYS_STAGES`에서 실효 권한을, `M$SYS_STAGE_GRANTS`에서 [직접 부여한 권한](/kr/dbms/reference/system-catalog/meta/#stage-grants)을 확인하세요.
