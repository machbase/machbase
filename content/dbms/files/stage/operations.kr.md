---
type: dbms
title: "STAGE 운영과 문제 해결"
weight: 60
toc: true
description: "접근 거부, 기존 파일 충돌, 원격 출력 상태와 논리 DB 복원 후의 활성 여부를 확인합니다."
nextstep: files/read
---

{{< dbms_since "v9.0.0" >}} Standard Edition

어제 읽던 파일을 오늘 열 수 없다면 **문제가 발생한 계정과 논리 DB**에서 다음을 확인합니다. 관리자 계정의 조회 결과는 다를 수 있습니다.

```sql
SHOW STAGES;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS' AND NAME = 'PLC_DATA';
```

| 확인 결과 | 다음 조치 |
|---|---|
| 0행 | 현재 DB와 소유자 이름을 확인하고 관리자에게 등록·권한을 문의합니다. |
| `ENABLED=0` | [논리 복원](#restore) 상태를 확인합니다. SYS도 이 위치의 파일을 열 수 없습니다. |
| `CAN_READ=0` | [소유자와 접근 권한](/kr/dbms/files/stage/privileges/)에서 READ 부여 여부를 확인합니다. |
| `CAN_READ=1` | 실제 파일명과 대소문자, 서버 프로세스와 저장소의 접근 권한을 확인합니다. |

## 다시 실행하기 전 확인 {#errors}

폴더 안의 파일 수가 예상보다 적으면 [목록 접근 범위](/kr/dbms/files/stage/listing/#listing-errors)를 확인하세요. 로컬 SELECT에서는
접근이 거부된 하위 항목이 집계에서도 빠집니다. `DESC '@SYS.PLC_DATA/'`만 성공했다면 SELECT로 실제 접근도 확인합니다.

| 오류 또는 증상 | 확인과 복구 |
|---|---|
| `ACCESS_DENIED` | 작업에 맞는 모드와 권한, 실제 저장소 접근, 등록 범위 밖 경로와 링크를 확인합니다. |
| `UNSUPPORTED_OPERATION` | HTTP(S)·FTP(S)·TFTP에서는 목록 대신 알고 있는 상대 경로로 읽습니다. |
| `DESTINATION_EXISTS` | 기존 파일이 보존됐습니다. 새 이름을 사용하세요. `MODE REPLACE`는 허용되지 않습니다. |
| `STAGE_CHANGED` | 참조하던 STAGE 또는 권한 수신자가 바뀌었습니다. 현재 정의와 계정을 확인하고 이전 핸들을 닫은 뒤 SQL을 다시 준비합니다. |
| `Resource busy` | 사용 중인 커서를 닫고 의존하는 뷰를 먼저 변경합니다. |
| `COMPLETION_UNKNOWN` | 저장소에서 출력 객체의 존재와 내용을 확인하세요. 완료 여부를 확인할 때까지 재전송하지 마세요. |

공유 뷰의 DESCRIBE 예제 SQL이나 [LeRobot 미디어 참조](/kr/dbms/files/read/formats/lerobot/#example-5)를 재사용할 때는
`@SYS.PLC_DATA/…`처럼 원래 소유자가 포함된 경로를 유지하세요. 소유자를 지우면 다른 계정의 동명 STAGE를 읽을 수 있습니다.

### 같은 이름으로 다시 등록한 경우 {#prepare-again}

애플리케이션이 SQL을 준비한 뒤 관리자가 STAGE를 삭제하고 같은 이름으로 다시 만들면 새 객체에 다른 ID가 부여됩니다. 읽기 권한을 다시 받아도 이전에 준비한 문장은
`ACCESS_DENIED` 또는 `STAGE_CHANGED`로 실패할 수 있습니다. 현재 소유자와 권한을 확인한 뒤 기존 문장 핸들을 닫고 새로 준비하세요.

## 재시작과 논리 복원 {#restore}

서버를 다시 시작해도 정의와 권한은 유지됩니다. DB 백업에는 외부 파일과 프로필 키가 포함되지 않으므로 저장소와 프로필은 별도로 관리하세요.

| 작업 | 파일 접근 |
|---|---|
| 다른 논리 DB에 기본 복원 | 비활성. `REPLACE`만 추가해도 비활성 |
| `INCLUDING STAGES`로 복원 | 등록 위치와 프로필 확인 후 활성화. 필수 프로필을 읽지 못하면 복원 실패 |
| `MOUNT DATABASE` | STAGE 파일 접근 불가 |

SYS는 복원 서버에서 기존 주소가 의도한 저장소를 가리키고, 프로필과 계정이 올바른지 먼저 확인합니다. 다음은 기존 백업을 **새 DB**에 복원하는 예입니다.

```sql
RESTORE DATABASE FACTORY_COPY FROM DISK = '/backup/factory'
    INCLUDING STAGES;
USE FACTORY_COPY;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

비활성 정의는 프로필을 다시 설치하거나 모드를 바꿔도 자동으로 활성화되지 않습니다. 확인이 끝나면
[INCLUDING STAGES로 다시 복원](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore)하거나 별도의 유효한
STAGE를 등록합니다.
