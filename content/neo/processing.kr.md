---
title: "TQL과 JSH로 조건에 맞는 행 찾기"
linkTitle: "데이터 처리"
weight: 40
toc: true
---

거래 가격, CPU 사용률, 관절 각도에 같은 필터를 적용해 봅니다. TQL로 저장된 값을 읽고 JSH로 작은 배열을 검사해 결과를 비교하세요.

{{< sector-links "process" >}}

## 따라 하기 · 펌프 진동 {#pump}

펌프 진동 속도가 **4 mm/s 이상**인 행을 골라봅니다. 4는 예제용 기준이며 실제 설비의 허용 기준은 현장 규격에 따릅니다.

## TQL로 시각과 값 유지하기 {#tql}

[입력 실습](/kr/neo/ingestion/) 또는 [준비 SQL](/kr/neo/storage/) 중 하나로 `EDGE_PUMP`를 준비합니다.
새 탭에서 **TQL**을 선택한 뒤 [pump-events.tql](/assets/industrial/pump-events.tql)을 실행하세요.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME")
FILTER(value(1) >= 4)
CSV()
```

```text
1767225603000000000,7.8
1767225604000000000,4.1
```

첫 열 `value(0)`은 시각을 나노초로 바꾼 값이고 `value(1)`은 진동 속도입니다.
`FILTER`는 두 번째 열을 검사하고 `CSV()`는 조건을 통과한 두 행을 출력합니다.
`>= 4`를 `>= 5`로 바꾸면 7.8 한 건이 남습니다. 원본 8건은 그대로입니다.

## JSH로 같은 조건 시험하기 {#jsh}

서버에 연결할 수 없을 때는 [pump.js](/assets/industrial/pump.js)를 내려받아 값만으로 로직을 확인하세요.
파일이 있는 디렉터리에서 `machbase-neo jsh -C @./pump.js`를 실행합니다.

```js
const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const hits = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: hits.length, peak: Math.max(...hits) }));
```

출력은 `{"count":2,"peak":7.8}`입니다. 시각이 필요한 분석에는 원래 행을 유지한 TQL 결과를 사용합니다.
센서 전압처럼 단위 변환이 필요하면 [MAP](/kr/neo/tql/map/), 여러 행을 요약하려면 [GROUP](/kr/neo/tql/group/),
외부 기기와 통신하려면 [JSH 모듈](/kr/neo/jsh/modules/)을 확인하세요.
