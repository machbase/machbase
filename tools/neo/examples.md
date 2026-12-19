# Machbase 9.0 · PUMP_07

[한국어](https://docs.machbase.com/kr/neo/getting-started/first-dashboard/) · [English](https://docs.machbase.com/neo/getting-started/first-dashboard/) · [日本語](https://docs.machbase.com/ja/neo/getting-started/first-dashboard/)

## 한국어

1. Neo의 새 탭에 `pump-preview.dsh`를 끌어 놓습니다. `pump-preview.sql`에 들어 있는 여덟 점을 표시합니다. 테이블은 만들지 않습니다.
2. 빈 실습 DB에 **한 가지 방법으로만** 입력합니다. `pump.sql` 전체를 한 번 실행하거나, `pump-create.sql`로 테이블을 만든 뒤 `pump.csv`를 HTTP로 보냅니다. CSV 첫 행은 열 이름이며 시각은 유닉스 밀리초입니다.
3. `pump-check.sql`로 직전 값과 4초 구간 평균을 확인합니다. `pump-peak.sql`은 최고점을 찾습니다.
4. Neo의 TQL 탭에서 `pump-events.tql`을 실행합니다. `pump-spectrum.tql`은 별도 합성 파형을 사용합니다. `pump.js`는 JSH용입니다.
5. `pump-api.tql`을 Neo의 최상위에 저장한 뒤 `NEO_TOKEN`을 설정하고 `pump-client.py`를 실행합니다. `pump-summary.tql`은 자동화 장의 EDGE_CHECK 테이블이 필요합니다.
6. `power.tql`, `motor.tql`, `stops.tql`은 각각 독립적으로 실행할 수 있습니다.

## English

1. Drop `pump-preview.dsh` on a new Neo tab. It plots eight values from `pump-preview.sql` without creating a table.
2. In an empty test database **choose one path**. Run `pump.sql` once, or create the table with `pump-create.sql` and send `pump.csv` over HTTP. The first CSV row is a header. Timestamps are Unix milliseconds.
3. Use `pump-check.sql` to compare changes and four-second means. `pump-peak.sql` finds the peak.
4. Run `pump-events.tql` in a TQL tab. `pump-spectrum.tql` uses a separate synthetic waveform. Use JSH for `pump.js`.
5. Save `pump-api.tql` at the Neo workspace root, set `NEO_TOKEN` and run `pump-client.py`. `pump-summary.tql` requires the EDGE_CHECK table from the automation chapter.
6. Run `power.tql`, `motor.tql` and `stops.tql` independently.

## 日本語

1. Neo の新しいタブに `pump-preview.dsh` をドロップします。テーブルを作らずに `pump-preview.sql` の 8 件を表示します。
2. 空の演習用 DB で**入力方法を 1 つだけ**選びます。`pump.sql` を 1 回実行するか、`pump-create.sql` でテーブルを作成して `pump.csv` を HTTP で送ります。CSV はヘッダー付きで時刻は Unix ミリ秒です。
3. `pump-check.sql` で直前値との差と 4 秒平均、`pump-peak.sql` で最大値を調べます。
4. TQL タブで `pump-events.tql` を実行します。`pump-spectrum.tql` は別の合成波形を使います。`pump.js` は JSH 用です。
5. `pump-api.tql` を Neo の最上位に保存し、`NEO_TOKEN` を設定して `pump-client.py` を実行します。`pump-summary.tql` には自動化の章の EDGE_CHECK テーブルが必要です。
6. `power.tql`、`motor.tql`、`stops.tql` はそれぞれ単独で実行できます。
