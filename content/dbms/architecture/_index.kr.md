---
type: dbms
title: 아키텍처
weight: 40
toc: true
description: 장비에서 한 건의 데이터가 생긴 뒤 어떤 경로를 거쳐 화면과 보고서에 도달하는지 살펴봅니다.
---

**아키텍처**는 DBMS가 요청을 받고, 데이터를 저장하고, 결과를 돌려주는 일을 어떤 구성 요소가 나눠 맡는지 보여
줍니다. 수집기는 새 값을 보내고 대시보드는 같은 서버에 최근 한 시간의 값을 요청합니다. 두 요청은 연결과 권한 확인을
거친 뒤 서로 다른 저장·조회 작업으로 이어집니다.

**Standard**는 한 서버 인스턴스에서 요청을 처리합니다. **Cluster**는 여러 노드가 요청 처리와 데이터
저장을 나눠 맡습니다. 처리 지연을 조사할 때는 클라이언트가 기다리는 시간과 서버가 데이터를 읽고 계산하는 시간을 구분하는
것이 출발점입니다.

{{< dbms-figure "standard" >}}

## 요청이 지나가는 경로

{{< dbms-cards >}}
architecture/standard|한 대의 현장 서버|연결, SQL 실행과 저장소의 역할
architecture/cluster|분산 배포|Broker, Warehouse, Coordinator, Deployer와 Lookup 역할
architecture/storage|저장소와 실행 계획|읽을 블록, 인덱스 후보와 정렬 비용의 관계
architecture/visibility|입력 직후의 조회|전송 완료, 저장, 조회 경로와 커밋의 차이
architecture/resources|메모리와 디스크|캐시, 정렬, 보존 기간과 백업 공간 산정
architecture/recovery|복구 경계|데이터를 잃을 수 있는 구간과 복구 시점 확인
{{< /dbms-cards >}}

구성도는 논리적인 역할을 설명합니다. 내부 파일 이름이나 처리 순서를 애플리케이션에서 계약으로
사용하지 마세요. 자세한 동작은 [테이블별 특성](/kr/dbms/tables/)과 [지원 범위](/kr/dbms/reference/support-scope-constraints/)에서 확인합니다.

## 현장 수집에서 중앙 분석까지 {#site-to-center}

{{< dbms-figure "edge" >}}

## STAGE {#global-stage}

{{< dbms_since "v9.0.0" >}} Standard Edition

[개인·Internal·External](/kr/dbms/stage/)의 이름과 권한은 인스턴스에서 관리합니다. `USE`로 논리 DB를 바꿔도 STAGE는 유지됩니다. 테이블 적재 권한과 직접 경로의 DIRECTORY·ENDPOINT 권한은 해당 DB에서 따로 확인하세요.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://`는 [machsql PUT·GET](/kr/dbms/reference/command-line-tools/machsql/#transfer-paths)에서 **클라이언트** 경로이고, [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/#paths)에서는 **DB 서버** 경로입니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)
