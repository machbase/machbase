---
type: dbms-v2
toc: true
title: 연속 측정값과 SDK Append
weight: 20
description: 센서가 끊임없이 보내는 행을 처리할 때 앱에서 전달한 건수와 서버가 수락한 건수를 구분합니다.
---

{{< dbms_since >}}

## 수집기에서 한 배치가 지나가는 과정

{{< v2-path "한 배치의 처리" "연결" "대상 열 확인" "행 전송" "flush·close" "성공·실패 대조" >}}

센서 10대에서 1초마다 한 행씩 수집하는 예를 생각해 보세요.
한 분 동안 600행을 읽었다고 해서 DB에 600행이 들어갔다고 기록하면 안 됩니다.
네트워크 전송, 데이터 타입 변환, 테이블 제약과 버퍼 처리 중에 오류가 날 수 있기 때문입니다.

| 시점 | 남겨야 할 정보 |
|---|---|
| 수집 | 장비 키, 첫 번째와 마지막 순번, 원본 건수 |
| Append 열기 | 접속 DB와 대상 이름, 입력 순서와 타입 |
| 행 전송 | SDK 반환값과 오류 콜백, 실패한 행의 원본 위치 |
| 종료 | flush·close 결과, 성공 및 거부 건수 |
| 대조 | DB에서 조회한 시간 범위와 원본 키, 재처리할 행 |

## SDK 선택

[언어별 지원표](/kr/dbms-v2/connect/sdk-support-scope/)에서 해당 테이블과 서버 버전의 지원 여부를 먼저 확인하세요.
예를 들어 JDBC는 [Append API](/kr/dbms-v2/connect/jdbc/append-api/)에서 열 매핑과 종료 방법을 다룹니다.
선택한 열만 보내거나 파형을 저장할 때는 [선택 컬럼 및 배열](/kr/dbms-v2/connect/data-input-load-export/array-append/) 제약을 확인합니다.

## 실패했을 때

네트워크가 끊긴 시점에 마지막 요청이 이미 처리됐을 수 있습니다.
배치에서 고유한 장비와 순번을 기준으로 실제 저장 행을 대조하고, 추가 입력이 필요한 범위만 복구하세요.
Append 오류는 해당 SDK의 결과로 확인합니다. SQL 적재 전용 [V$INSERT_ERRORS](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors)에는 자동으로 쌓이지 않습니다.
