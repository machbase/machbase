---
type: dbms
title: VOLATILE 재시작 후 캐시 재구성
weight: 70
toc: true
description: 첫 설치와 재시작을 구분하고 원본에서 장치별 최신 상태를 적재한 뒤 건수와 시각을 검증합니다.
nextstep: tables/volatile/constraints-errors-troubleshooting
aliases:
  - /dbms/volatile-table-usage/operations-lifecycle/
  - /dbms/volatile-table-usage/memory-lifecycle/
  - /dbms/volatile-table-usage/restart-data-loss/
  - /dbms/volatile-table-usage/memory-monitoring-cache-rebuild/
  - /dbms-9.0/volatile-table-usage/operations-lifecycle/
  - /dbms-9.0/volatile-table-usage/memory-lifecycle/
  - /dbms-9.0/volatile-table-usage/restart-data-loss/
  - /dbms-9.0/volatile-table-usage/memory-monitoring-cache-rebuild/
---

{{< dbms_since >}}

서버를 다시 시작하자 화면에서 모든 장치가 사라졌습니다.
원본 이력이 남아 있다면 장치별 마지막 값을 다시 읽어 캐시를 채우세요.
**캐시가 비어 있는 동안은 상태를 미확인으로 표시**합니다. 장치 전체가 멈춘 것으로 표시하면 잘못된 경보를 낼 수 있습니다.

{{< dbms-path "재시작 뒤 서비스 복구" "정의 확인" "기준 시각 결정" "원본 재적재" "건수·표본 대조" "수집 재개" >}}

<a id="operations-volatile-lifecycle"></a>
<a id="lifecycle-memory"></a>

## 데이터 생명주기

1. 처음 설치할 때 테이블 정의를 만듭니다. 재시작한 서버에서는 기존 정의를 먼저 확인합니다.
2. 필요하면 영속 원본에서 초기 데이터를 적재합니다.
3. 애플리케이션이 조회와 갱신을 시작합니다.
4. 보존해야 할 결과는 영속 테이블에 기록합니다.
5. 서버가 종료되면 데이터가 소멸합니다. 테이블 정의는 남습니다.

<a id="operations-volatile-session-scope"></a>

## 세션 공유

VOLATILE 테이블은 서버 수준에서 공유됩니다. 한 세션이 입력한 행을 다른 세션이 조회할 수 있습니다.
연결을 종료해도 행은 그대로 남습니다. 장치 ID가 공장마다 반복된다면 캐시 키에 공장 정보도 포함하세요.

<a id="operations-volatile-flush"></a>

## 영속 데이터와의 경계

VOLATILE에는 원본에서 재생성 가능한 최신 상태나 중간 결과만 둡니다. 감사 기록, 원본 이벤트,
복구할 수 없는 결과는 TAG, LOG, LOOKUP 또는 TRANSACTION 테이블에 저장합니다. 복사 SQL은
원본과 대상의 컬럼, 중복 처리, 실행 주기를 포함해 별도의 작업으로 관리합니다.

<a id="operations-volatile-restart"></a>
<a id="data-loss"></a>

## 재시작 절차

- 테이블이 있는지 확인합니다. 재시작만으로는 정의가 사라지지 않으므로 보통 새로 만들지 않습니다.
- 영속 원본이 있으면 정의된 기준 시점의 데이터만 적재합니다.
- 예상 행 수와 최신 시각을 확인합니다.
- 검증이 끝난 뒤 수집기와 애플리케이션 쓰기를 재개합니다.
- 재구성이 실패하면 빈 캐시 상태에서 서비스가 안전하게 동작하는지 확인합니다.

<figure class="dbms-figure">
<figcaption>서버 재시작 뒤 장치 두 대의 상태를 다시 채우는 순서</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="캐시의 두 행은 재시작하면 사라집니다. 남아 있는 원본에서 장치별 최신 상태를 적재하고 값과 시각을 확인합니다." viewBox="0 0 760 235" xmlns="http://www.w3.org/2000/svg">
<title>서버 재시작 뒤 장치 두 대의 상태를 다시 채우는 순서</title>
<text x="117" y="28" class="flow-label">재시작 전</text>
<text x="381" y="28" class="flow-label">재시작 직후</text>
<text x="647" y="28" class="flow-label">검증 후</text>
<rect x="18" y="43" width="200" height="73" rx="8" fill="var(--mist)"/>
<text x="118" y="77.5">DEV-01 · 42.5</text>
<text x="118" y="97.5" class="flow-detail">DEV-02 · 0</text>
<rect x="275" y="43" width="210" height="73" rx="8" fill="var(--sand)"/>
<text x="380" y="77.5">캐시 0행</text>
<text x="380" y="97.5" class="flow-detail">테이블 정의 유지</text>
<rect x="542" y="43" width="200" height="73" rx="8" fill="var(--tint)"/>
<text x="642" y="77.5">캐시 2행</text>
<text x="642" y="97.5" class="flow-detail">두 값과 측정 시각 확인</text>
<path d="M218 79 H274 m-8 -6 8 6 -8 6" fill="none" stroke="var(--c)" stroke-width="2"/>
<path d="M485 79 H541 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="18" y="170" width="724" height="47" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="380" y="199">영속 원본 · 장치 식별자, 측정 시각과 값</text>
<path d="M513 170 V81 m-6 8 6 -8 6 8" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="381" y="146" class="flow-label">장치별 최근 값 다시 적재</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>재시작 전</strong><br>DEV-01은 42.5, DEV-02는 0</div>
<div><strong>재시작 직후</strong><br>정의만 남아 0행. 장치 상태는 미확인</div>
<div><strong>원본 재적재 뒤</strong><br>최근 값 42.5와 0을 모두 조회하고 측정 시각 대조</div>
</div>
<p>원본에서 캐시를 채우는 절차를 따로 준비해야 합니다. 정상 측정값 0을 빈 캐시나 미수신 상태로 처리하지 마세요.</p>
</figure>

### 장치 두 대의 초기 적재 결과 판정

[조회 실습](/kr/dbms/tables/volatile/query-analysis/)과 같이 `DEV-01`에 마지막 값 42.5, `DEV-02`에 마지막 값 0이 있습니다.
서버를 재시작한 뒤 두 행을 다시 채우는 상황입니다.

| 확인 결과 | 조치 |
|---|---|
| 테이블은 있지만 0행 | 원본을 읽는 초기 적재 절차 확인 |
| 1행만 적재됨 | 0을 결측으로 간주해 `DEV-02`를 누락했는지, 두 장치가 같은 키를 썼는지 확인 |
| 2행이지만 시각이 이전 값 | 같은 키에 오래된 자료를 나중에 덮어썼는지 확인 |
| 두 행의 최근 시각과 값이 원본과 일치 | 초기 적재 뒤 밀린 입력을 순서대로 반영하고 정상 수집 재개 |

재구성 중에도 현장 데이터가 계속 발생한다면 기준 시각 뒤의 메시지를 어디에 보관했다가 어떻게 적용할지 정하세요.
데이터가 늦게 도착할 수 있으므로 장치별 측정 시각과 같은 시각을 구별할 순번까지 대조합니다.

<a id="operations-volatile-checklist"></a>

## 운영 체크리스트

- 초기 적재 SQL을 형상 관리합니다. 최초 구축용 생성 SQL도 함께 보관합니다.
- 스크립트를 운영 계정과 실제 접속 정보로 사전 검증합니다.
- 행 수와 메모리 한도를 관찰합니다.
- 보존이 필요한 데이터가 VOLATILE에만 남지 않도록 점검합니다.
- 재시작 훈련에서 적재와 검증 순서를 확인합니다.

## 메모리 확인과 캐시 재구성

```sql
SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
SELECT * FROM V$SYSMEM;
SELECT * FROM V$SESMEM;

SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

배포 버전의 뷰 정의를 확인하고 장치 수와 값, 인덱스를 추가하기 전후의 메모리 사용량을 비교합니다.
`VOLATILE_TABLESPACE_MEMORY_MAX_SIZE`는 [LOOKUP과 공유하는 한도](/kr/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)입니다.
재적재 중 필요한 메모리도 함께 계산하세요.
