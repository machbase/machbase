---
type: dbms-v2
toc: true
title: 매뉴얼 변경 이력
weight: 20
description: 문서에 추가된 실습과 수정한 설명을 정리합니다. 제품 출시 일자와는 별도입니다.
---

## 한국어 통합v2 첫 개편

| 주제 | 새로 읽을 수 있는 내용 |
|---|---|
| 제품 소개 | [에지의 모터 한 대](/kr/dbms-v2/getting-started/edge-platform/)에서 측정값과 정비 이력을 연결하는 과정 |
| 빠른 시작 | [첫 센서](/kr/dbms-v2/getting-started/first-sensor/)에서 [두 모터](/kr/dbms-v2/getting-started/first-query/)로 확장해 최신값과 직전 대비 변화량을 확인하고 Python으로 요약 |
| SQL | [문법 그림](/kr/dbms-v2/sql/grammar/)과 [함수별 독립 예제](/kr/dbms-v2/sql/functions/) |
| 분석 | [시간축에서 JOIN 비교](/kr/dbms-v2/query/joins/)와 [여섯 가지 원본 선택 방식](/kr/dbms-v2/query/subsample/) |
| 운영 | [Express의 경고와 조회 제한 판정](/kr/dbms-v2/operations/license/)과 [오류 3038](/kr/dbms-v2/troubleshooting/express-3038/) |
| 분야별 활용 | [스마트팩토리, 에너지, 로봇과 AI 실습](/kr/dbms-v2/cookbook/) |

## 사용 중 주의할 정정 사항

- [CSV](/kr/dbms-v2/files/read/formats/csv/#example-9)와 [TSV](/kr/dbms-v2/files/read/formats/tsv/#example-9)의 소수점 쉼표 옵션에서 불필요한 줄바꿈을 제거했습니다. 입력값 두 건의 합은 3,234.75입니다.
- [보관 이미지의 마운트](/kr/dbms-v2/operations/admin/backup-restore-mount/)와 논리 DB 접속 전환을 구분했습니다.
- [설치 검증](/kr/dbms-v2/operations/install/validation-checklist/)에서 작업한 테이블만 정리하도록 데이터 확인과 삭제를 분리했습니다.
- [함수 사전](/kr/dbms-v2/sql/functions/)의 실행 예제와 전체 구문을 함께 볼 수 있습니다. `Mach>`가 있는 블록은 입력과 결과를 함께 표시한 콘솔 기록입니다.
