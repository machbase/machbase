---
type: dbms-v2
toc: true
title: 두 개의 원격 Parquet 파일을 한 번에 집계
weight: 180
description: 오전과 오후에 나눈 수집 파일을 테이블에 적재하지 않고 합칩니다. 예제에서는 같은 데이터 구조를 가진 두 파일을 사용합니다.
nextstep: cookbook/mcap-image
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[원격 파일 실습 준비](/kr/dbms-v2/files/read/remote-read/#setup)에서 HTTPS 서버와 CA 파일을 준비합니다.
아래는 예제 포트로 실행한 경우입니다. 자동 할당한 경우 실습 환경에서 만든 실제 포트와 서버의 CA 경로로 바꿉니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/remote-files.sql)

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ('https://127.0.0.1:18443/multi-1.parquet',
          'https://127.0.0.1:18443/multi-2.parquet',
          'format=parquet',
          'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem');
```

## 결과 해석

| 파일 수 | 전체 행 수 | episode_index 합계 |
|---:|---:|---:|
| 2 | 24,000 | 287,988,000 |

같은 스키마의 두 파일을 한 목록에 넣습니다. 둘 중 하나의 결과만 얻은 경우 실제 실행한 경로 목록과 개별 행 수부터 대조합니다.

## 내 데이터에 적용할 때

HTTP와 HTTPS처럼 프로토콜이 다르거나 파일마다 옵션이 다르면 각각의 SELECT를 UNION ALL로 연결합니다. 경로가 다른 중복 파일은 별도로 걸러야 합니다.

[여러 HTTPS 주소를 한 번에 읽는 예](/kr/dbms-v2/files/read/remote-read/#https-union)와 대조하세요.
실습을 마치면 [준비 절차 마지막 안내](/kr/dbms-v2/files/read/remote-read/#setup)에 따라
이 실습을 위해 직접 시작한 전용 DB와 파일 서비스만 종료합니다.
