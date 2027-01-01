---
type: dbms
title: "디렉터리 생성·복사·이동·삭제"
weight: 70
toc: true
description: "빈 폴더까지 복사하고 RESTRICT와 CASCADE의 차이를 확인합니다."
nextstep: stage/backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[백업 실습](/kr/dbms/stage/backup/#prepare)의 B로 진행합니다. DATA와 LAB_BACKUP에 `trial`, `trial-copy`, `review`가 없어야 합니다. 각 문장의 결과를 확인하고 실패하면 중단하세요.

## 한 단계씩 만들기 {#add}

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'trial';
ALTER STAGE SYS.DATA ADD DIRECTORY IF NOT EXISTS 'trial/empty';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'trial/sensor.csv';
```

두 번째 문장을 반복하면 기존 디렉터리를 유지하고 `MESSAGE`에 생략 이유를 표시합니다. 같은 이름의 파일이 있으면 실패합니다.

두 번째 문장을 다시 실행했을 때의 결과입니다. `SUCCESS`라도 실제 변경 여부는 `MESSAGE`에서 확인하세요.

| OPERATION | TARGET | STATUS | MESSAGE |
|---|---|---|---|
| ADD DIRECTORY | `@SYS.DATA/trial/empty` | SUCCESS | Directory already exists |

## 하위 트리 복사와 이동 {#tree}

```sql
ALTER STAGE SYS.DATA COPY DIRECTORY 'trial' TO 'trial-copy';
ALTER STAGE SYS.DATA RENAME DIRECTORY 'trial-copy' TO '@SYS.LAB_BACKUP/review';
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.LAB_BACKUP/review/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE |
|---|---|
| review/empty/ | DIRECTORY |
| review/sensor.csv | FILE |

빈 폴더까지 복사합니다. 대상은 새 폴더의 이름입니다. 기존 폴더와 병합하거나 자기 하위에 복사·이동할 수 없습니다. 다른 STAGE로 같은 위치를 지정해도 거부됩니다.

## 빈 폴더와 트리 삭제 비교 {#drop}

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

`DROP DIRECTORY 'trial'`은 기본값이 `RESTRICT`이므로 항목이 남아 있으면 실패합니다. 아래처럼 안쪽부터 비우면 삭제할 수 있습니다.

```sql
ALTER STAGE SYS.DATA DROP DIRECTORY 'trial/empty';
ALTER STAGE SYS.DATA DROP FILE 'trial/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY IF EXISTS 'trial' RESTRICT;
```

**CASCADE**는 하위 파일까지 삭제합니다. 읽기 작업을 종료하고 아래 목록에 이번 실습 항목만 있는지 확인하세요. 링크를 따라가지 않습니다.

```sql
SELECT * FROM READ('@SYS.LAB_BACKUP/review/', 'stage.recursive=true');
```

```sql
ALTER STAGE SYS.LAB_BACKUP DROP DIRECTORY 'review' CASCADE;
```

[스토리지별 제약](/kr/dbms/stage/storage/#changes) · [일부만 처리된 경우](/kr/dbms/stage/operations/#partial)

## 개인 폴더를 공유 공간으로 복사 {#personal-tree}

[Internal 실습](/kr/dbms/stage/internal/)에서 USER1이 정리 전에 실행할 수 있는 선택 예제입니다. `archive/`에 실습 CSV만 있고 `snapshot/`은 없는지 먼저 확인하세요. REPORTS의 READ 권한을 받은 사람은 복사본 전체를 읽을 수 있습니다.

```sql
ALTER STAGE @~ COPY DIRECTORY 'archive' TO '@REPORTS/snapshot';
SELECT RELATIVE_PATH FROM '@REPORTS/snapshot/' ORDER BY RELATIVE_PATH;
```

`snapshot/part-01.csv`가 이번 복사본인지 확인한 뒤 해당 파일과 빈 폴더만 정리하세요.

```sql
ALTER STAGE REPORTS DROP FILE 'snapshot/part-01.csv';
ALTER STAGE REPORTS DROP DIRECTORY 'snapshot' RESTRICT;
```

## PUT · GET {#transfer}

[PUT](/kr/dbms/stage/transfer/)은 상위 폴더를 자동 생성하지 않습니다. 예를 들어 `ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';`를 먼저 실행합니다. GET의 PC 폴더도 미리 만드세요. S3는 객체 키 접두어를 사용합니다.
