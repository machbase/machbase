---
title: "현장 질문으로 고르는 산업별 실습"
linkTitle: "산업별 Cookbook"
weight: 110
toc: true
---

펌프 사례는 앞에서 만든 테이블을 사용합니다. 나머지 세 사례는 TQL에 짧은 표본을 포함하므로 별도로 테이블을 만들 필요가 없습니다.
각 예제의 코드 전체를 새 탭에 붙여 넣고 결과를 먼저 확인한 뒤 기준값을 바꿔 보세요.

| 현장 질문 | 사용할 도구 | 결과 |
|---|---|---|
| [펌프의 진동이 급등한 순간은?](/kr/neo/cookbook/pump/) | SQL, TQL, Tag Analyzer | 시작 3초 뒤 7.8 mm/s |
| [1분 평균 전력을 사용량으로 바꾸려면?](/kr/neo/cookbook/power/) | TQL, 구간 합산 | 3분 동안 0.30 kWh |
| [모터 전류가 기준을 넘은 측정은?](/kr/neo/cookbook/motor/) | TQL 필터 | 2건 |
| [설비가 정지한 시각은?](/kr/neo/cookbook/stops/) | 상태 이벤트 | 08:02 |

## 실제 환경으로 옮기기 {#adapt}

[튜토리얼](/kr/neo/tutorials/)에서 수집과 앱 구성을, [쇼케이스](/kr/neo/showcases/)에서 설비와 로봇 사례를 확인하세요.
저장된 행을 SQL로 분석하는 실습은 [DBMS Cookbook](/kr/dbms/cookbook/)에서 이어집니다.
