---
type: dbms
title: "화일 공유 · STAGE"
weight: 5
toc: true
description: "서버의 파일 위치를 이름으로 공유합니다. 관리자는 접근 범위를 정하고 사용자는 이름과 상대 경로로 파일을 찾습니다."
nextstep: files/stage/quick-start
---

{{< dbms_since "v9.0.0" >}} Standard Edition

설비에서 매일 CSV를 생성합니다. 새 파일이 도착할 때마다 관리자에게 경로를 묻지 않고 분석하려면 어떻게 할까요?

**STAGE**(스테이지)는 파일 위치와 접근 권한을 관리하는 DB 객체입니다.
관리자는 서버 디렉터리나 원격 저장소에 이름을 붙이고, 그 안의 파일을 읽거나 새로 만들 수 있는 사용자를 정합니다.

## 공유받은 파일 열기 {#shared}

이미 읽기 권한을 받았다면 `SHOW STAGES`에서 소유자와 이름을 확인하세요. 다음은 SYS가 공유한 PLC_DATA에서 파일을 찾는 예입니다. 처음 등록한다면
[첫 번째 STAGE 실습](/kr/dbms/files/stage/quick-start/)부터 시작하세요.

```sql
SHOW STAGES;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 10;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

`LIST STAGE` 또는 `SELECT`에서 확인한 `RELATIVE_PATH`를 `@SYS.PLC_DATA/` 뒤에 붙입니다. HTTP(S)·FTP(S)·TFTP에서는 관리자에게 상대 경로를 받아 바로 조회합니다.

`LIST STAGE`에서 파일만 찾거나 `SELECT`에서 폴더를 선택할 수 있습니다.
[화일 목록 처리](/kr/dbms/files/stage/listing/#explorer)에서 직접 비교해 보세요.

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
| `DROP STAGE` | 등록과 관련 권한을 삭제합니다. 원본, 출력 파일과 적재한 행은 남습니다. |

## 작업별 안내 {#guides}

{{< dbms-cards >}}
files/stage/quick-start|첫 번째 STAGE 실습|센서 3행을 분석하고 평균 2행을 반출
files/stage/manage|생성과 관리|소유자 지정, 이름 변경, 등록 해제
files/stage/storage|저장소별 연결|로컬, NAS, S3와 원격 서버 비교
files/stage/listing|화일 목록 처리|LIST STAGE와 SELECT 비교, 폴더 탐색과 패턴 검색
files/stage/privileges|접근 권한|실효 권한 확인과 쓰기 일시 중지
files/stage/operations|운영과 문제 해결|재시도 판단과 복원 후 점검
{{< /dbms-cards >}}

[STAGE SQL 문법과 구문도](/kr/dbms/sql/syntax/stage-syntax/)
