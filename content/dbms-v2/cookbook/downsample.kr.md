---
type: dbms-v2
toc: true
title: 원본 파형 8개를 차트용 4개로 축소
weight: 110
description: 구간을 평균으로 바꾸면 짧은 급등과 급락이 사라질 수 있습니다. 원본 행을 일부 골라 화면에 표시합니다.
nextstep: cookbook/power-peak
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[시계열 공통 준비 SQL](/assets/dbms-9.0/time-series-sql/setup.sql)을 `TS13_` 테이블이 없는 빈 실습 DB에 한 번 실행합니다.
[입력 데이터 안내](/kr/dbms-v2/query/#실습-준비)에서 관측과 기준 시각을 확인하세요.
아래 예시의 초는 기준 시각으로부터 지난 시간입니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/downsample.sql)

```sql
SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE lttb(v,4)
ORDER BY time;
```

## 결과 해석

| 선택 순서 | 원본 ID | 관측값 |
|---:|---:|---:|
| 1 | 0 | 0 |
| 2 | 3 | 7 |
| 3 | 4 | −1 |
| 4 | 7 | 3 |

이 입력에서 LTTB는 양 끝점과 3초·4초의 굴곡을 선택합니다. 값이 달라지면 선택하는 위치도 달라질 수 있습니다.

{{< v2-lab "samples" "신호의 표본 수 바꾸기" "lttb" >}}

## 내 데이터에 적용할 때

차트용 행을 원본 전체의 통계 계산에 사용하지 마세요. 극값을 구간별로 확인할 때는 MINMAX와 결과를 비교하세요.

[표본 선택 기준](/kr/dbms-v2/query/subsample/)

같은 실습 데이터를 사용하는 사례를 마친 후에만 정리하세요. [시계열 공통 테이블 정리](/assets/dbms-9.0/time-series-sql/cleanup.sql)
