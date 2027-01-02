---
type: dbms
title: "백업 복사와 서버 이전"
weight: 160
toc: true
description: "COPY_PATH로 이동 단위 판별"
nextstep: backup/cleanup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

먼저 SYS로 `SHOW BACKUP '/backup/sales/inc1';`을 실행하고 **MANAGEMENT_STATE와 COPY_PATH**를 읽습니다. DISK와 S3는 같은 형식을 사용하며 복사 후 별도 등록이 필요 없습니다.

| 상태 | 이동 단위 |
|---|---|
| STANDALONE | 공유 전 전체 또는 기간 시점 폴더 전체 |
| SHARED | 최초 전체와 증분이 있는 부모 전체 |
| INCOMPLETE | 복사를 멈추고 원본과 관리 정보를 복구 |

1. 해당 부모의 백업, 삭제, 회수와 자동 정책 실행을 중지합니다. 원본과 겹치지 않는 빈 목적지를 사용합니다.
2. `.machbase/`와 `.machbase-shared`를 포함해 상대 경로와 바이트를 보존합니다. 각 시점의 `backup.manifest`는 나머지 파일 전송이 모두 끝난 뒤 마지막으로 게시합니다.
3. 목적지에서 보존할 모든 시점을 검증한 뒤 별도 환경에 복원해 재기동과 쓰기를 확인합니다.

## DISK → S3 {#copy}

COPY_PATH가 `/backup/sales`일 때의 AWS CLI 예제입니다. 대상이 비어 있고 작업이 중지된 경우에만 실행합니다.

```bash
src=/backup/sales
dst=s3://my-bucket/archive/sales
aws s3 cp "$src/" "$dst/" --recursive --exclude '*/backup.manifest' &&
  aws s3 cp "$src/" "$dst/" --recursive --exclude '*' --include '*/backup.manifest'
```

```sql
SHOW BACKUP 's3://my-bucket/archive/sales';
VERIFY BACKUP 's3://my-bucket/archive/sales/full';
VERIFY BACKUP 's3://my-bucket/archive/sales/inc1';
```

S3 → DISK, S3 → S3는 src와 dst를 해당 위치로 바꿉니다. DISK 간 복사는 비공개 임시 폴더에 숨김 파일까지 복사한 뒤 동일 파일시스템에서 새 이름으로 공개합니다. 운영체제를 바꿀 때는 권한, 이름의 대소문자와 원래 외부 디스크 경로도 확인하세요.

> 한 위치는 **한 서버만 관리**합니다. 다른 서버의 마운트·복원은 감지하지 못합니다. 개별 객체 만료 정책이나 STAGE 파일 명령으로 백업을 지우지 마세요.
