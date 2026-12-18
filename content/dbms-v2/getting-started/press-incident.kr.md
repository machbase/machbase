---
type: dbms-v2
toc: true
title: 실습 · 정지 경보 한 건에서 정비 기록까지
weight: 3
description: 한 설비의 정지 시각을 기준으로 모터 온도와 진동, 설비 대장, 작업 이력과 점검 문서를 차례로 확인합니다.
nextstep: cookbook
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`PRESS-07`의 모터가 2026년 3월 1일 오전 10시에 멈췄습니다. 경보가 울릴 때 관제 화면에는
**72°C**가 표시됐지만, 나중에 만든 보고서에는 정지 직전 온도가 **79°C**로 나옵니다.
기록을 수정한 사람이 없는데 두 값이 달라진 이유를 찾아봅니다.

{{< v2-lab "press" "경보 시각을 고정하고 수신 마감 시각 바꾸기" >}}

위 실습에서 정지 2초 뒤와 3초 뒤를 차례로 고르세요.
가로축은 정지 시각과의 차이입니다. 원은 측정, 사각형은 현장 앱의 수신, 점선은 아직 받지 못한 기록입니다.
값이 도착하는 순서와 장비에서 측정한 순서가 다릅니다.

## 1. 설비 한 대의 자료 준비 {#prepare}

같은 연결과 시간대를 유지합니다. 다음 세 파일 중 **첫 파일만 먼저** 실행하세요.
새 실습 DB에서 아래 표의 이름이 이미 사용 중이면 다른 실습 DB를 선택합니다.
`machsql`을 사용하는 방법은 [첫 연결과 SQL 실행](/kr/dbms-v2/getting-started/quick-start/)을 참고하세요.

| 순서 | 실행 파일 | 확인할 내용 |
|---|---|---|
| 시작 | [press-setup.sql](/assets/dbms-v2/start/press-setup.sql) | 테이블 5개 생성과 10행 입력. 처음 한 번만 실행 |
| 조회 | [press-inspect.sql](/assets/dbms-v2/start/press-inspect.sql) | 아래 2~5단계와 같은 SQL. 입력 없이 다시 조회 가능 |
| 마무리 | [press-finish.sql](/assets/dbms-v2/start/press-finish.sql) | 실습이 모두 끝난 뒤에만 실행 |

| 테이블 | 이 사례의 역할 | 사용한 이유 |
|---|---|---|
| `ED9_EVENT` · LOG | 701번 정지 이벤트 1건 | 경보가 발생할 때마다 새 행을 기록 |
| `ED9_READING` · TAG | 온도와 세 축 진동 기록 3건 | 장비별 측정 시각과 수신 시각을 함께 보관 |
| `ED9_MACHINE` · LOOKUP | PRESS-07의 모델과 설치 위치 1건 | 설비 코드로 현재 정보를 조회 |
| `ED9_WORK` · TRANSACTION | 부품 작업 2건 | 작업 번호를 기준으로 처리 상태를 변경하는 업무 데이터 |
| `ED9_NOTES` · TRANSACTION | 모델별 정비 문서 3건 | 모델과 문서 버전, 검색용 벡터를 같은 행에 저장 |

<details>
<summary>테이블 정의 확인하기</summary>

아래 정의는 준비 SQL에 들어 있습니다. 먼저 실행했다면 다시 만들지 마세요.

```sql
CREATE LOOKUP TABLE ED9_MACHINE (
    code VARCHAR(24) PRIMARY KEY, model VARCHAR(16), cell VARCHAR(16)
);
CREATE LOG TABLE ED9_EVENT (
    event_id INTEGER, code VARCHAR(24), occurred_at DATETIME, kind VARCHAR(16)
);
CREATE TAG TABLE ED9_READING (
    name VARCHAR(24) PRIMARY KEY, ts DATETIME BASETIME,
    temp DOUBLE SUMMARIZED, received_at DATETIME, vib DOUBLE[3]
);
CREATE TRANSACTION TABLE ED9_WORK (
    job_id INTEGER PRIMARY KEY, code VARCHAR(24), closed_at DATETIME, part VARCHAR(32)
);
CREATE TRANSACTION TABLE ED9_NOTES (
    doc_id INTEGER PRIMARY KEY, model VARCHAR(16), revision INTEGER, body TEXT,
    embedding VECTOR(3) PROPERTY(EMBEDDING_SPACE='press-demo')
);
```

</details>

### 비교할 세 관측

| 행 | 측정 시각 `ts` | 수신 시각 `received_at` | 온도 | X·Y·Z 진동 속도(mm/s) |
|---|---|---|---:|---|
| A | 09:59:55 | 09:59:56 | 72°C | `[1.2, 1.8, 0.7]` |
| B | 09:59:59 | 10:00:03 | 79°C | `[1.3, 2.9, 0.8]` |
| C | 10:00:01 | 10:00:02 | 82°C | `[1.4, 3.2, 0.8]` |

`received_at`은 실습을 위해 고정한 **현장 앱의 수신 시각**입니다.
직접 입력한 현재 시각이나 DB 내부의 `_ARRIVAL_TIME`을 사용하지 않습니다.
실습에서는 앱이 수신하자마자 화면에 반영할 수 있다고 가정합니다.

## 2. 정지 당시의 화면 재현 {#visible}

먼저 정지 시각까지 수신한 행만 남깁니다. 그중에서 정지 시각과 같거나 앞선
최근 5분 이내의 관측 하나를 [ASOF JOIN](/kr/dbms-v2/query/joins/asof/)으로 찾습니다.

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN (
    SELECT * FROM ED9_READING
    WHERE received_at <= TO_DATE('2026-03-01 10:00:00')
) r TIMESTAMP(ts)
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| 경보 | 측정 시각 | 수신 시각 | 온도 | Y축 |
|---:|---|---|---:|---:|
| 701 | 09:59:55 | 09:59:56 | 72°C | 1.8 mm/s |

- `TIMESTAMP(occurred_at)`으로 LOG에서 경보 발생 시각을 고릅니다.
- 수신 조건은 **오른쪽 하위 쿼리 안에** 둡니다. 조인이 끝난 뒤 조건을 검사하면 늦은 행을 제거한 뒤 A를 다시 선택하지 않습니다.
- `vib[1]`은 세 축 중 두 번째 원소입니다. 배열 이름 바로 뒤에 번호를 씁니다.
  [배열 위치 지정](/kr/dbms-v2/sql/types/array/)에서 이름이 겹칠 때의 처리도 확인하세요.

## 3. 늦게 받은 값까지 반영 {#history}

수신 마감 조건을 제거하고 세 행을 모두 사용합니다. TAG 원본에는 `ts`가 기본 시간축으로 지정돼 있습니다.

```sql
SELECT e.event_id, r.ts, r.received_at, r.temp, vib[1] AS y_axis
FROM ED9_EVENT e TIMESTAMP(occurred_at)
ASOF JOIN ED9_READING r
ON e.code = r.name TOLERANCE 5m
WHERE e.event_id = 701;
```

| 경보 | 측정 시각 | 수신 시각 | 온도 | Y축 |
|---:|---|---|---:|---:|
| 701 | 09:59:59 | 10:00:03 | 79°C | 2.9 mm/s |

B는 경보가 울리기 1초 전에 측정했습니다. C는 B보다 먼저 도착했어도
정지 후의 측정이므로 두 쿼리에서 모두 제외됩니다. **당시의 판단 근거를 감사할 때**는 수신 시각을,
**기계의 과거 상태를 분석할 때**는 측정 시각을 확인하세요.

## 4. 정지 전 마지막 작업 찾기 {#work}

경보를 설비 코드로 대장과 연결하고, 정지 전에 끝난 작업 중 가장 최근 작업을 하나 고릅니다.

```sql
SELECT e.code, m.model, m.cell, w.job_id, w.part, w.closed_at
FROM ED9_EVENT e
JOIN ED9_MACHINE m ON e.code = m.code
JOIN ED9_WORK w ON w.code = e.code AND w.closed_at <= e.occurred_at
WHERE e.event_id = 701
ORDER BY w.closed_at DESC, w.job_id DESC
LIMIT 1;
```

| 코드 | 모델 | 설치 위치 | 작업 번호 | 부품 | 완료 시각 |
|---|---|---|---:|---|---|
| PRESS-07 | MX7 | LINE-A | 21 | 베어링 | 2026-02-28 15:00:00 |

22번 필터 작업은 11시에 끝났으므로 정지 전 기록에서 빠집니다.
이 사례는 경보 한 건만 조회합니다. 여러 건을 조회하면 `LIMIT 1`이 전체에서 한 행만 남기므로,
경보마다 한 개씩 찾으려면 별도의 [그룹별 조회](/kr/dbms-v2/query/latest/)가 필요합니다.

## 5. 해당 모델의 점검 문서 찾기 {#notes}

앞에서 확인한 `MX7` 모델의 문서로 후보를 제한합니다.
실습에 쓰는 세 숫자는 거리 계산을 확인하기 위한 예시입니다. 외부 모델이나 API 키가 필요하지 않습니다.

```sql
SELECT r.doc_id, r.revision, r.body, r.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE ED9_NOTES, VECTOR embedding, QUERY_VECTOR TO_VECTOR('[1,0,0]', 3),
    SPACE 'press-demo', METRIC COSINE, MODE EXACT, FILTER(model='MX7'), TOP_K 2
) r ORDER BY r.__SEARCH_VECTOR_DISTANCE, r.doc_id;
```

| 문서 번호 | 개정 | 문서 내용 | 코사인 거리 |
|---:|---:|---|---:|
| 301 | 4 | 모터 진동과 베어링 점검 이력 | 약 0.02986 |
| 302 | 2 | 전원 표시와 통신 상태 | 1 |

303번은 질문 벡터와 일치해도 `MX8`용이라 제외됩니다.
실제 서비스에서는 [동일한 모델로 문서와 질문을 벡터화](/kr/dbms-v2/ai-search/document-rag/)하고,
열람 권한과 유효한 개정판을 확인해야 합니다. 검색 순위만으로 원인을 확정할 수 없습니다.

## 6. 필요할 때만 보고용 파일 저장 {#report}

[press-export.sql](/assets/dbms-v2/start/press-export.sql)의 경로 두 곳을 서버에서 쓸 수 있는 새 파일 이름으로 바꿉니다.
아래는 3단계에서 확인한 측정값만 CSV로 전달하는 예입니다. 원본 진동 배열이나 문서 본문은 포함하지 않습니다.

```sql
COPY (
    SELECT e.event_id, e.code, r.temp, vib[1] AS y_axis
    FROM ED9_EVENT e TIMESTAMP(occurred_at)
    ASOF JOIN ED9_READING r
    ON e.code = r.name TOLERANCE 5m
    WHERE e.event_id = 701
) TO FILE '/srv/export/press-701.csv' FORMAT CSV;

SELECT event_id, code, temp, y_axis
FROM READ('/srv/export/press-701.csv', 'format=csv', 'header=true');
```

[파일을 다시 읽으면](/kr/dbms-v2/files/read/formats/csv/) `701, PRESS-07, 79, 2.9` 한 행이 나옵니다.
보고서를 공유할 때는 늦게 도착한 행을 반영한 값임을 같이 알려 주세요.

## 실습 정리

직접 만든 다섯 테이블인지 확인하고 [정리 SQL](/assets/dbms-v2/start/press-finish.sql)을 실행합니다.
CSV는 남습니다. 출력 단계를 반복할 때는 새 파일 경로를 사용하세요.

[원본 시각과 수신 시각](/kr/dbms-v2/concepts/concepts/) · [모터별 온도 변화](/kr/dbms-v2/getting-started/first-query/) · [정비 문서 혼합 검색](/kr/dbms-v2/cookbook/hybrid-search/)
