---
type: dbms-v2
title: "ALTER SYSTEM으로 서버 작업 제어"
weight: 50
toc: true
description: "변경하려는 대상과 범위를 정하고 조치 직후 무엇으로 정상 여부를 확인할지 선택합니다."
original: /kr/dbms/operations-configuration-recovery/alter-system/
---

{{< dbms_since >}}

| 상황 | 먼저 검토할 명령 | 적용 뒤 확인 |
|---|---|---|
| 특정 조회만 중단 | [CANCEL SESSION](#kill-cancel-session) | 대상 문장 종료와 기존 연결 재사용 |
| 특정 연결 종료 | [KILL SESSION](#kill-cancel-session) | 대상 연결 종료와 미확정 변경 결과 |
| 디스크 사용량 통계 불일치 | [CHECK DISK_USAGE](#check-disk-usage) | `V$STORAGE`의 LOG 파일 통계 |
| 파일 시스템 스냅샷 준비 | [FREEZE와 UNFREEZE](#freeze-unfreeze) | 쓰기 재개 여부 |
| 유효한 라이선스로 갱신 | [INSTALL LICENSE](#install-license) | 적용 에디션과 자원 설정 |
| 캐시를 비운 직후에만 느림 | [PVO](#flush-pvo-cache)와 [페이지 캐시](#flush-page-cache) 영향 | 실행 계획 재생성과 디스크 읽기 |

아래 명령은 목적별 대안입니다. 위에서부터 모두 실행하지 마세요.
현재 연결만 바꿀 때는 [ALTER SESSION](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-session)의 지원 범위를 확인합니다.

## 공통 절차

1. 현재 서버와 데이터베이스, 릴리스를 확인합니다.
2. 관련 세션, 문장, 백업, 체크포인트 상태를 기록합니다.
3. 다른 작업의 대기 가능성과 디스크 읽기·쓰기 및 메모리 영향을 확인합니다.
4. 유지보수 창과 실패 시 조치를 정합니다.
5. 실행 직후 결과와 관련 가상 테이블 및 로그를 확인합니다.

<a id="checkpoint"></a>

## CHECKPOINT

```text
ALTER SYSTEM CHECKPOINT;
```

체크포인트는 스토리지 I/O를 증가시킬 수 있습니다. 백업과 종료 전 필요성을 검토하고
동시 대량 입력과 쿼리 영향을 관찰합니다. 단순히 “느리다”는 이유로 반복 실행하지 않습니다.

<a id="check-disk-usage"></a>

## CHECK DISK_USAGE

```text
ALTER SYSTEM CHECK DISK_USAGE;
```

프로세스 중단이나 정전 뒤 LOG 파일 통계가 일치하지 않을 때
`V$STORAGE.DC_TABLE_FILE_SIZE`를 다시 계산합니다. 실행 전 파일 시스템과 마운트 상태를 확인하고
실행 후 수치와 로그를 대조합니다. 내부 파일을 직접 수정하지 않습니다.

이 명령은 Express의 조회 제한을 즉시 해제하는 절차가 아닙니다. `ERR-03038` 메시지에
`DBS storage`가 보이면 [Express 용량 확인](/kr/dbms-v2/troubleshooting/express-3038/)을 따릅니다.

<a id="install-license"></a>

## INSTALL LICENSE

기본 위치의 파일을 설치하거나 서버에서 읽을 수 있는 절대 경로를 지정합니다.
두 가지 중 하나만 선택합니다.

```text
ALTER SYSTEM INSTALL LICENSE;
ALTER SYSTEM INSTALL LICENSE = '/absolute/path/license.dat';
```

라이선스 파일의 출처, 대상 인스턴스, 에디션, 만료일을 확인합니다. 파일 내용은 문서와 로그에
복사하지 않고 권한을 제한합니다. 설치 뒤 `V$LICENSE_INFO`와 새 연결로 적용을 확인합니다.
에디션 변경에 따른 자원 설정의 적용 시점은 [라이선스 안내](/kr/dbms-v2/operations/license/)에서 확인하세요.

<a id="kill-cancel-session"></a>

## KILL과 CANCEL SESSION

`session_id`는 `V$SESSION.ID`입니다. `V$STMT`에서 대상 문장을 찾았다면
`SESS_ID`와 일치하는지 확인합니다. 문장 자체의 ID와 혼동하지 마세요.

현재 실행 중인 문장을 중단하고 연결을 유지할 때 사용합니다.

```text
ALTER SYSTEM CANCEL SESSION session_id;
```

해당 연결 자체를 종료해야 할 때만 별도로 사용합니다.

```text
ALTER SYSTEM KILL SESSION session_id;
```

먼저 `V$SESSION`과 `V$STMT`에서 사용자, 클라이언트 IP, SQL, 상태를 확인합니다. `CANCEL`은 실행
중 문장 중단을 우선 시도할 때, `KILL`은 연결 자체를 종료해야 할 때
검토합니다. 트랜잭션, Appender, 애플리케이션 재시도가 만드는 중복과 롤백 영향을
확인합니다.

<a id="freeze-unfreeze"></a>

## FREEZE와 UNFREEZE

```text
ALTER SYSTEM FREEZE;
ALTER SYSTEM UNFREEZE;
```

`FREEZE`는 DML을 일시 중지하고 `UNFREEZE`는 재개합니다.
[온라인 백업](/kr/dbms-v2/operations/admin/backup-restore-mount/)으로 요구 사항을 충족할 수 없는
파일 시스템 스냅샷 절차에서만 검토합니다.
실행 전 허용되는 읽기 및 쓰기 범위와 최대 freeze 시간을 정하고, 어떤 오류 경로에서도
`UNFREEZE`를 실행할 담당자와 확인 절차를 준비합니다. 실패했을 때도 쓰기 재개와 지연된 요청의 처리 결과를 확인합니다.

<a id="flush-ager"></a>

## FLUSH AGER

```text
ALTER SYSTEM FLUSH AGER;
```

삭제된 공간의 정리 지연을 조사할 때 사용 여부를 검토합니다. 보존 정책과 DELETE 상태와
스토리지 여유를 먼저 확인하고, 정상 백그라운드 작업을 반복 강제하지 않습니다.

<a id="flush-pvo-cache"></a>

## FLUSH PVO_CACHE

```text
ALTER SYSTEM FLUSH PVO_CACHE;
```

캐시된 실행 계획을 비우면 이후 쿼리가 다시 파싱되고 최적화됩니다. 스키마와 실행 계획 문제를
분리 진단할 때만 실행하고, 동시 쿼리의 지연 시간 일시적 급증을 관찰합니다. 캐시 flush를
지속적인 성능 문제의 해결책으로 사용하지 않습니다.

<a id="flush-sys-stat"></a>

## FLUSH SYS_STAT

```text
ALTER SYSTEM FLUSH SYS_STAT;
```

누적 통계를 초기화하기 전에 필요한 기준값을 저장합니다. 초기화 시각을 모니터링에
기록해 변화율 계산과 장애 분석이 왜곡되지 않게 합니다.

<a id="flush-page-cache"></a>

## FLUSH PAGE_CACHE

```text
ALTER SYSTEM FLUSH PAGE_CACHE;
```

페이지 캐시를 비우면 이후 조회가 데이터를 다시 읽어야 할 수 있습니다. 캐시를 채우기 전후의
차이는 [캐시·메모리 진단](/kr/dbms-v2/operations/tuning/cache-tuning-memory/)에서 확인합니다.
운영 최대 부하 중에 반복 실행하지 마세요.

## 권한과 감사

최소 관리자 계정으로 실행하고 명령, 대상, 시각, 실행자, 사유, 결과를 감사 기록에
남깁니다. 예제의 세션 ID, 경로, 설정 속성 값을 그대로 운영 명령으로 사용하지 않습니다.
