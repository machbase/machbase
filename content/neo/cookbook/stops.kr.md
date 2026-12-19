---
title: "상태 이벤트로 설비 정지 구간 확인하기"
linkTitle: "설비 정지 이력"
weight: 40
toc: true
---

설비가 상태가 바뀔 때만 이벤트를 보냅니다. 같은 날, 같은 시간대의 세 이벤트를 **TQL**에서 시간순으로 읽습니다.

## 실행하기 {#run}

[stops.tql](/assets/industrial/stops.tql)

```js
FAKE(csv('08:00,RUN\n08:02,STOP\n08:05,RUN'))
FILTER(value(1) == 'STOP')
CSV()
```

## 결과 읽기 {#result}

출력 `08:02,STOP`이 정지 시작입니다. `FILTER` 줄을 빼고 다시 실행하면 다음 RUN은 08:05입니다.
두 이벤트 사이의 정지 시간은 **3분**입니다. 다음 RUN이 없으면 종료 미확인 상태로 남기세요.
원인을 조사할 때에는 [정지 직전 관측](/kr/dbms/cookbook/before-stop/)과 [영상 동기화](/kr/neo/dashboard/video-panel/)로 이동합니다.
