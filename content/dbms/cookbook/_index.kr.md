---
type: dbms
title: "분야별 SQL Cookbook"
weight: 130
toc: true
description: "분봉과 호가, 장애 직전 상태, 전력량, 주행 거리, 관절 데이터와 설비 이력을 SQL로 분석합니다."
---

**SQL Cookbook**은 현장에서 자주 묻는 질문을 작은 데이터와 실행 가능한 SQL로 풀어 보는 예제 모음입니다.
먼저 어떤 결과가 나와야 하는지 예상한 다음, 예제 쿼리를 실행하고 결과가 나온 이유를 확인합니다.

가령 한 시간 동안 장비가 몇 분 멈췄는지 알고 싶다면 정지 이벤트의 개수만 세어서는 알 수 없습니다. 정지와 재가동을
짝지어 각 구간의 길이를 더해야 합니다. 예제를 내 데이터에 적용할 때는 장비를 구분하는 키, 시간 단위, 종료 기록이
빠진 경우의 처리부터 맞추세요.

{{< dbms_since "v9.0.0" >}} 실습은 Standard 기준입니다. 아래 각 항목에서 준비 자료와 실행할 SQL을 받을 수 있습니다.
같은 이름의 테이블이 없는 실습 환경을 사용하고, 공유하는 준비 SQL은 한 번만 실행하세요.

## 같은 데이터로 SQL 분석하기 {#sectors}

브라우저에서 먼저 표본을 살펴본 뒤 준비 SQL로 독립 DBMS에 입력합니다.
Neo에서 이미 같은 표본을 넣었다면 분석 단계로 바로 이동하세요. 아래 여섯 실습 뒤에는 쿼리 한 가지씩 익히는 예제 26개가 있습니다.

[실습 자료 전체 ZIP](/assets/examples/all.zip) · [Neo에서 같은 데이터로 대시보드 만들기](/kr/neo/cookbook/)

{{< sector-cards >}}

## 생산 라인과 설비 진단

{{< dbms-cards >}}
cookbook/stage-transfer|내 PC의 CSV를 Parquet로 바꾸려면?|PUT으로 올리고 변환 후 GET으로 내려받기
cookbook/latest|지금 모터별 온도는?|측정 시각이 어긋난 두 모터에서 가장 최근 한 점씩 조회
cookbook/temperature-delta|직전 온도보다 얼마나 달라졌나?|모터마다 LAG가 비교하는 직전 행 확인
cookbook/spike|점검이 필요한 장비는?|상승·하강 폭이 설정값 이상인 측정만 추출
cookbook/averages|화면의 순간 변동을 줄이려면?|실측값과 두 점 이동 평균 비교
{{< /dbms-cards >}}

## 같은 이벤트를 다르게 해석하기

기준 시각에서 21초 지난 순간에 경보가 발생했습니다. 모터가 18초에 324, 22초에 484를 기록했다면
경보 시점에는 어떤 값을 제시해야 할까요? 표의 처음 세 행은 경보 당시의 값 한 개를 선택하거나 추정하는 방식입니다.
이어지는 세 행은 경보 주위의 변화와 통계를 보여 줍니다.

| 의도 | 결과 | 실습 |
|---|---|---|
| 경보 후의 정보를 배제 | 324 | [정지 직전 상태](/kr/dbms/cookbook/before-stop/) |
| 시각 차이가 가장 작은 원본 선택 | 484 | [가장 가까운 관측](/kr/dbms/cookbook/nearest/) |
| 두 점 사이를 직선으로 추정 | 444 | [누락값 보간](/kr/dbms/cookbook/interpolation/) |
| 경보 뒤의 상태 변화를 이어서 확인 | 이벤트 2에 연결된 4행 | [두 신호의 변화 시점](/kr/dbms/cookbook/splice/) |
| 직전 구간을 한 통계로 요약 | 7건, 평균 약 129.143 | [경보 전 1분 통계](/kr/dbms/cookbook/window/) |
| 경보 전·현재·후를 대조 | 지정한 시각 3개 | [여러 오프셋 조회](/kr/dbms/cookbook/horizon/) |

차트에 일부 점만 표시해야 할 때는 별도의 `TS13_SUB` 신호로
[원본 8점에서 4점을 고르는 알고리즘](/kr/dbms/cookbook/downsample/)을 비교할 수 있습니다.

## 에너지와 건물 관리

{{< dbms-cards >}}
cookbook/power-peak|최대 전력의 발생 시각|최댓값과 해당 관측이 속한 행의 시각
cookbook/energy-total|전력을 사용량으로 변환|1분 평균 전력을 kWh로 누적
cookbook/energy-rollup|반복 조회할 구간 통계|1분 ROLLUP에서 2분 단위 통계 계산
cookbook/building|건물 전체의 전력량|공유 계량기를 한 번만 합산하는 재귀 SQL
{{< /dbms-cards >}}

## 파일 처리와 로봇 데이터

| 상황 | 실습 |
|---|---|
| 오류가 있는 줄을 찾아 수정 | [CSV 다섯 건에서 불량 행 선별](/kr/dbms/cookbook/validate-csv/) |
| 빈 값과 결측값의 개수 비교 | [COUNT와 NULL](/kr/dbms/cookbook/null-count/) |
| 여러 서버 파일의 합계 조회 | [원격 Parquet 두 개 결합](/kr/dbms/cookbook/remote-files/) |
| 로봇 카메라 기록의 원본 바이트 확인 | [MCAP 첫 프레임](/kr/dbms/cookbook/mcap-image/) |
| 진동 파형의 길이와 NULL 보존 | [HDF5 배열 저장·복원](/kr/dbms/cookbook/array-export/) |

## 정비 문서 검색과 운영

- [정비 문단의 벡터 거리 비교](/kr/dbms/cookbook/manual-search/)
- [펌프라는 단어와 증상을 함께 검색](/kr/dbms/cookbook/hybrid-search/)
- [베어링에서 관련 장비와 문서까지 추적](/kr/dbms/cookbook/graph/)
- [Express 용량 경고와 조회 차단 구분](/kr/dbms/cookbook/storage-limit/)
- [증분 백업 복원 후 데이터 검증](/kr/dbms/cookbook/check-restore/)
