---
type: dbms
title: 입력 파일 형식
weight: 40
toc: true
description: 센서 기록, 파일 안의 배열, 로봇 메시지와 학습 데이터 등 10개 형식의 조회 단위를 비교합니다.
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/formats/
  - /dbms-9.0/dfq/formats/
---

{{< dbms_since "v9.0.0" >}}

**입력 파일 형식**은 파일의 바이트를 레코드와 필드로 구분하는 규칙입니다. CSV는 구분자와 줄바꿈으로 열과 행을
표시하고, Parquet는 열별로 저장된 값과 타입 정보를 이용해 행을 구성합니다. 이 차이에 따라 파일을 열 때 지정할
옵션과 조회 결과의 구조가 달라집니다.

같은 `READ()`를 사용해도 SQL 한 행이 뜻하는 단위는 다릅니다.
예를 들어 MCAP 한 메시지에는 수천 개의 바이트가 들어 있을 수 있고, JSON 한 문서가 여러 측정 행이 될 수 있습니다.
결과를 집계하기 전에 아래에서 **행의 기준**과 **선택할 대상**을 확인하세요.

{{< dbms-cards >}}
files/read/inspect|파일 안에 무엇이 있는지 모름|DESC와 mode=list로 선택할 대상부터 확인
files/read/read-options|옵션은 알지만 조합이 어려움|target, project, type, row를 구분해서 설정
files/read/multiple-files|여러 날짜의 파일을 한 번에 분석|입력 목록, 열 일치 기준, 압축 처리 확인
files/export/formats|저장한 파일을 다시 열기|출력 형식별 NULL과 숫자 배열을 복원
{{< /dbms-cards >}}

## 입력 형식별 선택

같은 이름의 옵션도 형식에 따라 기본값과 허용 조합이 다릅니다. [센서 예제 파일](/assets/dbms-9.0/dfq/samples.zip)은
DB 서버에 준비합니다. 각 페이지의 **작업별 빠른 찾기**에서 예제 SQL과 결과로 이동할 수 있습니다.

| 형식 | 행 또는 조회 대상 |
|---|---|
| [CSV](/kr/dbms/files/read/formats/csv/) | 구분자, 헤더, 인코딩과 컬럼 타입을 조합해 행을 읽습니다 |
| [TSV](/kr/dbms/files/read/formats/tsv/) | 탭으로 구분된 입력을 독립적인 TSV 형식으로 읽습니다 |
| [JSON](/kr/dbms/files/read/formats/json/) | 객체는 한 행, 최상위 배열은 원소별 행으로 읽습니다 |
| [JSONL](/kr/dbms/files/read/formats/jsonl/) | 각 비어 있지 않은 줄을 부모 레코드로 읽습니다 |
| [Parquet](/kr/dbms/files/read/formats/parquet/) | 선언된 컬럼 타입과 중첩 STRUCT/LIST를 보존해 조회합니다 |
| [NPY](/kr/dbms/files/read/formats/npy/) | NumPy 배열의 dtype과 shape에 따라 SQL 행 및 컬럼을 만듭니다 |
| [NPZ](/kr/dbms/files/read/formats/npz/) | ZIP 안의 NPY 배열을 선택해 조회합니다 |
| [MCAP](/kr/dbms/files/read/formats/mcap/) | 파일 안의 메시지, 토픽, 스키마, 첨부, 메타데이터를 선택합니다 |
| [HDF5](/kr/dbms/files/read/formats/hdf5/) | dataset 하나 또는 같은 그룹 바로 아래의 데이터셋들을 열로 묶어 조회합니다 |
| [LeRobot](/kr/dbms/files/read/formats/lerobot/) | 서버에 준비한 LeRobot v2.1/v3.0 디렉터리를 하나의 데이터셋으로 읽습니다 |

## 입력 형식에서 출력 형식으로

`READ`는 위 10개 형식을 지원합니다. [`COPY TO FILE`로 저장하는 8개 형식](/kr/dbms/files/export/formats/)에는
MCAP과 LeRobot이 포함되지 않습니다. 두 형식에서는 필요한 데이터를 먼저 읽은 뒤
[다른 파일로 변환](/kr/dbms/files/export/conversion/)하거나 [이미지의 바이트를 앱으로 추출](/kr/dbms/files/read/clients/#save-images)합니다.

[필드의 바이트를 BINARY로 읽기](/kr/dbms/files/read/read-options/#binary-fields) · [MCAP에서 JPEG와 PNG 추출하기](/kr/dbms/files/read/formats/mcap/#mcap-images)
