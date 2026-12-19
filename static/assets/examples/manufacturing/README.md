# Machbase 9.0 · PUMP_07 · RT_PUMP

## 제조·설비

[Neo](https://docs.machbase.com/kr/neo/cookbook/manufacturing/) · [DBMS](https://docs.machbase.com/kr/dbms/cookbook/manufacturing/)

1. 새 탭에서 `preview.dsh`를 엽니다. `preview.sql`의 고정값으로 동작합니다.
2. 빈 실습 DB에서 `setup.sql`을 한 번 실행합니다. HTTP 또는 MQTT로 입력할 때는 대신 `schema.sql`만 실행합니다. CSV와 JSON은 밀리초, MQTT CSV는 나노초입니다.
3. `verify.sql`의 결과는 `8, 7.8`입니다. `analysis.sql`과 `detail.sql`로 분석하고 `dashboard.dsh`에서 저장한 데이터를 봅니다.
4. TQL 탭에서 `process.tql`을 실행합니다. `machbase-neo jsh -C @./example.js`로 같은 조건을 시험합니다.
5. Neo에 `manufacturing/api.tql` 경로로 저장한 뒤, 실습 토큰을 `NEO_TOKEN` 환경 변수에 설정하고 `python3 client.py`를 실행합니다.
6. `summary.tql`을 한 번 실행하고 `history.sql`로 기록을 확인합니다. 반복 실행은 가이드의 중지 절차까지 확인한 후 시작하세요.

## Manufacturing

[Neo](https://docs.machbase.com/neo/cookbook/manufacturing/) · [DBMS](https://docs.machbase.com/dbms/cookbook/manufacturing/)

1. Open `preview.dsh` on a new tab. It uses the fixed values in `preview.sql`.
2. Run `setup.sql` once in an empty test database. For HTTP or MQTT input, use only `schema.sql` instead. CSV and JSON use milliseconds, MQTT CSV uses nanoseconds.
3. Expect `8, 7.8` from `verify.sql`. Run `analysis.sql` and `detail.sql`, then open `dashboard.dsh` for stored data.
4. Run `process.tql` in TQL and try the same rule with `machbase-neo jsh -C @./example.js`.
5. Save `api.tql` as `manufacturing/api.tql` in Neo. Set `NEO_TOKEN` in the environment and run `python3 client.py`.
6. Run `summary.tql` once, then inspect `history.sql`. Read the stop procedure before scheduling.

## 製造・設備

[Neo](https://docs.machbase.com/ja/neo/cookbook/manufacturing/) · [DBMS](https://docs.machbase.com/ja/dbms/cookbook/manufacturing/)

1. 新しいタブで `preview.dsh` を開きます。`preview.sql` の固定値を使います。
2. 空の演習用 DB で `setup.sql` を 1 回実行します。HTTP または MQTT を使う場合は代わりに `schema.sql` だけを実行します。CSV と JSON はミリ秒、MQTT CSV はナノ秒です。
3. `verify.sql` の結果は `8, 7.8` です。`analysis.sql` と `detail.sql` で分析し、`dashboard.dsh` で保存データを表示します。
4. TQL タブで `process.tql` を実行し、`machbase-neo jsh -C @./example.js` で同じ条件を試します。
5. Neo に `manufacturing/api.tql` として保存し、環境変数 `NEO_TOKEN` を設定して `python3 client.py` を実行します。
6. `summary.tql` を 1 回実行し `history.sql` で記録を確認します。定期実行の前に停止手順を確認します。
