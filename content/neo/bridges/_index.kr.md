---
title: 브리지
type: docs
weight: 90
toc: true
---

외부 시스템의 위치와 데이터가 흐르는 방향부터 정합니다. 장비 메시지를 받으면 [MQTT](/kr/neo/bridges/mqtt/), 외부 DB의 기준값을 조회하면 [SQLite](/kr/neo/bridges/sqlite/) 예제를 보세요. 두 경로를 결합하는 [구독자 실습](/kr/neo/tutorials/mqtt-bridge-sqlite/)도 있습니다.

브리지는 machbase-neo가 외부 시스템과 상호 연동하도록 돕는 기능입니다.
예를 들어, 브리지를 통해 다른 DBMS에서 DDL·DML SQL을 실행하거나,
외부 MQTT 브로커에서 메시지를 수신할 수 있습니다.

### 이 장에서 다루는 내용

{{< children_toc />}}
