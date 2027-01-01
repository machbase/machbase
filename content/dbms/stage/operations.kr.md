---
type: dbms
title: "STAGE 운영과 문제 해결"
weight: 95
toc: true
description: "접근 거부, 기존 파일 충돌, 원격 출력 상태와 전체 복원 후의 활성 여부를 확인합니다."
nextstep: files
aliases:
  - /dbms/files/stage/operations/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[PUT·GET 전송 실패와 완료 여부 확인](/kr/dbms/stage/transfer-errors/)

어제 읽던 파일을 오늘 열 수 없다면 **문제가 발생한 계정과 인스턴스**에서 다음을 확인합니다. 관리자 계정의 조회 결과는 다를 수 있습니다.

```sql
SHOW STAGES;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS' AND NAME = 'PLC_DATA';
```

| 확인 결과 | 다음 조치 |
|---|---|
| 0행 | 인스턴스와 소유자 이름을 확인하고 관리자에게 등록·권한을 문의합니다. |
| `ENABLED=0` | [전체 복원](#restore) 상태를 확인합니다. SYS도 이 위치의 파일을 열 수 없습니다. |
| `CAN_READ=0` | [소유자와 접근 권한](/kr/dbms/stage/privileges/)에서 READ 부여 여부를 확인합니다. |
| `CAN_READ=1` | 실제 파일명과 대소문자, 서버 프로세스와 저장소의 접근 권한을 확인합니다. |

## 다시 실행하기 전 확인 {#errors}

폴더 안의 파일 수가 예상보다 적으면 [목록 접근 범위](/kr/dbms/stage/listing/#listing-errors)를 확인하세요. 로컬 SELECT에서는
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

## 복원 후 점검 {#restore}

논리 DB 복원은 인스턴스의 STAGE를 변경하지 않습니다. 전체 복원 후에는 [파일 재반입과 External 재등록](/kr/dbms/stage/restore/#verify)을 확인하세요. `STAGE_QUOTA`는 [사용량과 예약량](/kr/dbms/stage/usage/)을 확인합니다.

## 일부만 성공한 이동 복구 {#partial}

파일 변경은 실행 시 한 번 수행합니다. 준비·설명·결과 읽기 단계에서 반복되지 않습니다. 진행 중인 트랜잭션을 커밋하지 않으며 DB 롤백으로 파일을 복구할 수 없습니다.

예를 들어 DATA에서 LAB_BACKUP으로 이동하는 중 대상에 복사했지만 원본을 삭제하지 못한 경우입니다.

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY 'incoming' TO '@SYS.LAB_BACKUP/archive';
```

1. `STATUS`가 `PARTIAL_SUCCESS`이면 재실행을 멈춥니다. `MESSAGE`에서 완료 건수와 실패 경로, 원인을 기록합니다. 연결이 끊겼다면 서버 로그를 확인합니다.
2. 양쪽 목록을 상대 경로와 크기로 대조합니다. 크기만으로 동일성을 판단하지 말고 실제 내용과 원본 변경 여부도 확인합니다.
3. 누락된 파일만 새 대상에 복사합니다. 대상이 완전하고 원본이 바뀌지 않았을 때만 남은 원본을 개별 정리합니다.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.DATA/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'incoming/%' ORDER BY RELATIVE_PATH;
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.LAB_BACKUP/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'archive/%' ORDER BY RELATIVE_PATH;
```

다른 파일시스템으로 이동할 때는 복사본을 검증한 뒤 원본을 삭제합니다. 사용자 지정 S3 엔드포인트에서 출발하면 조건부 삭제를 보장할 수 없어 원본을 보존하고 부분 성공을 반환합니다.

예를 들어 원본의 `b.csv`만 누락됐고 LAB_BACKUP에 `archive/`가 있다면 아래 한 파일만 복사합니다. 대상에 이미 있는 `a.csv`는 그대로 둡니다.

```sql
ALTER STAGE SYS.DATA COPY FILE 'incoming/b.csv' TO '@SYS.LAB_BACKUP/archive/b.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/archive/' ORDER BY RELATIVE_PATH;
```

## 사용 중인 파일과 루트 점검 {#busy}

- `Resource busy` — 열린 커서를 닫고 의존 뷰를 확인한 뒤 STAGE의 이름 변경이나 등록 해제를 다시 시도합니다. `IF EXISTS`로 사용 중 검사를 건너뛸 수 없습니다.
- `SOURCE_CHANGED` — Linux 로컬에서는 다른 세션이 읽는 중에도 CASCADE가 성공할 수 있습니다. 다음 행을 읽을 때 실패할 수 있으므로 먼저 읽기를 종료합니다.
- `IO_ERROR` — OS에서 루트를 삭제해도 등록과 권한은 남습니다. DB가 폴더를 다시 만들지 않습니다. 같은 경로를 재사용하면 기존 사용자에게 새 파일이 노출될 수 있습니다.
