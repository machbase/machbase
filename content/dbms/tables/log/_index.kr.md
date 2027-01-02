---
type: dbms
title: LOG 테이블
weight: 30
toc: true
description: 경보와 이벤트를 추가하고 발생 시각과 도착 시각, 키워드 검색, 보관 경계를 구분합니다.
nextstep: tables/log/overview-use-criteria
aliases:
  - /dbms/log-table-usage/
  - /dbms-9.0/log-table-usage/
---

{{< dbms_since >}}

**LOG 테이블**은 통신 메시지나 장비 경보처럼 개별 사건을 한 행씩 쌓는 테이블입니다. 서버가 기록을 받은 시각은
`_ARRIVAL_TIME`으로 확인합니다. 사건이 실제 발생한 시각도 중요하면 입력 데이터에 별도의 시각 열을 둡니다.

공장의 통신이 끊겼다가 복구되면서 어제의 장비 경보가 오늘 도착했습니다.
장애가 발생한 순서대로 원인을 찾으려면 발생 시각을, 방금 수집된 기록을 찾으려면
도착 시각을 사용합니다. LOG는 각 경보와 재접속 기록을 새 행으로 추가합니다.

{{< dbms-path "첫 로그 분석" "[한 행의 의미](/kr/dbms/tables/log/overview-use-criteria/)" "[원문과 검색 컬럼](/kr/dbms/tables/log/table-structure-schema/)" "[테이블 생성](/kr/dbms/tables/log/create-alter-drop/)" "[이벤트 입력](/kr/dbms/tables/log/data-input-mutation/)" "[기간 조회](/kr/dbms/tables/log/query-analysis/)" >}}

<a id="필요한-작업부터-찾아보세요"></a>
<a id="이-장의-구성"></a>

## 찾아야 할 기록에 맞춰 시작하기

{{< dbms-cards >}}
tables/log/arrival-time-model|늦게 도착한 경보|event_time과 _arrival_time 비교, 시각이 역전될 때의 동작
tables/log/text-search-keyword-index|단어와 문자열 검색|timeout과 pretimeout으로 SEARCH, ESEARCH, LIKE, 정규식 비교
tables/log/regex-network-query|네트워크 기록|IPV4·IPV6 주소의 범위와 CIDR, 포트 65535 저장
tables/log/patterns-scenarios|애플리케이션 장애 분석|같은 시간에 같은 서버에서 발생한 오류를 찾고 등급별로 집계
{{< /dbms-cards >}}

| 운영 중 발생한 일 | 확인할 문서 |
|---|---|
| 입력한 단어가 검색 결과에 없음 | [인덱스 선택과 반영 시점](/kr/dbms/tables/log/index-performance/) |
| 보관 기간이 지난 기록을 삭제 | [삭제 경계와 Retention Policy](/kr/dbms/tables/log/operations-lifecycle/) |
| UPDATE가 거부되거나 중복 입력이 생김 | [LOG 제약과 오류 해결](/kr/dbms/tables/log/constraints-errors-troubleshooting/) |

<a id="실습-환경을-먼저-구분하세요"></a>

## 실습 환경

별도 표시가 없는 SQL은 Machbase 9.0 Standard Edition의 실습 환경에서 실행합니다. 테이블과 인덱스를 만들 수 있는 계정을 사용하세요.
Cluster 환경은 [Edition별 차이](/kr/dbms/reference/support-scope-constraints/edition/)와
해당 운영 절차를 함께 확인해야 합니다.

실습 객체는 `ch7_`로 시작합니다. 각 절에서 필요한 테이블을 직접 만들기 때문에 다른
절을 실행하지 않아도 따라갈 수 있습니다. 같은 절을 재실행할 때는 마지막 정리 SQL까지
실행했는지 확인하세요. 의도적으로 실패하는 SQL은 정상 실습과 분리해 두었습니다.

`DELETE`와 `TRUNCATE`는 데이터를 지우고 `DROP`은 테이블 정의까지 삭제합니다.
여기서 만든 실습용 객체의 이름을 확인하고 정리하세요.
