---
type: dbms
toc: true
title: 복원한 센서 이력과 JSON NULL 검증
weight: 250
description: 복원 명령의 성공 외에도 백업한 구간의 관측과 SQL NULL이 그대로 남아 있는지 확인합니다.
nextstep: cookbook
---

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)

{{< dbms_since "v9.0.0" >}} Standard

{{< dbms-figure "backup" >}}

## 입력과 실행 조건

[독립 백업 실습](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)에서 미리 기록한 건수와 합계를 준비합니다.
별도 홈에서 전체 백업을 부모로 한 증분 백업의 복원에 성공한 경우에만 접속해 아래를 실행합니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms/cookbook/check-restore.sql)

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE id = 1 AND j IS NULL;
SELECT COUNT(*), COUNT(j) FROM ZZ_J;
```

## 결과 해석

| 점검 항목 | 전체 + 증분 이미지의 기대 결과 |
|---|---|
| 센서 기록 | 4행, 합계 46 |
| ID 1의 JSON 열이 SQL NULL인 행 | 1건 |
| 전체 건수와 JSON 값이 있는 행 | 3건과 2건 |

SQL NULL과 JSON 값 null은 서로 다릅니다. COUNT(j)는 SQL NULL인 한 건만 제외합니다.
1월만 포함한 기간 백업으로 따로 복원했다면 sensor_tag는 2행, 합계 21입니다. 이 이미지에 나중에 만든 ZZ_J가 없을 수 있습니다.

## 내 데이터에 적용할 때

복원 명령이 실패했거나 대상 DB와 경로가 확실하지 않으면 기동을 중단하고 로그를 확인하세요. TAG 기간 백업에서 증분 백업을 이어갈 수 없습니다.

[원본과 두 종류의 복원 결과 비교](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)
