---
type: dbms-v2
title: 아키텍처
weight: 40
toc: true
description: 장비에서 한 건의 데이터가 생긴 뒤 어떤 경로를 거쳐 화면과 보고서에 도달하는지 살펴봅니다.
---

{{< v2-figure "edge" >}}

## 요청이 지나가는 경로

{{< v2-cards >}}
architecture/standard|한 대의 현장 서버|연결, SQL 실행과 저장소의 역할
architecture/cluster|분산 배포|Broker, Warehouse, Coordinator, Deployer와 Lookup 역할
architecture/storage|저장소와 실행 계획|읽을 블록, 인덱스 후보와 정렬 비용의 관계
architecture/visibility|입력 직후의 조회|전송 완료, 저장, 조회 경로와 커밋의 차이
architecture/resources|메모리와 디스크|캐시, 정렬, 보존 기간과 백업 공간 산정
architecture/recovery|복구 경계|데이터를 잃을 수 있는 구간과 복구 시점 확인
{{< /v2-cards >}}

구성도는 논리적인 역할을 설명합니다. 내부 파일 이름이나 처리 순서를 애플리케이션에서 계약으로
사용하지 마세요. 자세한 동작은 [테이블별 특성](/kr/dbms-v2/tables/)과 [지원 범위](/kr/dbms-v2/reference/support-scope-constraints/)에서 확인합니다.
