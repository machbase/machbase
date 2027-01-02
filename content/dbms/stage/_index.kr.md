---
type: dbms
title: 파일 공유와 관리 · STAGE
weight: 80
toc: true
description: 저장소를 공유하고 파일과 폴더를 탐색·복사·이동·삭제합니다.
nextstep: stage/first
aliases:
  - /dbms/files/stage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**STAGE**(스테이지)는 파일을 보관하는 위치와 그 위치에 대한 접근 권한을 이름으로 관리하는 데이터베이스
객체입니다. 서버 디렉터리나 S3 주소를 몰라도 공유받은 이름과 상대 경로로 파일을 찾을 수 있습니다.

예를 들어 관리자가 서버의 `/data/reports`를 `SYS.REPORTS`로 등록하면 분석가는
`@SYS.REPORTS/2026/result.csv`로 보고서를 읽습니다. 서버는 분석가의 권한을 확인하고 등록된 위치
아래에서 파일을 찾습니다.

{{< dbms-path "External STAGE의 경로 해석" "@SYS.REPORTS" "READ 권한 확인" "/data/reports" "2026/result.csv" >}}

파일을 STAGE에 올리면 CSV 한 개가 파일 한 개로 남습니다. 안에 든 측정값은 `READ()`로 바로 조회할 수
있고, DB에 행으로 저장하려면 `COPY … FROM FILE`로 적재합니다.

## 내 파일과 공유 파일을 어디에 둘까요? {#locations}

첫 CSV는 [개인 공간에 저장](/kr/dbms/stage/first/)하세요. 다른 사람과 나눌 때는 이름 있는 공간으로 복사합니다. 기존 서버 폴더나 S3를 연결할 때만 SYS의 등록이 필요합니다.

| STAGE | 경로 | 생성과 기본 모드 | 공유 |
|---|---|---|---|
| [USER](/kr/dbms/stage/personal/) | `@~/a.csv` | 계정마다 자동 제공 | 본인만 |
| [Internal](/kr/dbms/stage/internal/) | `@REPORTS/a.csv` | 일반 사용자가 생성 · READ WRITE | 가능 |
| [External](/kr/dbms/stage/manage/) | `@SYS.IMPORTS/a.csv` | SYS가 LOCATION 지정 · READ ONLY | 가능 |

**인스턴스 전체에서 이름과 권한을 공유합니다.** `USE`로 DB를 바꿔도 같은 계정은 같은 파일을 봅니다. 논리 DB가 읽기 전용이어도 STAGE 모드와 권한에 따라 파일을 변경할 수 있습니다. 테이블 적재에는 쓰기 가능한 DB가 필요합니다.

> **DB 백업에 파일은 포함되지 않습니다.** [전체 복원 전 보관 방법](/kr/dbms/stage/restore/)을 확인하세요.

## 파일과 데이터를 옮기는 방법 {#directions}

| 파일 이동 방향 | 방법 |
|---|---|
| PC → STAGE | [PUT](/kr/dbms/reference/command-line-tools/machsql/#put) |
| STAGE → PC | [GET](/kr/dbms/reference/command-line-tools/machsql/#get) |
| DB 서버 ↔ STAGE, STAGE ↔ STAGE | [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/) |
| 파일 → 테이블 | [VALIDATE COPY → COPY FROM FILE](/kr/dbms/stage/transfer/#load) |

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)

{{< dbms-figure "stage" >}}

## 공유받은 파일 열기 {#shared}

이미 읽기 권한을 받았다면 `SHOW STAGES`에서 소유자와 이름을 확인하세요. 다음은 SYS가 공유한 PLC_DATA에서 파일을 찾는 예입니다. 처음 등록한다면
[External 센서 실습](/kr/dbms/stage/quick-start/)부터 시작하세요.

```sql
SHOW STAGES;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

`RELATIVE_PATH`를 `@SYS.PLC_DATA/` 뒤에 붙입니다. HTTP(S)·FTP(S)·TFTP는 파일명을 받아 직접 읽습니다. [파일 탐색기 열기](/kr/dbms/stage/listing/#explorer)

## 경로 읽는 법 {#path}

{{< dbms-stage-path "SYS" "PLC_DATA" "2026/12/part-01.csv" >}}

`@`는 STAGE 이름을 사용한다는 표시입니다. 기준 위치가 `/data/factory/plc`라면 위 파일은 서버의
`/data/factory/plc/2026/12/part-01.csv`입니다. 파일명의 대소문자를 그대로 쓰세요.

ANALYST가 `@PLC_DATA/…`를 쓰면 **ANALYST 소유**의 PLC_DATA를 찾습니다. SYS의 STAGE를 사용하려면 `@SYS.PLC_DATA/…`로 명시하세요.

## 파일과 테이블에 남는 데이터 {#lifecycle}

| 작업 | 저장되는 내용 |
|---|---|
| `CREATE STAGE` | 위치와 설정을 등록합니다. 파일을 업로드하거나 행을 삽입하지 않습니다. |
| `READ()` | 조회 결과를 반환합니다. 내일 같은 폴더에 새 파일이 생겨도 이 이름을 계속 씁니다. |
| `COPY … FROM FILE` | 행을 테이블에 저장합니다. 원본 변경이 기존 행에 자동 반영되지는 않습니다. |
| `COPY … TO FILE` | 조회 결과로 새 파일을 만듭니다. |
| `ALTER STAGE … COPY FILE` | 원본과 내용이 같은 새 파일을 만듭니다. |
| `ALTER STAGE … DROP FILE` | 저장소에서 실제 파일을 삭제합니다. |
| `DROP STAGE` | External은 등록과 권한만 제거합니다. Internal은 비어 있어야 하며 CASCADE는 파일까지 삭제합니다. |

## 작업별 안내 {#guides}

{{< dbms-cards >}}
stage/first|첫 실습|내 공간에서 CSV 만들기
stage/transfer|PC 파일 올리고 받기|38바이트 CSV로 PUT과 GET 실행
stage/internal|팀과 공유|두 계정으로 공유와 권한 회수 확인
stage/manage|External 등록|소유자 지정과 위치 교체
stage/storage|저장소 연결|서버, NAS, S3와 원격 서버
stage/quick-start|센서 실습|서버 CSV를 공유하고 Parquet 반출
stage/listing|파일 목록 조회|SELECT로 폴더 탐색, 검색, 집계
stage/privileges|접근 권한|실효 권한 확인과 쓰기 일시 중지
stage/file-actions|파일 복사·이동·삭제|사본을 만들어 다른 STAGE로 옮기기
stage/directory-actions|디렉터리 관리|빈 폴더와 전체 트리 삭제 비교
stage/backup|반입과 백업 실습|09장 센서 보고서에 쓸 CSV 준비
stage/sdk|앱에서 전송|파일, 스트림, 청크 선택
stage/usage|사용량과 한도|용량 초과 해결
stage/restore|백업과 복원|보관할 파일과 복원 범위
stage/transfer-errors|전송 오류 복구|완료 응답 유실, 취소, 호환성
stage/operations|운영과 문제 해결|재시도 판단과 복원 후 점검
{{< /dbms-cards >}}

[STAGE SQL 문법과 구문도](/kr/dbms/sql/syntax/stage-syntax/)
