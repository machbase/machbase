---
type: dbms
title: 핵심 개념
weight: 30
toc: true
description: 무엇을 한 행에 담을지, 시간은 어디에서 왔는지, 언제까지 원본을 보존할지 먼저 정합니다.
nextstep: schema-design
aliases:
  - /dbms/core-concepts/
  - /dbms-9.0/core-concepts/
---

**시계열 데이터**는 같은 대상에서 관측한 값을 시각과 함께 기록한 데이터입니다. 온도 35°C 한 건은 한순간의 상태를
보여 줍니다. 같은 모터의 측정값을 시각순으로 놓으면 온도가 언제부터 얼마나 빠르게 올랐는지 알 수 있습니다.

측정값과 함께 남겨야 할 정보는 분석 목적에 따라 달라집니다. 장비 번호는 서로 다른 모터의 기록을 구분하고, 시각은 각
기록을 경보나 작업 이력과 연결하는 기준이 됩니다.

{{< dbms_since >}} 테이블과 시간 모델의 기본 개념은 8.5를 사용하는 환경에서도 적용할 수 있습니다.

## 모터의 기록 한 줄에서 시작하기

`motor-A, 2026-01-01 10:00:10, 35`라는 행을 받았습니다.
마지막 수치의 단위가 섭씨인지, 시각이 측정 시각인지 전송 시각인지 모르면 다른 기록과 올바르게 비교할 수 없습니다.

{{< dbms-figure "model" >}}

| 결정할 질문 | 예시 | 다음 읽을 문서 |
|---|---|---|
| 한 행이 나타내는 사실은 무엇인가요? | 모터 한 대의 한 시점 온도 | [행의 의미와 시간 모델](/kr/dbms/concepts/concepts/) |
| 과거를 남기나요, 현재 상태를 덮어쓰나요? | 온도 이력과 마지막 연결 상태 | [테이블 선택 가이드](/kr/dbms/tables/) |
| 늦게 들어온 값을 어디에 넣나요? | 9시 59분 관측이 10시 1분에 도착 | [입력과 조회 시점](/kr/dbms/architecture/visibility/) |
| 매일 어떤 값을 반복해서 보나요? | 시간 평균, 순간 최댓값, 차트의 굴곡 | [집계와 축소의 차이](/kr/dbms/concepts/features-concepts/) |
| 원본을 복구해야 하나요? | 30일이 지난 경보의 원인 분석 | [보존 정책](/kr/dbms/operations/admin/policy-data-retention/)과 [백업](/kr/dbms/operations/admin/backup-restore-mount/) |
| 어떤 환경에서 실행하나요? | 현장 서버 한 대, 중앙의 복수 노드 | [에디션 선택](/kr/dbms/concepts/concepts-edition/) |

시간과 식별자가 정해졌다면 [스키마 설계](/kr/dbms/schema-design/)에서 컬럼을 고릅니다.
디스크, 인덱스와 실행 흐름은 [아키텍처](/kr/dbms/architecture/)를 참고하세요.

<a id="dfe--copy"></a>

{{< dbms_since "v9.0.0" >}} 분석 결과를 보관하려면 Linux, macOS, Windows의 Standard Edition에서
[파일 반출](/kr/dbms/files/export/)을 사용할 수 있습니다. 설치본에 Parquet용 Arrow, HDF5용 HDF5 라이브러리,
원격 저장용 libcurl 등 필요한 구성 요소가 포함돼 있는지 확인한 뒤
[`COPY TO FILE`](/kr/dbms/sql/syntax/copy-syntax/)을 실행하세요.

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[개인·Internal·External](/kr/dbms/stage/)의 이름과 권한은 인스턴스에서 관리합니다. `USE`로 논리 DB를 바꿔도 STAGE는 유지됩니다. 테이블 적재 권한과 직접 경로의 DIRECTORY·ENDPOINT 권한은 해당 DB에서 따로 확인하세요.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://`는 [machsql PUT·GET](/kr/dbms/reference/command-line-tools/machsql/#transfer-paths)에서 **클라이언트** 경로이고, [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/#paths)에서는 **DB 서버** 경로입니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)
