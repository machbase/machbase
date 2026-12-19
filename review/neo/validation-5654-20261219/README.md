# Machbase Neo 매뉴얼 예제 검증

2026년 12월 19일 · 검증 원문 [e868a9ae](https://github.com/machbase/machbase/commit/e868a9ae384f20402196f6d31b319df9f7b531bc) · `169-manual-for-v8.9`

[검색 가능한 보고서와 대시보드 화면](neo-verification-5654.html) · [전체 검증 내역 Excel](neo-verification-5654.xlsx)

**여섯 분야의 기본 실습은 통과했다. 기존 매뉴얼과 실행 환경 전반에서 원인별로 31개 보완·확인 항목을 찾았다.**
우선순위는 P1 14건 · P2 14건 · P3 3건이다. 18개는 지정 서버 또는 연결된 MQTT 브로커에서 직접 관찰한 근거가 있고,
13개는 보충 검증에서 확인한 내용이다. 우선순위는 이번 검수에서 사용할 분류다.

## 먼저 확인할 문제

1. **APPEND 실패 후 재전송 위험**. 선 그래프에 98/100행, FFT에 10,000/10,001행이 남았다.
   HTTP 상태, `success`, 세부 메시지와 실제 행 수를 함께 확인한다. 전체 재전송 전에 누락과 중복을 대조한다.
2. **정밀도와 타입 바인딩**. 나노초 시각은 21ns가 달라져 일치 행이 사라졌다.
   `LIMIT`·`OFFSET`은 파라미터를 생략했을 때만 2852·2853으로 실패하는 사례가 있었다.
3. **기본 인증 조건**. HTTP와 MQTT의 여러 샘플은 인증값 없이는 진행되지 않았다.
   토큰을 보완한 실행과 원문 실행을 구분한다. 웹 앱에는 운영용 장기 토큰을 내장하지 않는다.
4. **실제 저장 건수와 다른 메시지**. SQLite 브리지에서 2·3·5행을 순차로 추가했다.
   누적 2·5·10행이 확인됐지만 응답은 매번 1행 삽입으로 표시됐다.

## 직접 실행 결과

- `127.0.0.1:5654`의 Neo `v8.7.5-snapshot`과 엔진 `430c812fa.develop` Standard를 사용했다.
  MQTT는 같은 서버의 5653 포트였다. 문서 기준은 9.0이며 정식 출시 빌드의 인증 결과로 확대하지 않는다.
- 여섯 분야 각각 SQL, HTTP CSV, HTTP JSON, MQTT CSV를 입력했다. 총 24개 경로에서 모든 열을 원본과 대조했다.
- 웹 UI에서 미리보기와 저장 데이터 대시보드 각 6개 및 기존 펌프 대시보드 1개를 열었다.
  각 차트의 시각과 값이 입력과 일치했다. 신규 6쌍의 차트 캡처도 각각 동일했다.
- SQL 편집기에서 `Ctrl+Enter`로 이름 있는 인자와 행 변경을 시험했다.
  변경 전 0건, 입력·수정 후 1행 값 1.61, 삭제 후 0건을 확인했다.
- 세 언어에 실린 분야별 SQL 결과표 36개의 639개 셀을 UTC 기준으로 대조했다.
  로컬 Hugo에서 내려받은 파일 134개와 저장소 원본이 일치했다.

| 실습 | 주 표본 | 검산 | 추가 확인 |
|---|---:|---|---|
| [제조·설비](http://localhost:12345/kr/neo/cookbook/manufacturing/) | 8건 | 최대 진동 속도 7.8 mm/s | 정지 3.5초 → 관측 3초. 전류 4.6 A, 온도 47 °C. 허용 시간 100ms에서 두 이벤트 모두 NULL. |
| [금융·시장 데이터](http://localhost:12345/kr/neo/cookbook/finance/) | 12건 | 전체 VWAP 102.222222 USD | 첫 분봉 100·104·98·102, 거래량 6, VWAP 101. 같은 시각의 체결 2·3번은 호가 순번 3에 연결. |
| [IT·인프라](http://localhost:12345/kr/neo/cookbook/it/) | 8건 | API_01의 HTTP 오류율 25% | 오류 2건. 최대 지연 610ms. CPU 기준을 85%에서 95%로 바꾸면 2건에서 1건. 비교용 API_02 별도 2행. |
| [에너지](http://localhost:12345/kr/neo/cookbook/energy/) | 6건 | 관측 전력량 0.60 kWh | 01:00 누락, 01:01 0 kW, 01:02 초기화. 2분 ROLLUP의 건수 1·2·1·2, 평균 3·7.5·0·9 kW. |
| [자동차·물류](http://localhost:12345/kr/neo/cookbook/mobility/) | 9건 | 누적 거리 차이 550 m | 80초 중 정차 30초, 이동 50초, 평균 24.75 km/h. 급가속·급제동·급회전 6개 표시, 5개 시각. |
| [로봇·Physical AI](http://localhost:12345/kr/neo/cookbook/robotics/) | 8건 | 최대 토크 6 N·m | 단계 2에서 J1 60° → 85°, J2 50° → 65°, 힘 6 → 11 N. 학습용 CSV 8행. |

## 판정과 한계

| 한국어판 대표 근거 | 블록 수 | 의미 |
|---|---:|---|
| 지정 서버 | 673 | 5654, 연결된 5653 또는 해당 서버의 SQL, TQL, 웹 UI 실행·출력과 연결 |
| 격리 서버 | 230 | 격리한 Neo 실행 결과. 5654와 같은 빌드라는 보장은 없음 |
| 로컬 | 269 | 별도 클라이언트·라이브러리·빌드·로컬 수신기 |
| 형식 확인 | 776 | 독립 명령이 아닌 입출력 예시, 구조, 사용법 조각 등 |
| 미실행 | 298 | 운영 상태 변경, 외부 의존 또는 미실행 블록 |

페이지당 코드 위치를 기준으로 집계했다. 한 프로그램의 여러 조각과 요청·응답 예시가 섞여 있다.
서버 또는 실행기에 연결된 기록에는 실패, 비교, 추가 조건이 필요한 항목도 포함한다.
공개 문서 244쪽씩 총 732쪽, 코드 블록은 언어별 2,246개씩 총 6,738개다.
동일 위치 2,139곳은 언어별 코드 내용이 같고 나머지 107곳은 차이가 있다.
한국어와 완전히 같은 번역 블록에만 실행 근거를 공유했다. 미실행 298개는 상태 변경 177개, 환경 의존 121개로 분류했다.
시스템 설치, 운영 서비스 재시작, 주기 작업 등록, 외부 DB나 장치 연결까지 모두 실행했다는 의미는 아니다.

지정 서버가 중간에 응답하지 않은 동안 별도 로컬 인스턴스 `19654`에서 검증을 계속했다.
격리 환경은 Neo 소스 `d6ad4f2c`, 클라이언트 `b01cf8e49f5f`, 엔진 `5445d7c7a.develop`을 사용했다.
동일한 제품 빌드로 간주하지 않았다. 로컬 JSH와 클라이언트 코드의 결과도 구분했다.
외부 지도 배경과 동영상은 제외했다. 사용자 서버에는 반복 타이머를 등록하지 않았으며 집계 TQL을 직접 두 번씩 실행했다.

재접속 후 생성 당시 테이블 ID, 행 수, 파일 해시와 브리지·토큰 식별자를 대조했다.
`RT_ARM`은 이미 없었다. 나머지 일치하는 27개 테이블과 20개 파일, 빈 폴더 7개, 브리지와 토큰을 정리했다.
최종 조회에서 해당 테이블·ROLLUP·파일·폴더·브리지·토큰은 모두 **0개**였다. 서버 응답 중단의 원인은 확인되지 않았다.

## 문제 목록

제목을 누르면 해당 매뉴얼의 로컬 미리보기가 열린다. Excel의 원본 링크는 검증한 Git 커밋을 가리킨다.
P1은 저장 누락·오결과 또는 주요 실습 중단, P2는 개별 예제·사전 조건·결과 해석 문제, P3는 표기와 실행 조건 정리다.
실험 방법과 보완 후 재검증 결과는 HTML 및 Excel에서 항목별로 확인할 수 있다.

| 번호 | 우선순위 | 근거 | 문제와 위치 | 실제 결과 | 권장 보완 |
|---|---|---|---|---|---|
| 01 | P1 | 5654 | [실수 열에 정수를 보내면 APPEND가 일부 행만 저장](http://localhost:12345/kr/neo/tql/chart/line/basic_line/#prepare-data-with-script) | CSV 변환은 정수 110에서 int64 → float64 오류로 0/3행. 선 그래프는 1에서 실패해 98/100행, FFT는 0에서 실패해 10,000/10,001행 저장. success=false인 응답에도 fail 0이 표시됐다. 전체 재전송 시 중복 위험이 있다. | 이 세 실습에서 APPEND 직전에 MAPVALUE(2, parseFloat(strSprintf("%v", value(2))))를 넣어 세 번째 열인 VALUE를 실수로 바꾼다. 재시도 전 건수와 시각을 대조해 누락분만 복구한다. |
| 02 | P1 | 5654 | [LIMIT·OFFSET 기본값을 숫자로 두면 조회 실패](http://localhost:12345/kr/neo/tql/basic/#-%EC%82%AC%EC%9A%A9) | LIMIT에 1·10을 넣으면 2852, OFFSET에 0을 넣으면 2853. HTTP 200 안에서 success=false가 반환된다. 같은 값을 URL 매개변수로 전달하면 동작한다. | param('limit') ?? '1', param('limit') ?? '10', param('offset') ?? '0'처럼 기본값 타입을 URL 인자와 맞춘다. named("one", "1")도 확인했다. |
| 03 | P1 | 5654 + 격리 | [나노초 정수 리터럴의 21ns 오차로 정확한 시각 조회 누락](http://localhost:12345/kr/neo/tql/example-time/#timestamp) | 5654의 일치 행은 0건이었다. 5654와 격리 서버에서 TO_TIMESTAMP(?)로 확인한 값은 1628737200123456768로 원본보다 21ns 작았다. | SQL("SELECT to_char(time), value FROM EXAMPLE WHERE time = FROM_TIMESTAMP(:epoch)", named("epoch","long(1628737200123456789)")) 다음 줄에 CSV()를 사용한다. |
| 04 | P1 | 5654 + 격리 | [HTTP·TQL 예제의 기본 인증 헤더 누락](http://localhost:12345/kr/neo/import-export/#http-api%EB%A1%9C-%EC%BF%BC%EB%A6%AC-%EA%B2%B0%EA%B3%BC-%EA%B0%80%EC%A0%B8%EC%98%A4%EA%B8%B0) | 5654 복사 파이프의 양쪽 요청이 401이다. 저장 TQL 호출과 Line Protocol도 401이다. TQL HTTP()의 바깥 응답이 200이어도 내부 요청이 실패할 수 있다. | 각 요청에 Authorization: Bearer $NEO_TOKEN을 전달한다. 파이프 양쪽에 적용하고 HTTP 상태와 JSON success를 확인한다. 공유 스크립트에는 실제 토큰을 저장하지 않는다. |
| 05 | P1 | 5654 + 격리 | [MQTT 3.1.1·5 기본 전송과 조회 예제에서 인증 누락](http://localhost:12345/kr/neo/api-mqtt/write/#json) | 두 버전 모두 거절됐다. 일부 JSH 코드는 격리 환경에서 실패 후 계속 재시도해 실행을 중지했다. | mosquitto_pub에 -u "$NEO_TOKEN"을 추가한다. 클라이언트는 토큰을 username에 지정하고 실패 시 종료한다. MQTTnet에서는 빈 문자열 암호 대신 비밀번호를 미지정한다. |
| 06 | P1 | 5654 | [HTTP 조회의 시각 단위와 5개 결과표 불일치](http://localhost:12345/kr/neo/api-http/query/#insert-table) | timeformat=ns와 숫자 1676432361을 전달하면 1676432361ns로 저장된다. 결과표는 1676432361000000000ns이며 일부 표의 첫 값 0.111111은 실제 입력 0과 다르다. | 초 단위 정수는 timeformat=s를 쓴다. 나노초 소수부도 보이려면 표와 대응하는 19자리 ns를 넣는다. 한 데이터셋으로 표 5개를 다시 생성한다. |
| 07 | P1 | 5654 | [C# gzip JSON 요청의 UTF-8 BOM](http://localhost:12345/kr/neo/api-http/write/#json) | HTTP 400. invalid character '\ufeff' looking for beginning of value. 입력 0건. | new StreamWriter(gzip, new UTF8Encoding(false))로 선행 BOM을 제외한다. |
| 08 | P1 | 5654 + 격리 | [Air Passengers HTTP 탭의 본문 접근 실패](http://localhost:12345/kr/neo/tql/chart/line/line_airpassengers/) | $.values[0].body.String()에서 TypeError. 격리 서버에서 확인한 입력은 상태 줄과 헤더를 포함한 문자열이었다. | 이미 동작하는 CSV(file(...)) 방법을 우선 안내한다. HTTP 방식은 상태 줄을 확인하고 첫 빈 줄 뒤의 본문을 분리한 다음 마지막 행까지 순회한다. |
| 09 | P1 | 5654 + 로컬 | [JSH 보간 생성자 8개의 모듈 경로 오류](http://localhost:12345/kr/neo/jsh/modules/mathx/interp/#piecewiseconstant) | require('mathx')에서는 PiecewiseConstant 등 생성자 8개가 undefined다. | const m = require('mathx/interp');로 바꾼다. 생성자 이름과 fit, predict는 유지한다. |
| 10 | P1 | 5654 + 로컬 | [Simplex와 Lowpass 코드가 이전 호출 형식 사용](http://localhost:12345/kr/neo/jsh/modules/mathx/filter/#lowpass) | mathx에서 Simplex를 가져올 수 없고 mathx/simplex 인스턴스에는 eval이 없다. | arrange는 mathx에서, Simplex는 require('mathx/simplex')에서 가져온다. simplex.eval(...)을 simplex.noise(...)로 바꾼다. |
| 11 | P1 | 5654 + 로컬 | [haversine 인자 형식 불일치](http://localhost:12345/kr/neo/jsh/modules/mathx/spatial/#haversine) | 객체 하나를 주면 두 번째 좌표가 없어 lat 속성을 읽지 못한다. | m.haversine(latLon1, latLon2, 6371)로 호출한다. |
| 12 | P1 | 빌드 + 격리 | [Go 완전한 예제의 import 경로 오류](http://localhost:12345/kr/neo/tutorials/cli-go/#%EC%99%84%EC%A0%84%ED%95%9C-%EC%98%88%EC%A0%9C) | 선택된 v8.7.4에는 /api와 /api/machgo가 없다. 세 언어 모두 빌드 실패. | 이 예시의 API를 유지한다면 github.com/machbase/neo-client@v1.8.5에서 github.com/machbase/neo-client/api와 github.com/machbase/neo-client/machgo를 가져온다. |
| 13 | P1 | 로컬 + 격리 | [Python MQTT 생성자와 connect 옵션](http://localhost:12345/kr/neo/api-mqtt/examples/mqtt-python/#%ED%81%B4%EB%9D%BC%EC%9D%B4%EC%96%B8%ED%8A%B8) | 첫 인자가 콜백 API 버전으로 해석되어 TypeError. client_id를 지정한 뒤에도 connect(clean_session=True)는 지원되지 않는다. | mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="python_pub", clean_session=True)로 만들고 콜백 인자를 맞춘다. connect에는 clean_session을 넘기지 않는다. username_pw_set으로 토큰을 설정한다. |
| 14 | P1 | 로컬 | [JSH process.execString의 실행기 종료](http://localhost:12345/kr/neo/jsh/modules/process/) | 두 로컬 실행기가 모두 panic: runtime error: index out of range [0] with length 0을 남기고 종료됐다. 검증용 자식 프로세스만 실행했다. | 런타임에서 이 예제를 회귀 테스트로 확인한다. 별도 문자열 실행이 필요 없는 입문 예제는 console.println을 직접 사용한다. |
| 15 | P2 | 5654 | [가져오기 첫 명령의 준비 단계 누락](http://localhost:12345/kr/neo/import-export/#csv-%EA%B0%80%EC%A0%B8%EC%98%A4%EA%B8%B0) | EXAMPLE 테이블이 없으면 Error opening table이 출력되고 실제 입력은 0건이다. 셸 종료 코드는 0이었다. | 뒤쪽의 EXAMPLE 생성 SQL을 첫 명령 앞에 놓는다. 가져오기가 끝나면 테이블 건수를 확인한다. |
| 16 | P2 | 5654 | [시간 함수 Unix 결과와 NUMERIC 코드 불일치](http://localhost:12345/kr/neo/tql/example-time/#unix-%ED%8F%AC%EB%A7%B7) | 코드에 NUMERIC이 반복돼 08/12 03:00:00AM 같은 값이 출력된다. 표는 Thu Aug 12 03:00:00 UTC 2021이다. | CSV(timeformat('UNIX'))로 바꾼다. |
| 17 | P2 | 5654 + 격리 | [SQLite INSERT 응답과 실제 변경 행 수 불일치](http://localhost:12345/kr/neo/import-export/#%EB%B8%8C%EB%A6%AC%EC%A7%80%EB%A1%9C-export) | 5654가 1 row inserted.를 반환했지만 실제로는 2행이 저장됐다. 격리 서버에서 2·3·5행씩 추가한 결과는 누적 2·5·10행이고 메시지는 모두 1행이다. | 브리지 INSERT의 결과 메시지가 마지막 문장 건수인지 전체 건수인지 확인한다. 사용자는 수신 테이블의 전후 행 수를 대조한다. |
| 18 | P2 | 5654 | [서로 다른 입력으로 작성된 내보내기 결과표](http://localhost:12345/kr/neo/import-export/#csv-%EB%82%B4%EB%B3%B4%EB%82%B4%EA%B8%B0-1) | 실제 값은 10·11, CSV·JSON 표는 100·110이다. TQL에서 $.key를 쓰면 1-tql과 2-tql이 출력된다. 결과표에는 TAG1-tql과 TAG0-tql이 있다. | 각 표 앞에 초기 데이터와 정렬을 명시한다. 태그명을 쓰려면 $.values[0]을 사용하고 동일한 입력에서 출력표를 다시 만든다. |
| 19 | P2 | 5654 | [쓰기 완료와 조회 가능 시점의 차이](http://localhost:12345/kr/neo/import-export/#tql%EC%9D%84-%EC%9D%B4%EC%9A%A9%ED%95%9C-import) | JSON 3행은 성공 직후 0건, 약 6.7초 뒤 3건이었다. SQLite 입력도 바로 0건이었다가 나중에 2건이 나타났다. | 대상 버퍼 반영과 조회를 구분한다. 기대한 건수에 도달했는지 먼저 확인한 뒤 제한된 시간 안에서 다시 조회한다. 즉시 재전송하지 않는다. |
| 20 | P2 | 격리 | [TQL SCRIPT의 빈 POST 처리](http://localhost:12345/kr/neo/tql/script/#payload) | 본문 없는 요청은 Unexpected end of JSON input으로 실패했다. undefined만 검사하면 빈 문자열이 JSON.parse에 전달된다. | data === undefined \|\| data === null \|\| String(data).trim() === '' 조건으로 기본 입력을 사용한다. |
| 21 | P2 | 5654 + 격리 | [HTTP() 응답을 객체로 접근하거나 내부 인증을 생략함](http://localhost:12345/kr/neo/tql/http/#tql-%EC%82%AC%EC%9A%A9-%EC%98%88%EC%8B%9C) | 격리 서버에서는 HTTP()가 상태줄·헤더·본문을 합친 문자열을 전달했다. 내부 요청은 토큰을 생략하면 401이고 속성 접근 예시는 `<pre>`만 출력했다. 5654의 CSV(file(...)) 자기 조회 예제 두 건은 기대 데이터 없이 성공 메시지만 나왔다. | 응답이 문자열인 버전에서는 TEXT()나 {{ .Value 0 }}으로 먼저 확인한다. 같은 서버 데이터를 읽을 때는 직접 SQL()을 우선한다. |
| 22 | P2 | 격리 | [업로드한 SVG가 브라우저에서 빈 그림으로 표시됨](http://localhost:12345/kr/neo/api-http/file-upload/#%ED%8C%8C%EC%9D%BC-%EC%97%85%EB%A1%9C%EB%93%9C) | 원문의 xmlns="http://w3.org" 또는 image/svg 중 하나라도 남아 있으면 두 표시 예제 모두 HTTP 200이지만 naturalWidth와 naturalHeight가 0이다. | xmlns="http://www.w3.org/2000/svg"와 image/svg+xml을 함께 사용한다. ID는 업로드 응답의 실제 값으로 교체한다. |
| 23 | P2 | 격리 | [Go HTTP 예제의 열 목록과 행 폭 불일치](http://localhost:12345/kr/neo/api-http/examples/http-go/#post-json-1) | JSON은 name, time, value, jsondata 네 열을 선언하면서 각 행에는 3개 값만 보낸다. 시험 테이블의 네 번째 열은 jstr여서 jsondata 열을 찾지 못한다. 기본 CSV 경로는 4열을 기대했다. | 3열 실습이면 3열 테이블을 먼저 만들고 JSON columns를 3개로 맞춘다. 4열을 사용하려면 해당 열명과 형식에 맞는 네 번째 값을 함께 전송한다. |
| 24 | P2 | 격리 | [HTTP 언어별 독립 예제와 웹 앱의 기본 인증 누락](http://localhost:12345/kr/neo/api-http/examples/http-go/#get) | 읽기와 쓰기에서 401 또는 인증 오류가 재현됐다. pandas의 gzip 예제 하나는 오류 응답을 읽고 빈 데이터프레임을 출력했다. | 서버 측 클라이언트는 토큰을 환경 변수로 전달하고 응답 상태를 먼저 검사한다. 브라우저 예제는 운영용 장기 토큰을 코드에 넣지 않고 서버 측 인증 경로를 안내한다. |
| 25 | P2 | 격리 | [기존 EXAMPLE과 바이너리 실습의 스키마 충돌](http://localhost:12345/kr/neo/tutorials/http-bin/#%EC%98%88%EC%A0%9C-%ED%85%8C%EC%9D%B4%EB%B8%94-%EC%83%9D%EC%84%B1) | CREATE TABLE IF NOT EXISTS는 기존 스키마를 바꾸지 않는다. HTTP 400과 column "bindata" not found를 확인했다. | 바이너리용 테이블은 별도 이름으로 만들고 POST·GET 경로와 SQL도 함께 바꾼다. 기본 인증 헤더를 포함한다. |
| 26 | P2 | 격리 | [셸 튜토리얼의 미지원 옵션과 명령](http://localhost:12345/kr/neo/tutorials/shellscript-waves/#csv) | --no-heading은 Unknown option을 출력하지만 종료 코드는 0이다. help timeformat은 command not found로 종료됐다. | CSV 헤더를 생략하려면 --no-header를 쓴다. 지원되는 형식 선택지는 machbase-neo shell sql --help에서 확인한다. |
| 27 | P3 | 5654 | [테이블 생성 변형 간 실행 조건 불일치](http://localhost:12345/kr/neo/api-http/write/#%EC%98%88%EC%8B%9C) | HTTP 예시는 IF NOT EXISTS를 쓰지만 같은 단락의 다른 네 언어에서는 해당 구문이 빠져 2024가 반환된다. 별도 create-drop GET 예시는 q= 앞의 ?가 빠졌다. | 모든 언어에 같은 생성 조건을 적용하고 URL에 ?를 붙인다. 각 탭은 같은 작업을 수행하는 대안이라고 안내한다. |
| 28 | P3 | 격리 | [웹 UI API의 JSON 형식 표시](http://localhost:12345/kr/neo/api-http/ui-api/#%ED%8C%8C%EC%9D%BC-%EC%9D%B4%EB%A6%84-%EB%B3%80%EA%B2%BD%EC%9D%B4%EB%8F%99) | destination 한 항목 뒤에 남은 쉼표는 엄격한 JSON 문법에 맞지 않는다. | 마지막 쉼표를 제거한다. 설명 목적으로 생략한 값이나 주석이 있는 구조는 실행 예제와 구분한다. |
| 29 | P3 | 빌드 | [Go HTTP GET 코드를 독립 파일로 저장할 때 패키지 선언 누락](http://localhost:12345/kr/neo/api-http/examples/http-go/#get) | expected 'package', found 'import'. 본문에 포함된 func main까지 한 파일로 복사하는 독자는 시작하지 못한다. | 독립 실행용이면 맨 앞에 package main을 추가한다. 앞 프로그램에 붙일 부분이라면 코드 조각으로 표시한다. |
| 30 | P2 | 로컬 | [JSH HTTP 응답 헤더의 키 대소문자](http://localhost:12345/kr/neo/jsh/modules/http/#%EC%9D%91%EB%8B%B5-%ED%97%A4%EB%8D%94%EB%B3%B8%EB%AC%B8-%EC%9D%BD%EA%B8%B0) | 매뉴얼은 모든 키가 소문자로 정규화된다고 설명한다. res.headers["content-type"]와 ["content-length"]가 모두 null이었고 헤더 객체에는 Content-Type과 Content-Length가 있었다. | 실제 헤더 키를 소문자로 변환한 사본에서 조회하거나 해당 버전의 키 표기를 사용한다. 헤더 정규화 동작은 제품과 명세를 함께 점검한다. |
| 31 | P2 | 로컬 | [JSH 모듈 소개의 디렉터리 함수 이름](http://localhost:12345/kr/neo/jsh/modules/#%EB%AA%A8%EB%93%88-%EB%B6%88%EB%9F%AC%EC%98%A4%EA%B8%B0) | fs.readDir('.')에서 TypeError: Object has no member 'readDir'로 종료됐다. | fs.readdir('.')로 바꾼다. fs 모듈 레퍼런스와 같은 소문자 표기다. |
