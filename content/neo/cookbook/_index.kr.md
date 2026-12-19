---
title: "데이터로 고르는 여섯 가지 실습"
linkTitle: "분야별 Cookbook"
weight: 110
toc: true
---

**어떤 기록부터 살펴볼까요?** 각 실습에서 표본을 조작하고 실제 Neo 대시보드로 확인하세요.
수집부터 저장, TQL·JSH 처리, SQL 분석, API와 자동화까지 한 분야의 데이터로 따라갑니다.

[전체 예제 ZIP](/assets/examples/all.zip) · [같은 데이터의 DBMS 실습](/kr/dbms/cookbook/)

{{< sector-cards >}}

## 짧은 실습 · 펌프와 전력, 모터와 정지 신호 {#quick}

펌프 사례는 앞에서 만든 테이블을 사용합니다. 나머지 세 사례는 TQL에 짧은 표본을 포함하므로 별도로 테이블을 만들 필요가 없습니다.
각 예제의 코드 전체를 새 탭에 붙여 넣고 결과를 먼저 확인한 뒤 기준값을 바꿔 보세요.

| 질문 | 사용할 도구 | 결과 |
|---|---|---|
| [펌프의 진동이 급등한 순간은?](/kr/neo/cookbook/pump/) | SQL, TQL, Tag Analyzer | 시작 3초 뒤 7.8 mm/s |
| [1분 평균 전력을 사용량으로 바꾸려면?](/kr/neo/cookbook/power/) | TQL, 구간 합산 | 3분 동안 0.30 kWh |
| [모터 전류가 기준을 넘은 측정은?](/kr/neo/cookbook/motor/) | TQL 필터 | 2건 |
| [설비가 정지한 시각은?](/kr/neo/cookbook/stops/) | 상태 이벤트 | 08:02 |

## 내 데이터에 적용하기 {#adapt}

먼저 표본과 실제 데이터의 식별자, 단위와 시각 정밀도를 맞추세요. [튜토리얼](/kr/neo/tutorials/)에서 연결과 앱 구성을,
[쇼케이스](/kr/neo/showcases/)에서 분야별 활용을 확인할 수 있습니다. 저장한 행의 SQL 분석은 [DBMS Cookbook](/kr/dbms/cookbook/)에서 이어집니다.
