---
type: dbms
title: 테이블 타입 선택
weight: 10
toc: true
description: 이력을 남길 때, 업무 행을 변경할 때, 재시작 후 상태를 다시 만들 때의 선택 기준을 비교합니다.
nextstep: schema-design/schema-objects-definition
aliases:
  - /dbms/data-modeling-table-design/table-types-selection-type/
  - /dbms-9.0/data-modeling-table-design/table-types-selection-type/
---

{{< dbms_since >}}

같은 모터의 기록을 한곳에 모으기 전에 두 가지를 확인하세요.
입력할 때마다 **새 행을 남길지**와 다음 입력으로 **기존 행을 바꿀지**입니다.
여기에 재시작 후 남아야 할 값과 취소 단위를 더하면 후보를 좁힐 수 있습니다.

| 자료 | 먼저 고려할 유형 | 비교할 기준 |
|---|---|---|
| 모터 온도, 배관 위치별 두께 | [TAG](/kr/dbms/tables/tag/) | 반복되는 대상 이름과 시각 또는 거리로 조회 |
| 모터 경보, 수신한 패킷 | [LOG](/kr/dbms/tables/log/) | 사건마다 새 행을 추가하고 수신 순서로 추적 |
| 부품 재고와 출고 주문 | [TRANSACTION](/kr/dbms/tables/transaction/) | 여러 변경을 함께 확정하거나 취소하는지 확인 |
| 설비 ID와 설치 위치 | [LOOKUP](/kr/dbms/tables/lookup/) | 메모리에 상주할 수 있는 기준 정보인지 확인 |
| 화면에 표시할 현재 상태 | [VOLATILE](/kr/dbms/tables/volatile/) | 재시작 뒤 원본에서 재구성할 수 있는지 확인 |

[결정 흐름](#selection-decision) · [기능 비교표](#comparison-tag-log-rdb-volatile-lookup) · [TRANSACTION과 LOOKUP 비교](#comparison-rdb-vs-lookup)

<a id="table-types-type"></a>

여기서 영속성은 서버를 정상 종료하고 다시 시작해도 데이터가 유지되는 성질입니다. [데이터 모델 개념](/kr/dbms/concepts/concepts/#time-series)도 확인하세요.

## 선택 전에 작성할 데이터 설명

테이블 이름보다 먼저 한 행이 나타내는 사실을 한 문장으로 적습니다. 같은 설비에서 나온
데이터라도 “온도 측정 한 건”, “현재 운전 상태 한 건”, “정비 작업 한 건”은 서로 다른
행의 단위이며 키와 변경 방식도 달라집니다.

| 설계 질문 | 설비 모니터링에서 정할 내용 |
|---|---|
| 한 행은 무엇인가? | 센서 한 개의 측정 한 건인지, 설비의 현재 상태인지 구분 |
| 무엇으로 찾는가? | 센서 이름과 발생 시각, 설비 ID, 정비 작업 번호 |
| 값은 어떻게 변하는가? | 새 이력 추가, 잘못된 값 보정, 현재 행 덮어쓰기 |
| 함께 확정할 변경이 있는가? | 정비 작업 등록과 부품 수량 변경을 한 트랜잭션으로 묶을지 결정 |
| 얼마나 보관하는가? | 원본 기간, 집계 기간, 재시작 후 재생성 가능 여부 |
| 어느 정도의 크기인가? | 태그 수, 초당 행 수, 행 크기, 기준 정보와 인덱스의 메모리 사용량 |

예를 들어 온도 이력은 TAG, 알람 사건은 LOG, 설비 코드표는 LOOKUP이 후보입니다.
부품 재고 변경과 작업 등록을 함께 확정해야 하면 Standard Edition의 TRANSACTION을
검토합니다. 현재 상태 캐시는 원본에서 재구성할 수 있을 때 VOLATILE로 분리할 수 있습니다.
이들을 한 테이블로 합치기보다 각 행의 의미와 실패 시 복구 방법을 먼저 맞춥니다.

<a id="selection-decision"></a>

## 타입 선택 결정 가이드

아래 흐름으로 후보를 좁힌 뒤, 필요한 DML과 트랜잭션, 메모리 사용량, Edition 지원 여부를
비교표에서 확인합니다. 예를 들어 기준 정보라도 여러 변경을 하나의 트랜잭션으로 묶어야
한다면 LOOKUP 대신 TRANSACTION을 검토합니다.

### 결정 흐름

<figure class="dbms-figure">
<figcaption>한 행을 추가할지 바꿀지로 테이블 고르기</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="관측은 TAG, 사건은 LOG, 함께 변경하는 업무는 TRANSACTION, 기준표는 LOOKUP, 재생성할 상태는 VOLATILE을 검토합니다." viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg">
<title>한 행을 추가할지 바꿀지로 테이블 고르기</title>
<text x="113" y="29" class="flow-label">필요한 결과</text>
<text x="386" y="29" class="flow-label">한 행을 남기는 방법</text>
<text x="654" y="29" class="flow-label">첫 후보</text>
<path d="M205 88 H244 V65 H281 m-8 -6 8 6 -8 6 M244 88 V118 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<path d="M205 218 H244 V166 H281 m-8 -6 8 6 -8 6 M244 218 H281 m-8 -6 8 6 -8 6 M244 218 V270 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="18" y="56" width="187" height="69" rx="8" fill="var(--tint)"/>
<text x="111.5" y="88.5">누적 이력</text>
<text x="111.5" y="108.5" class="flow-detail">입력마다 한 건씩 추가</text>
<rect x="18" y="183" width="187" height="69" rx="8" fill="var(--mist)"/>
<text x="111.5" y="215.5">현재 값·업무 상태</text>
<text x="111.5" y="235.5" class="flow-detail">기존 행을 변경</text>
<rect x="282" y="45" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="70">시간·거리별 반복 관측</text>
<path d="M490 65 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="45" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="70">TAG</text>
<rect x="282" y="98" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="123">경보·재접속 등 사건</text>
<path d="M490 118 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="98" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="123">LOG</text>
<rect x="282" y="146" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="171">여러 변경을 함께 확정</text>
<path d="M490 166 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="146" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="171">TRANSACTION</text>
<rect x="282" y="198" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="223">재시작 후 유지할 기준표</text>
<path d="M490 218 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="198" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="223">LOOKUP</text>
<rect x="282" y="250" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="275">다시 만들 수 있는 상태</text>
<path d="M490 270 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="250" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="275">VOLATILE</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>누적 이력</strong><br>센서의 반복 관측은 TAG, 개별 경보와 사건은 LOG</div>
<div><strong>함께 확정하거나 취소할 업무</strong><br>Standard Edition의 TRANSACTION</div>
<div><strong>자주 참조할 현재 값</strong><br>재시작 후 유지할 기준표는 LOOKUP, 원본에서 재구성할 상태는 VOLATILE</div>
</div>
<p>한 설비에 여러 유형을 쓸 수 있습니다. 예를 들어 센서 이력은 TAG에 남기고 현재 상태만 VOLATILE에 표시합니다.</p>
</figure>

<details><summary>질문별로 선택 순서 펼치기</summary>

```text
데이터가 센서/기기 계측값인가?
  ├── YES → 시간축인가?    YES → TAG TABLE (BASETIME)
  │            거리축인가?  YES → TAG TABLE (BASEDISTANCE)
  └── NO  ↓

데이터가 이벤트/로그/패킷인가? (추가 전용)
  ├── YES → LOG TABLE
  └── NO  ↓

데이터가 코드 테이블/기준 정보인가? (반복 조회와 갱신)
  ├── YES → LOOKUP TABLE
  └── NO  ↓

데이터가 서버 재시작 시 폐기 가능한 인메모리 상태/캐시인가?
  ├── YES → VOLATILE TABLE
  └── NO  ↓

일반 관계형 업무 데이터 (UPDATE/DELETE/SELECT/INSERT 모두 필요)
  └── TRANSACTION TABLE
```

</details>

### 주요 판단 기준

| 질문 | 타입 |
|------|------|
| 시간 또는 거리 기반 계측값인가? | TAG |
| 원본 이벤트를 추가하고 오래된 구간만 정리하는가? | LOG |
| PRIMARY KEY가 필요한 기준 정보이며 반복 조회와 갱신하는가? | LOOKUP |
| 서버 재시작 시 데이터가 사라져도 되는가? | VOLATILE |
| 일반 관계형 업무 (INSERT/UPDATE/DELETE/SELECT)? | TRANSACTION |

### 조회와 갱신이 모두 필요하다면

수집 장치의 **원본 이력**을 TAG에 쌓고, 화면에서 매번 한 행만 읽기 위해 최신 상태를
VOLATILE에 둘 수 있습니다. 이때 원본과 캐시는 서로 다른 작업입니다. 원본을 쓴 뒤 캐시 갱신이 실패하면
어떤 시각의 값을 다시 읽고 기존 값과 비교할지 결정해야 합니다.
[현재 상태 캐시 실습](/kr/dbms/schema-design/patterns-modeling/#state-cache-status-modeling)에서 두 작업을 구분하세요.

### 주의사항

- 이벤트마다 고유한 이름을 태그 식별자로 사용하면 태그 수와 메타데이터가 계속 늘어납니다.
  반복 계측 대상이 없는 이벤트는 LOG 테이블을 검토합니다.
- LOG의 원본 행은 수정할 수 없습니다. 특정 업무 키의 행만 골라 지우는 일반 조건 DELETE도 지원하지 않습니다. `BEFORE`, `OLDEST`, `EXCEPT` 또는 전체 삭제의 범위를 [LOG 수명 관리](/kr/dbms/tables/log/operations-lifecycle/)에서 확인합니다.
- TRANSACTION은 Standard Edition에서 지원합니다. Cluster에서 기준표를 관리할 때는 LOOKUP의 메모리 한도와 트랜잭션 참여 여부를 먼저 확인합니다. 여러 문장의 일괄 롤백이 필요하면 LOOKUP만으로 그 요구를 충족할 수 없습니다.
- VOLATILE 테이블은 서버 재시작 시 데이터가 소멸됩니다.

<a id="comparison-tag-log-rdb-volatile-lookup"></a>

## 타입 비교표

### 기능 비교

| 항목 | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| DDL | `CREATE TAG TABLE` | `CREATE LOG TABLE` | `CREATE TABLE` / `CREATE TRANSACTION TABLE` / `CREATE TXN TABLE` | `CREATE VOLATILE TABLE` | `CREATE LOOKUP TABLE` |
| 주 용도 | 센서와 계측값 | 이벤트와 로그 | 관계형 업무 | 임시 집계 | 코드와 기준 |
| INSERT | O | O | O | O | O |
| UPDATE | Standard에서 태그·BASETIME 조건 필요 | X | 일반 조건 | 기본 키 일치 | WHERE 필수, 기본 키 수정 불가 |
| DELETE | O (BEFORE/조건/전체) | O (BEFORE/OLDEST/EXCEPT/전체) | O | O (PK 일치/전체) | O (일반 조건식/전체 삭제) |
| PRIMARY KEY | 필수 | X | 선택 | 선택 | 필수 |
| BASETIME | 필수 (시간축) | X | X | X | X |
| _arrival_time | X | 자동 추가 | X | X | X |
| 인덱스 | 태그와 축 접근, 지원되는 보조 인덱스 | BITMAP/KEYWORD/LSM | BTREE PK + 보조 인덱스 | 키와 보조 인덱스 | 키와 보조 인덱스 |
| 영속성 | O | O | O | X (메모리) | O |
| Cluster Edition | O | O | X | O | O |

Append API는 테이블뿐 아니라 SDK와 입력 경로에 따라 지원 범위가 달라집니다.
[SDK Append 지원표](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix)에서
사용하는 드라이버와 테이블 조합을 확인합니다.

### 스토리지 특성

| 항목 | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| 스토리지 | 컬럼형 | 컬럼형 | 행 기반 (관계형) | 메모리 | 영속 저장 + 전체 행 메모리 상주 |
| 용량 검토 기준 | 태그 수, 원본, ROLLUP, 보관 기간 | 원본, 검색 인덱스, 보관 기간 | 행, 인덱스, 트랜잭션 부하 | 전체 행과 인덱스의 메모리 크기 | 전체 행 및 인덱스의 메모리 크기와 재시작 적재 시간 |

메모리 테이블의 “작다”는 고정 행 수를 의미하지 않습니다. 행 폭, 가변 길이 값과 보조
인덱스를 포함해 실제 메모리 사용량을 측정합니다. 디스크 기반 테이블도 압축률이나
서버 사양만으로 처리량을 보장할 수 없으므로 대표 입력과 조회를 함께 실행합니다.

### TRANSACTION 테이블 제약

{{< dbms_since "v8.7.0" >}}

Standard Edition에서 한 컬럼 이상으로 정의합니다. [지원 범위](/kr/dbms/reference/support-scope-constraints/rdb/)에서
트랜잭션과 인덱스 조건을 확인하세요. 9.0에서 `TRUNCATE`의 커밋 동작이 바뀌었으므로
[삭제와 롤백](/kr/dbms/schema-design/alter-data-mutation-policy/#policy-truncate)을 먼저 비교하세요.

<a id="comparison-rdb-vs-lookup"></a>

## TRANSACTION vs LOOKUP 비교

TRANSACTION 테이블과 LOOKUP 테이블은 모두 관계형 데이터를 저장하지만, 대상 규모와 기능에 차이가 있습니다.

### 비교표

| 항목 | TRANSACTION 테이블 | LOOKUP 테이블 |
|------|-----------|--------------|
| DDL | `CREATE TRANSACTION TABLE` | `CREATE LOOKUP TABLE` |
| PRIMARY KEY | 선택 | 필수 |
| INSERT | O | O |
| UPDATE (WHERE 포함) | O | O |
| UPDATE (WHERE 없음) | O (전체 행) | X |
| DELETE | O | O |
| 명시적 트랜잭션 | 여러 문장을 COMMIT/ROLLBACK으로 제어 | 참여하지 않음, 문장별 변경 |
| 인덱스 | BTREE PK + 보조 인덱스 | 메모리 키와 보조 인덱스 |
| 데이터 규모 | 디스크 용량과 트랜잭션 부하로 검증 | 참조 데이터 조회와 갱신 부하로 검증 |
| JOIN 대상 | O | O |
| Cluster Edition | X | O |

### 선택 가이드

**TRANSACTION 테이블을 선택하는 경우**
- 명시적 트랜잭션과 관계형 DML이 필요한 데이터
- UPDATE, DELETE, INSERT, SELECT가 모두 필요한 일반 관계형 워크로드
- PRIMARY KEY 없이 다양한 컬럼 조합으로 조회하는 경우
- Standard Edition 환경

**LOOKUP 테이블을 선택하는 경우**
- 코드 테이블과 기준 정보
- PRIMARY KEY 조회와 단건 UPDATE/DELETE가 필요한 경우
- Cluster Edition 환경에서도 사용해야 하는 경우
- 실시간 기준 정보 갱신이 필요한 경우

### 예시

국가 코드는 이름 한 건을 수정하는 기준표입니다. 주문 이력은 금액과 수량의 변경 규칙을 함께 설계해야 합니다.
`country_code`와 `order_history`를 사용하지 않는 전용 Standard DB에서 한 문장씩 실행하세요.

```sql
-- LOOKUP: 국가 코드 테이블 (PK 조회와 조건 기반 UPDATE)
CREATE LOOKUP TABLE country_code (
    code   VARCHAR(4)   PRIMARY KEY,
    name   VARCHAR(64)
);
INSERT INTO country_code VALUES ('KR', 'Republic of Korea');
UPDATE country_code SET name = 'Korea' WHERE code = 'KR';
SELECT code, name FROM country_code WHERE code = 'KR';

-- TRANSACTION: 주문 이력 (대규모, 일반 UPDATE/DELETE 지원)
CREATE TRANSACTION TABLE order_history (
    order_id  LONG PRIMARY KEY,
    item_id   INTEGER,
    qty       INTEGER,
    amount    DECIMAL(18,2)
);
INSERT INTO order_history VALUES (12345, 501, 1, 12000.00);
UPDATE order_history SET qty = 10 WHERE order_id = 12345;
SELECT order_id, qty, amount FROM order_history WHERE order_id = 12345;
DELETE FROM order_history WHERE order_id = 12345;
SELECT COUNT(*) FROM order_history WHERE order_id = 12345;
```

| 조회 순서 | 기대하는 결과 |
|---|---|
| 국가 코드 변경 후 | `KR`, `Korea` |
| 주문 수량 변경 후 | 주문 12345, 수량 10, 금액 12000.00 |
| 주문 삭제 후 | 해당 주문 0건 |

테이블 생성이 실패했다면 뒤의 입력과 삭제를 진행하지 마세요. 같은 이름에 다른 컬럼을 가진
테이블일 수 있습니다. 마지막 건수 0만 보고 처리가 끝났다고 판단하지 말고 그 전에 바뀐 수량도 확인하세요.

이 예제에서 `amount`는 수량을 바꿔도 자동으로 재계산되지 않습니다. 실제 주문 모델에서는 단가, 수량, 합계의 관계와 함께 변경할 컬럼을 명시합니다.
실습을 끝내면 이 예제에서 만든 테이블만 `DROP TABLE`로 정리합니다.

## 상태와 시각 구분하기

{{< dbms_since "v9.0.0" >}}

가동 여부는 BOOLEAN, 생산일은 DATE, 매일 반복되는 시작 시각은 TIME으로 저장합니다. 예약표의 현지 일시는 TIMESTAMP WITHOUT TIME ZONE, 센서가
측정한 순간은 DATETIME을 사용합니다.

[타입별 범위와 제약](/kr/dbms/sql/types/)
