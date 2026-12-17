# Machbase 9.0 Standard Edition · TEXT 파티션 실습

전용 실습 DB에서 번호별로 독립 실행합니다. 01~06과 08은 테이블을 만들고 마지막에 삭제합니다.
DOC_TOPIC, DOC_MQTT, DOC_DEVICE, DOC_RANK, DOC_BAD_KEY가 이미 있으면 해당 스크립트를 실행하기 전에
사용하지 않는 이름으로 바꿉니다. CREATE 실패 시 중단합니다. 07은 파일만 읽습니다.

| 파일 | 확인할 결과 |
|---|---|
| 01-basic.sql | ID 순으로 이전 ID는 NULL, NULL, 1, 2. 최종 정렬만 바꾸면 ID는 1, 3, 2, 4 |
| 02-cast-comparison.sql | VARCHAR(4)는 NULL, 1, 2, 3. VARCHAR(5)와 TEXT는 NULL, NULL, 1, 2 |
| 03-mqtt.sql | 라인별 온도 변화량은 NULL, NULL, 2, 5 |
| 04-composite.sql | 두 키의 순서를 바꿔도 결과가 같습니다. TRIM 후 3번 행은 1번을 참조합니다. |
| 05-window-functions.sql | 5번 행의 순번은 3, RANK는 3, DENSE_RANK는 2 |
| 06-rows.sql | 이동 평균은 25, 80, 26, 82.5 |
| 07-dfq.sql | CSV·JSON의 이전 값은 NULL, NULL, 25, 80. 파일별 순번은 1, 1, 2, 2. 왼쪽과 오른쪽의 간격은 5 ms, 8 ms |
| 08-errors.sql | 한 문장씩 실행합니다. 네 SELECT에서 ERR-02353을 확인한 뒤 마지막 DROP을 실행합니다. |

07은 DB 서버의 빈 `/srv/dfq/text-partition`에 ZIP을 풉니다. 경로를 바꾸면 SQL 안의 경로도 바꿉니다.
서버 프로세스의 파일 접근 권한과 DB 사용자의 READ 권한이 필요합니다.
나머지는 클라이언트에서 SQL 파일을 읽습니다. 예를 들어 압축을 푼 디렉터리에서 다음을 실행합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-basic.sql
```

## English

Run each script independently in a lab database. Scripts 01–06 and 08 create and drop the tables
DOC_TOPIC, DOC_MQTT, DOC_DEVICE, DOC_RANK or DOC_BAD_KEY. Choose unused names and stop if CREATE fails.
For 07, extract the archive to an empty `/srv/dfq/text-partition` on the DB server or edit the SQL paths.
Grant directory read access. Run 08 one statement at a time. All four SELECTs should return ERR-02353.
Run the final DROP to remove the test table. The manual includes the expected results for each example.

## 日本語

実習用 DB で各ファイルを独立に実行します。01〜06 と 08 は DOC_TOPIC、DOC_MQTT、DOC_DEVICE、
DOC_RANK、DOC_BAD_KEY のいずれかを作成・削除します。未使用の名前を選び、CREATE 失敗時は中断します。
07 は DB サーバーの空の `/srv/dfq/text-partition` に展開し、読み取り権限を確認してください。
別の場所を使う場合は SQL 内のパスを変更します。08 は1文ずつ実行します。4つの SELECT で
ERR-02353 を確認後、最後の DROP で実習テーブルを削除します。各例の結果はマニュアルに掲載しています。
