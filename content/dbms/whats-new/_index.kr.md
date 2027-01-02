---
type: dbms
title: 새로운 기능
weight: 20
toc: true
description: Machbase V9에서 달라진 작업을 기능별로 살펴봅니다. 기존 시스템을 옮긴다면 물리 데이터 호환성과 SQL 동작 변경부터 확인하세요.
nextstep: whats-new/upgrade
---

{{< dbms_since "v9.0.0" >}}

**Machbase 9.0**에서는 테이블에 쌓인 관측값과 외부 파일, 정비 문서를 같은 분석 작업에 사용할 수 있습니다.
예를 들어 설비 경보가 발생하면 시간순으로 센서 값을 좁히고, 관련 정비 기록을 검색한 뒤 결과를 파일로 전달할 수
있습니다.

기존 환경을 이전할 때는 새 기능의 지원 에디션과 함께 저장 형식, SQL 동작, 드라이버 호환성을 확인하세요. 같은
작업을 어느 버전부터 사용할 수 있는지는 각 항목의 버전 표시로 구분합니다.

## 지금 하는 일에서 시작하기

{{< dbms-cards >}}
whats-new/upgrade|8.7에서 9.0으로 이전|파일 호환성, 애플리케이션 변경과 데이터 대조
ingestion/validate-load|오류 행을 찾아 재처리|파일 검사부터 선별 적재, 오류 행 수정까지
cookbook/building|설비 계층과 센서 결합|건물별 사용량을 계산하고 중복 집계 방지
query/joins|시각이 다른 기록 비교|직전 상태, 보간값, 변화 시점과 구간 통계 구분
stage|파일 공유와 관리 · STAGE|저장소를 공유하고 파일과 폴더를 탐색·복사·이동·삭제합니다.
files|파일 직접 조회와 반출 · DFQ/DFE|READ로 파일을 직접 분석하고 COPY TO FILE로 조회 결과를 저장합니다.
ai-search|기술 문서 검색|키워드, 벡터, 관계 탐색으로 정비 근거 확인
{{< /dbms-cards >}}

## SQL과 자료형

| 이전에 풀기 어려웠던 일 | 9.0에서 사용할 기능 | 먼저 확인할 점 |
|---|---|---|
| 동일한 장비 이름에 접두어가 긴 토픽 구분 | [TEXT 파티션](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition) | 이름은 그대로 사용하고 시각과 순번으로 정렬 |
| 각 센서의 직전 관측 대비 변화량 | [윈도 결과의 산술식](/kr/dbms/cookbook/temperature-delta/) | SELECT 결과 목록과 WHERE의 평가 단계 |
| 한 조인 조건에서 여러 선행 테이블 참조 | [다중 INNER JOIN](/kr/dbms/sql/syntax/select-syntax/#multi-inner-join) | 아직 등장하지 않은 입력은 참조 불가 |
| 날짜, 현지 일정, 절대 시각 구분 | [DATE](/kr/dbms/sql/types/date/) · [TIME](/kr/dbms/sql/types/time/) · [지역 시각](/kr/dbms/sql/types/local-timestamp/) | DATETIME 및 기존 단독 TIMESTAMP와의 차이 |
| 관측 순서를 정할 수 없는 경우 | [ERR-02391과 TIE](/kr/dbms/troubleshooting/tie-conflict/) | 동률을 구분하는 보조 키 |
| 계층 탐색 후 TAG·LOG 조인 | [재귀 CTE](/kr/dbms/sql/syntax/cte-syntax/) | 초기항과 재귀항의 입력 제약 |
| 같은 테이블에 길이가 다른 파형 저장 | [숫자 ARRAY](/kr/dbms/sql/types/array/) | 선언 크기와 실제 길이, NULL 원소의 차이 |

## 조회·적재·반출

- **위치 공유** [STAGE](/kr/dbms/stage/)에 저장소를 등록하고 사용자별로 읽기와 쓰기를 허용합니다. `@SYS.PLC_DATA/part-01.csv`처럼 소유자와 이름으로 원본을 지정합니다.
- [ALTER STAGE](/kr/dbms/sql/syntax/stage-syntax/#file-actions)로 파일과 디렉터리를 복사·이동·삭제하고 폴더를 만듭니다. [반입과 백업 실습](/kr/dbms/stage/backup/)에서 결과를 확인하세요.
- [개인 공간 `@~`](/kr/dbms/stage/first/)과 [Internal](/kr/dbms/stage/internal/)을 일반 계정으로 사용합니다. STAGE와 권한은 인스턴스 전역입니다. [목록 조회와 복원 변경점](/kr/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)
- [16장 백업·마운트·복원](/kr/dbms/backup/) · DB가 하나여도 이름을 생략하면 전체 인스턴스입니다. 마운트와 온라인 복원에는 `BACKUP DATABASE MACHBASEDB`처럼 이름을 명시합니다. [이전 형식 전환](/kr/dbms/backup/migration/)
- [파일 목록 처리](/kr/dbms/stage/listing/)에서 STAGE 폴더를 SELECT로 열고 파일명으로 검색하거나 크기를 합산합니다.
- **파일 조회** [READ](/kr/dbms/files/read/)로 테이블에 넣기 전 파일의 구조를 확인합니다. 같은 방식의 [여러 URI](/kr/dbms/files/read/multiple-files/)를 함께 읽을 수 있습니다.
- **원본 바이트** [MCAP 이미지](/kr/dbms/cookbook/mcap-image/)를 문자열 변환 없이 읽습니다.
- **적재** [COPY FROM FILE](/kr/dbms/ingestion/copy/)과 [INSERT SELECT](/kr/dbms/ingestion/transform/)의 입력을 `VALIDATE`로 검사합니다.
- **거부 행** [V$INSERT_RESULT와 오류 뷰](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)에서 읽기 단계와 대상 제약을 구별합니다.
- **반출** [COPY TO FILE](/kr/dbms/files/export/)에서 측정값과 [배열](/kr/dbms/cookbook/array-export/)을 파일로 전달합니다.

## 운영 및 개발

| 확인할 변경 | 자세히 보기 |
|---|---|
| DDL 전 커밋과 취소 범위 | [트랜잭션](/kr/dbms/tables/transaction/transaction/#ddl90) |
| 라이선스 한도와 조회 차단 | [Express 저장소 관리](/kr/dbms/operations/license/) |
| 서버와 클라이언트 조합 | [프로토콜 및 SDK 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) |
| 실행 단위와 오류 위치 | [요청당 한 문장](/kr/dbms/sql/syntax/#one-statement) · [SQLSTATE](/kr/dbms/reference/sqlstate/) |
| 검색과 연속 수집 | [벡터·문서 검색](/kr/dbms/ai-search/) · [SDK 선택](/kr/dbms/connect/) |

시계열 확장, 파일 조회와 검색의 실습은 9.0 Standard 기준입니다. 배포 전에 [에디션 지원표](/kr/dbms/reference/support-scope-constraints/edition/)와 [버전별 변경](/kr/dbms/release-notes/)을 확인하세요.
