---
title: "모터 전류가 기준 이상인 행 찾기"
linkTitle: "모터 전류"
weight: 30
toc: true
---

10:00부터 1분 간격으로 2.1, 4.2, 4.5 A를 관측했습니다. **TQL**에서 두 번째 열을 숫자로 변환하고 예제 기준 4 A 이상인 행만 남깁니다.

## 실행하기 {#run}

[motor.tql](/assets/industrial/motor.tql)

```js
FAKE(csv('10:00,2.1\n10:01,4.2\n10:02,4.5'))
FILTER(parseFloat(value(1)) >= 4)
CSV()
```

## 결과 읽기 {#result}

`10:01,4.2`와 `10:02,4.5`가 남습니다. 기준을 4.5로 바꾸면 마지막 한 건만 남습니다.
관측 두 건 사이에 계속 기준을 넘었는지는 이 표본만으로 알 수 없습니다.
수집 주기부터 확인한 뒤 [직전 값과의 차이](/kr/dbms/cookbook/temperature-delta/)를 비교하세요.
