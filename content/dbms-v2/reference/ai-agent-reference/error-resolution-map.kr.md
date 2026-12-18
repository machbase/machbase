---
type: dbms-v2
title: 오류별 진단 경로
weight: 110
toc: true
original: /kr/dbms/reference/ai-agent-reference/error-resolution-map/
description: 일반적인 오류 번호와 개별 연산이 발생시킨 원인을 구분합니다.
---

3038을 받았다면 해당 메시지에 `DBS storage`가 있는지 확인합니다. 차단 중에는 SYS도 SELECT를 실행할 수 없으므로 SQL을 무한 재시도하는 대신 최근 성공 점검 로그를 확인합니다.

[오류 3038](/kr/dbms-v2/troubleshooting/express-3038/) · [오류 사전](/kr/dbms-v2/reference/error-codes/)

{{< dbms_since >}}

오류 번호나 원인을 추측하지 않고 전체 오류와 실행 문맥을 보존합니다.

## SQL 실행 문제 진단

{{< dbms_since "v9.0.0" >}}

| 증상 | 확인할 사항 |
|---|---|---|
| 2850 | 요청을 한 문장씩 분리 |
| 2851 | NULL의 타입 지정 |
| 2857–2859 | 저장점, 커서, APPEND 정리 |
| 3044 | 지역 이름 확인. 이전 시간대 유지 |
| ROLLBACK 후 남은 행 | 중간 DDL의 선행 커밋 확인 |
| 날짜가 하루 다름 | Z, 명시적 시차와 세션 시간대 확인 |

[오류 위치 조회](/kr/dbms-v2/reference/error-codes/#sqlstate) · [커밋 결과 확인하기](/kr/dbms-v2/tables/transaction/transaction/#ddl90)

## 진단 순서

1. 전체 `ERR-XXXXX` 메시지, SQL과 명령, 발생 시각을 수집합니다.
2. 서버와 SDK 버전, Edition, 대상 database, owner, table과 연결 option을 기록합니다.
3. [오류 코드 사전](/kr/dbms-v2/reference/error-codes/)에서 메시지를 확인합니다.
4. [문제 해결](/kr/dbms-v2/troubleshooting/)에서 증상별 진단 절차를 적용합니다.
5. 조치 뒤 같은 입력과 확인 쿼리로 복구 여부를 검증합니다.

| 증상 | 정본 |
|------|------|
| 서버, 인증, 연결 | [서버와 연결 문제](/kr/dbms-v2/troubleshooting/server-connection/) |
| 입력, Append, 파일 | [입력과 적재 문제](/kr/dbms-v2/troubleshooting/item/) |
| 쿼리, 성능, 메모리 | [쿼리와 성능 문제](/kr/dbms-v2/troubleshooting/performance/) |
| 백업과 복구 | [백업과 복구 문제](/kr/dbms-v2/troubleshooting/recovery-backup/) |
| Cluster | [Cluster 문제](/kr/dbms-v2/troubleshooting/cluster/) |

오류 문자열 일부만으로 임의의 오류 코드를 붙이거나, 재현 없이 destructive workaround를
권장하지 않습니다.
