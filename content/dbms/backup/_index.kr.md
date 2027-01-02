---
type: dbms
title: "백업·마운트·복원"
weight: 145
toc: true
description: "복구 목적별로 범위를 고르고 DISK와 S3의 백업을 검증합니다."
nextstep: backup/first
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**무엇을 복구할지 먼저 정합니다.** DISK와 S3는 같은 이미지 형식을 사용합니다. 어떤 명령으로 열 수 있는지는 백업할 때 지정한 범위가 결정합니다.

| 목적 | 백업 시작 구문 | 마운트 | 복원 |
|---|---|---|---|
| 서버 전체 | `BACKUP DATABASE` | 불가 | 오프라인 `machadmin -r` |
| 기본 DB만 | `BACKUP DATABASE MACHBASEDB` | DB / TABLE | 새 사용자 DB로 복원 |
| 사용자 DB | `BACKUP DATABASE SALES` | DB / TABLE | `RESTORE DATABASE` |
| 테이블 한 개 | `BACKUP TABLE SYS.SENSOR` | DB / TABLE | 마운트 후 필요한 행 복사 |

> DB가 하나여도 이름을 생략하면 **인스턴스** 이미지입니다. 사용자 DB에서는 이름 생략이 거부됩니다. 이전 형식은 [전환 절차](/kr/dbms/backup/migration/)를 확인하세요. [STAGE 파일](/kr/dbms/stage/restore/)은 따로 보관합니다.

[실습 ZIP](/assets/dbms/backup/backup-lab.zip) · [SQL 레퍼런스](/kr/dbms/sql/syntax/backup-restore-mount-syntax/) · [장애 복구](/kr/dbms/backup/troubleshooting/)

## 준비와 저장 위치 {#start}

{{< dbms-cards >}}
backup/first|첫 실습 · SALES 복구|센서 두 행을 백업하고 별칭과 새 DB로 확인합니다.
backup/scope|인스턴스·DB·테이블 선택|이름 생략과 명시의 차이와 테이블별 포함 범위
backup/disk|DISK 경로와 권한|전용 폴더, 경로 제약과 계정 권한
backup/s3|S3와 MinIO 설정|엔드포인트, 리전, 자격 증명과 조건부 쓰기
backup/stage|S3 STAGE로 백업|VAULT를 등록하고 권한을 나누는 방법
{{< /dbms-cards >}}

## 백업 생성과 확인 {#create}

{{< dbms-cards >}}
backup/full|전체 백업과 동시 작업|커밋 시점과 작업 충돌 확인
backup/incremental|증분 백업 · AFTER|같은 부모 경로에서 변경분을 저장하고 비교합니다.
backup/range|시간 범위 백업|양 끝 시각과 테이블별 필터 기준
backup/options|압축과 병렬 처리|LZ4와 작업 수 선택
backup/show|시점 조회 · SHOW BACKUP|작업 이력, 저장소 목록과 상세 정보 구분
backup/verify|무결성 검증 · VERIFY|공유 블록을 포함한 검증과 복원 시험
{{< /dbms-cards >}}

## 조회·복원·이전 {#recover}

{{< dbms-cards >}}
backup/mount|DB 마운트|별칭으로 과거 데이터 조회
backup/mount-table|테이블 마운트|현재 DB에서 원본과 과거 테이블 비교
backup/online|온라인 DB 복원|새 사용자 DB 생성과 소유자 매핑, 교체 조건
backup/offline|오프라인 인스턴스 복원|별도 홈에서 machadmin으로 서버 복구
backup/transfer|백업 복사와 서버 이전|COPY_PATH로 이동 단위 판별
{{< /dbms-cards >}}

## 운영과 장애 대응 {#operate}

{{< dbms-cards >}}
backup/cleanup|시점 삭제와 공간 회수|공유 객체를 유지하면서 불필요한 시점 삭제
backup/policy|자동 백업 정책|일정, 전체 백업 주기와 보존 조건 설정
backup/monitor|모니터링과 용량 산정|작업과 저장소 통계, 사용량 예측
backup/troubleshooting|장애 복구와 재시도|실패한 단계별로 원본을 보존하며 복구
backup/migration|이전 버전에서 전환|과거 이미지와 SQL 스크립트 점검
{{< /dbms-cards >}}
