---
type: dbms
title: "이전 버전에서 전환"
weight: 210
toc: true
description: "과거 이미지와 SQL 스크립트 점검"
nextstep: troubleshooting/recovery-backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **이전 형식의 DISK·S3 백업은 직접 읽거나 변환할 수 없습니다.** 새 형식의 매니페스트는 `MBBACK01`, 분할 색인은 `MBINDX01`입니다. 이름을 바꾸거나 매체만 바꿔도 호환되지 않습니다.

1. 이전 버전의 실행 환경과 원본 백업, 부모 체인을 함께 보존합니다. 해당 버전의 별도 환경에 복원합니다.
2. 기존 환경에서 데이터를 논리적으로 반출해 [새 DB로 이전](/kr/dbms/whats-new/upgrade/)합니다. 테이블 정의, 행 수, 합계, 계정과 권한을 대조합니다.
3. 새 경로에서 전체 백업을 만들고 VERIFY와 복원 시험 후 새 증분과 정책을 시작합니다. 이전 이미지는 마운트·검증·복원·AFTER 기준으로 사용할 수 없습니다.

## 기존 SQL 점검 {#scripts}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 이전 사용 목적 | 현재 방법 |
|---|---|
| 기본 DB에서 이름 없이 백업 후 마운트 | `BACKUP DATABASE MACHBASEDB` 명시. 생략 시 항상 인스턴스 |
| USE SALES 후 이름 생략 | `BACKUP DATABASE SALES` 명시 |
| LOG 기간 백업 뒤 증분 | 모든 유형에서 기간 제한 없는 새 전체 백업부터 시작 |

이전 설계의 `BACKUP INSTANCE`와 `ON INSTANCE`는 이름 없는 DATABASE로, `SHOW BACKUPS IN`은 `SHOW BACKUP 'path'`로 작성합니다. REPOSITORY와 ATTACH는 필요하지 않으며 지원하지 않습니다. [버전별 이력](/kr/dbms/reference/support-scope-constraints/compatibility-version/#backup-format)
