---
type: dbms
title: "성능 저하의 원인 좁히기"
weight: 10
toc: true
description: "체감 속도와 서버 처리 시간을 구분하고, 원인을 하나씩 바꿔 가며 결과의 일치 여부부터 확인합니다."
aliases:
  - /dbms/performance-tuning/performance-approach/
  - /dbms/performance-tuning/checklist-performance-diagnosis/
  - /dbms-9.0/performance-tuning/performance-approach/
  - /dbms-9.0/performance-tuning/checklist-performance-diagnosis/
---

{{< dbms_since >}}

예를 들어 매일 아침 특정 설비의 전날 평균을 표시하는 화면만 늦게 열린다면,
앱의 연결 대기, 서버의 쿼리 처리와 결과 수신을 각각 나눠 확인합니다. 같은 SQL이라도
조회 기간, 선택한 태그 수, 집계 구간이 바뀌면 비교 대상이 달라집니다.

## 1. 재현 조건 기록

- 느려진 SQL 또는 입력 경로
- 시작, 종료 시각과 데이터베이스, 사용자
- 대상 테이블, 시간 범위, 행 수와 결과 건수
- 동시 세션, 쿼리, Appender 수
- 정상 시점과 문제 시점의 지연 및 처리량
- 직전 배포, 스키마, 설정 속성, 데이터 분포 변화

## 2. 자원 병목 확인

다음은 Linux에서 장치와 프로세스 상태를 확인하는 예입니다. `iostat`은 sysstat 패키지에 포함됩니다.

```bash
iostat -x 1 5
top -b -n 1
free -h
```

CPU, I/O, 메모리 수치는 고정 임계값보다 정상 시점 기준값과 비교합니다. 짧은 일시적 급증과
지속적인 포화를 구분하고, OS 지표 시각을 서버 trace 및 쿼리 시각과 맞춥니다.

## 3. 실행 중 작업 확인

```sql
SELECT sess_id, id AS stmt_id, state, record_size, query
FROM V$STMT
ORDER BY sess_id, id;

SELECT id, user_name, user_ip, login_time, client_type
FROM V$SESSION
ORDER BY login_time DESC;
```

첫 결과의 `SESS_ID`와 두 번째의 `ID`를 연결해 장시간 문장의 사용자와 클라이언트를 찾습니다.
동일 SQL이 여러 연결에서 실행되는지 확인하세요. 이미 종료된 SQL은 보이지 않을 수 있으니
수집 시각을 기록하고 [서버 로그](/kr/dbms/operations/admin/diagnosis-observability/#server-log)와 대조합니다.
설치한 버전의 가상 테이블 컬럼은 machsql의 `DESC`로 확인합니다.

## 4. 실행 계획과 범위 확인

느린 SELECT는 `EXPLAIN`으로 테이블, 스캔 종류, 키 범위, 필터, 조인을 확인합니다. TAG와 LOG
쿼리에 시간 범위가 있는지, 조건이 함수나 형변환 때문에 인덱스 범위에서 제외되는지
점검합니다.

상세 절차는 [조회와 분석 성능 튜닝](/kr/dbms/operations/tuning/performance-query-tuning/)을 참고하십시오.

## 5. 한 가지 변경 후 재측정

변경 후보는 쿼리, 인덱스, 배치, 동시성, 캐시와 설정 속성 순서로 좁힙니다. 한 번에 하나만
바꾸고 같은 재현 조건에서 다음을 비교합니다.

| 항목 | 비교값 |
|------|--------|
| 쿼리 | 응답 시간 분포, 결과 행, 실행 계획 |
| 입력 | rows/s, 서버 처리 응답 지연, 실패 건수 |
| 서버 | CPU, I/O, 메모리, 세션 |
| 부작용 | 다른 쿼리 지연, 입력 저하, 재시작 영향 |

| 시행한 변경 | 결과가 달라졌다면 확인할 것 |
|---|---|
| 조회 기간 줄이기 | 시작 경계에 필요한 직전 관측이나 누적값까지 제외했는지 |
| 기준 테이블과 조인 | 동일한 키의 다중 일치로 건수와 합계가 늘어났는지 |
| 수집 배치 확대 | 마지막 배치의 실패·재처리가 성공 건수에 포함됐는지 |

효과가 없거나 부작용이 크면 기록한 이전 값으로 되돌립니다. 스키마나 스토리지 구조 변경은
마지막 수단으로 검토하고, 검증 환경과 복구 절차를 먼저 준비합니다.

## 최종 진단 체크리스트

- 현재 작업과 세션을 정상 기준값과 비교했는가
- 실제 SQL과 시간 범위로 실행 계획을 확인했는가
- 인덱스와 ROLLUP 변경이 입력 비용에 미치는 영향을 확인했는가
- OS와 서버 지표의 시각을 같은 작업과 맞췄는가
- 설정 속성과 스키마 변경을 한 번에 하나씩 적용했는가
- 원복 값과 재측정 결과를 기록했는가
