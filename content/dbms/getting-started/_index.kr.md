---
type: docs
title: '1. 처음 시작하기'
weight: 10
toc: true
aliases:
  - /dbms-9.0/getting-started/
---

{{< dbms_since >}}

이 장은 데이터베이스를 처음 다루는 독자와 다른 DBMS를 사용하다 Machbase를 접하는
독자를 위한 출발점입니다. Machbase DBMS 9.0에서 어떤 데이터를 어떻게 저장하는지
살펴보고, 이벤트 한 건을 입력하고 조회하는 실습으로 기본 SQL 흐름을 익힙니다.

데이터베이스를 설치하지 않아도 개요부터 읽을 수 있습니다. 실습을 시작할 때는 실행 중인
DBMS 서버와 접속 도구인 `machsql`이 필요합니다. 설치와 접속 준비는
[10분 빠른 시작](./quick-start/)의 실행 전제에서 안내합니다.

## 이 장에서 배울 것

1. 테이블, 행, 컬럼과 SQL의 역할을 이해합니다.
2. 시간에 따라 쌓이는 이력과 현재 상태를 구분합니다.
3. 계측값, 이벤트와 기준 정보에 맞는 Machbase 테이블 유형을 살펴봅니다.
4. 서버에 접속해 LOG 테이블을 만들고 데이터를 입력하고 조회합니다.
5. 발생 시각과 서버 수신 시각의 차이를 확인하고 다음 학습 경로를 선택합니다.

## 읽는 순서

| 절 | 읽고 나면 할 수 있는 일 |
|---|---|
| [Machbase DBMS 개요](./overview/) | 시계열 데이터베이스의 목적과 테이블 유형별 역할을 설명합니다. |
| [10분 빠른 시작](./quick-start/) | 서버 접속부터 데이터 입력, 조회, 실습 정리까지 실행합니다. |
| [기본 명령 치트시트](./command-cheatsheet/) | 셸 명령과 SQL을 구분하고 자주 쓰는 명령을 찾습니다. |
| [다음에 읽을 문서 선택하기](./choose-next-doc/) | 자신의 데이터와 개발 및 운영 업무에 맞는 문서로 이동합니다. |

실습에서는 동작을 쉽게 확인할 수 있는 소량의 SQL `INSERT`를 사용합니다. 지속적으로
유입되는 대량 데이터의 입력 방식과 오류 처리는
[데이터 입력과 반출](/dbms/development-tools-integration/data-input-load-export/)에서
이어 학습합니다.

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

SELECT 결과를 로컬 파일, S3 객체 또는 HTTPS 업로드 하나로 저장할 때 COPY를 사용합니다.

[13.1 시작하기](/kr/dbms/dfe/getting-started/) · [COPY TO FILE](/kr/dbms/reference/sql/syntax/copy-syntax/)
