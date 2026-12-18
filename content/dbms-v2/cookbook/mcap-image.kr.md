---
type: dbms-v2
toc: true
title: 로봇 카메라 데이터의 첫 바이트 확인
weight: 190
description: 이미지 배열을 애플리케이션으로 전송하기 전에 첫 레코드의 데이터 길이와 형식을 확인합니다.
nextstep: cookbook/array-export
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[frame.mcap 압축 파일](/assets/dbms-9.0/dfq/frame.zip)을 서버의 `/tmp/`에 풉니다.
`/frame` 토픽에서 `data` 필드를 선택합니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/mcap-image.sql)

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS first_frame
FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
          'project.d=data', 'type.d=VARBINARY')
LIMIT 1;
```

## 결과 해석

| 원본 바이트 수 | 16진수 |
|---:|---|
| 4 | FFD8FFE0 |

이 실습 파일의 첫 레코드는 JPEG 서명으로 시작하는 **4바이트 표본**입니다. 이 표본 하나를 완성된 이미지로 열 수는 없습니다.
전체 카메라 사진을 추출할 때는 상세 실습의 `robot.mcap`을 사용하세요.

## 내 데이터에 적용할 때

TO_HEX는 눈으로 비교하기 위한 표현입니다. 파일로 저장할 때는 BINARY 또는 VARBINARY로 읽은 바이트를 그대로 기록합니다.

[실제 JPEG와 PNG 추출](/kr/dbms-v2/files/read/formats/mcap/#mcap-images)
