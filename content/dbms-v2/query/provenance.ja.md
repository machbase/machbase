---
type: dbms-v2
title: WITH SOURCE と WITH PROVENANCE · 結果の出所
weight: 90
toc: true
original: /ja/dbms/time-series-sql/provenance/
description: 元の行にさかのぼり、未一致、実測値が NULL の場合、補間による計算値を見分けます。
---

[21 秒のイベント](/ja/dbms-v2/cookbook/interpolation/)の結果 444 は元データにはありません。原因調査の報告書には計算値と一緒に、18 秒と 22 秒の実測値も記載します。以下の例で入力の ID、時刻、選択方法がどのように記録されるか確認します。

{{< dbms_since "v9.0.0" >}}

アラーム画面に値があるときは、**いつ測定されたのか、2 点間の推定値なのか** を確認します。NULL なら、まず測定自体があったのかを調べます。

- `WITH SOURCE` で入力ごとに **元の ID と時計の情報** を宣言します。
- `WITH PROVENANCE` で結果の最後に **出所を含む JSON 列** を追加します。

同じ有効な入力とクエリに `WITH PROVENANCE` を付けても、データの値と行数は変わりません。画面には必要な数値だけを表示し、詳細レポートには元の ID、時刻、選択方法も載せることができます。

## 元の観測を宣言する {#declaring-the-source}

`WITH SOURCE` は入力の別名と `TIMESTAMP` の後に置きます。`ID(ID)` の外側の ID は元の観測を識別するための宣言、括弧内の ID はテーブルの列名です。再投入しても変わらない一意なキーを使用してください。複合キーも使用できますが、各キーに NULL は指定できません。

`CLOCK_DOMAIN` の既定値は `utc` です。UTC 以外の機器の時計には `CLOCK_SESSION` も指定し、比較する両側のドメインとセッションが一致することを確認します。名前を utc に変更しても時刻は変換されません。`ORIGINAL_TIME` と `RECEIVED_TIME` は追跡用の情報です。結合の時刻は入力の時間軸で決まります。`CLOCK_ERROR` を指定しても、その値は結合の許容差に自動加算されません。

| SOURCE 項目 | 意味 |
|---|---|
| ID(expr, ...) | 元の観測を識別する 1 つ以上の値。NULL は使用不可 |
| CLOCK_DOMAIN(expr) | 観測に使用した時計の名前。既定値は utc |
| CLOCK_SESSION(expr) | 非 UTC の実行セッション ID。非 UTC では必須 |
| ORIGINAL_TIME(expr) | 元の DATETIME。未指定は NULL |
| RECEIVED_TIME(expr) | 受信 DATETIME。未指定は NULL |
| CLOCK_VERSION(expr) | 外部の時刻補正バージョン |
| CLOCK_ERROR(expr) | 非負整数のナノ秒誤差。未指定または NULL は unknown |

派生 SAMPLE の時間軸は保持した domain/session を継承します。観測がないバケットのクロックは unknown です。SOURCE を省略しても UTC 観測にはなりません。異なるクロックの時刻を結合する場合は、入力側で実際の変換と補正を先に行ってください。

### 補間と UTC クロックの検証 {#interpolate-clock}

同じ機器に観測が集中していても、実行前に右入力全体が UTC と確認でき、左側の観測も UTC なら、通常のメモリ内探索で候補ごとにクロックを確認する処理を減らせます。既定の UTC と定数 `CLOCK_DOMAIN('utc')` が代表例です。

行ごとに変わるクロックや継承したクロックに同じ最適化を想定しないでください。非 UTC では実際の `CLOCK_DOMAIN` と `CLOCK_SESSION` を維持します。名前を UTC に変えても時刻は変換されません。

同じキーの観測では `MAX GAP` の外でも `E_CLOCK_DOMAIN` が発生することがあります。間隔を変える前に両側のドメインとセッションを確認します。[整数の複合キー](/ja/dbms-v2/query/joins/interpolate/#factory-device)

## 出所 JSON を読む {#reading-the-provenance-json}

JSON は次のような構造です。

| 項目 | 内容 |
|---|---|
| `sources` | SQL に記述した **入力の順序** で並ぶ配列です。 |
| `columns` | データの **出力の順序** で並ぶ配列です。 |
| `selected` | 1 行を選択する JOIN で選ばれた観測です。 |
| `left` / `right` | 補間に使った両端の観測です。 |
| `status`, `observed`, `value_null`, `reason` | 値がどのように決まったかを示す項目です。 |

配列の添字は 0 から、各要素の `ordinal` は 1 から数えます。例 1～6 の `P` では `sources[1]` が右側のモーター入力、`columns[1]` が出力の 2 番目の値 `VALUE` です。

| 確認する項目 | 実測値の選択 [例 1](#example-1) | 未一致 [例 3](#example-3) | 補間 [例 5](#example-5) |
|---|---|---|---|
| 測定値の列 | 324 | NULL | 444 |
| `sources[1].matched` | true | false | true |
| `columns[1].status` | observed | unmatched | linear |
| `columns[1].observed` | true | false | false |
| `columns[1].value_null` | false | true | false |
| 元の ID | `selected` の 107 | なし | `left` の 107 と `right` の 108 |

[例 1 の結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/01.json) を開くと、`rows` の最初の行の 3 番目に `P` が文字列として格納されています。この文字列をもう一度 JSON として解析すると、`columns[1].selected.id[0].value` は `"107"` です。`query.now_ns` は実行時の時刻のため毎回変わる場合があります。

`status` と `value_null` を一緒に見ると、実際の観測値が NULL の場合、観測がない空のバケット、候補がなく未一致の場合を区別できます。値だけを見るとすべて NULL です（例 3）。

時刻と期間は正確な 10 進ナノ秒の**文字列**で返ります。大きい整数や DECIMAL を JSON 浮動小数点数に変換すると精度を失うためです。解析時も、すぐ数値に変換せず文字列として受け取ってください。

`delta_ns` は `選択した観測時刻 − 基準時刻` です。過去を選ぶと **負**、未来を選ぶと **正** になります（例 1、2）。絶対値が大きいほど基準から離れた時刻の測定を使ったことになるので、品質の確認に役立ちます。

`contributors` は最終値に実際に寄与した根拠を示すため、入力された観測の全一覧とは異なる場合があります。

以下の表では JSON が長いため P 列を省いています。各例の **結果全体の JSON** へのリンクから、元の ID、時刻、符号付きの差分、補間の両端を確認してください。

句の記述順序と引数の制約については、[WITH SOURCE と WITH PROVENANCE の BNF](/ja/dbms-v2/sql/syntax/source-provenance-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [過去の観測と負の時間差を確認](#example-1) | 正常終了 |
| 2 | [未来の観測と正の時間差を確認](#example-2) | 正常終了 |
| 3 | [未一致と観測値の NULL を区別](#example-3) | 正常終了 |
| 4 | [同時刻の測定を除いた場合の出所を確認](#example-4) | 正常終了 |
| 5 | [補間の両端の ID と時刻を確認](#example-5) | 正常終了 |
| 6 | [同じ非 UTC クロックセッションで結合](#example-6) | 正常終了 |
| 7 | [クロックドメインが異なる場合のエラー](#example-7) | エラーの確認 |
| 8 | [明示した元の ID が NULL の場合](#example-8) | エラーの確認 |

ウィンドウ集計で `WITH PROVENANCE` を指定すると、行ごとの出典を求めるためにフレームを再走査する場合があります。処理時間は同じ出典条件で比較します。 [全体件数と累積和](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-aggregate)

## 1. 過去の観測と負の時間差を確認 {#example-1}

21 秒のイベントの ASOF の結果 324 は、18 秒の測定から来ています。出所 JSON の `delta_ns` は `18 秒 − 21 秒` に相当し、**負** の −3 秒です。値 324 だけでは分からない「3 秒前の測定」という情報が出所から読み取れます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/01.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 出所 JSON は全結果を参照 |


## 2. 未来の観測と正の時間差を確認 {#example-2}

同じ 21 秒を NEAREST で照会すると、未来の 22 秒の 484 を選びます。delta_ns は**正の 1 秒**です。符号で過去か未来かを判断できるため、事後分析の結果をリアルタイム判定に転用する場合は、この符号も確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/02.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
NEAREST JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 484 | 出所 JSON は全結果を参照 |


## 3. 未一致と観測値の NULL を区別 {#example-3}

60 秒のイベントでは許容差内に候補がないため、VALUE は NULL です。この行の `sources[1].matched=false` で、`columns[1].status` は `unmatched` です。実際の観測の値だけが空なら、選ばれた元の行を追跡できます。`value_null` だけで両者を同一視しないでください。値だけを集計すると同じに見えるため、欠測率を計算する際には出所も確認します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/03.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=6
WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 6 | NULL | 出所 JSON は全結果を参照 |


## 4. 同時刻の測定を除いた場合の出所を確認 {#example-4}

10 秒を LT で照会すると 8 秒の 64 を選びます。10 秒にも観測がありますが、LT は厳密に前の時刻だけを使うためです。元の ID を確認すると、ASOF と LT のどちらの選択規則を使ったかも追跡できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
LT JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=1
WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 1 | 64 | 出所 JSON は全結果を参照 |


## 5. 補間の両端の ID と時刻を確認 {#example-5}

補間値 444 は保存された観測値ではなく、18 秒（324）と 22 秒（484）から求めた値です。そのため出所には `selected` の代わりに `left` と `right` の 2 つの端点が入ります。`selected` が NULL であることだけでは[未一致](#example-3)と区別できません。`columns[1].status` が `linear` で、両端の ID が 107 と 108 であることも確認します。`span_ns` は 4,000,000,000、`position_ns` は 3,000,000,000 です。4 秒間のうち 3 秒の位置なので、`324 + (484 − 324) × 3/4 = 444` になります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/05.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2 WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 444 | 出所 JSON は全結果を参照 |

右入力を事前に絞ると、除外した観測は出典にも現れません。補間値に加え、`left` と `right` の時刻と ID も確認します。 [境界の観測を残す](/ja/dbms-v2/query/joins/interpolate/#prefilter)

### 時間条件で除外された観測を確認する {#gap-sources}

[センサー A の実習](/ja/dbms-v2/query/joins/interpolate/#tag-interpolation)で `01-setup.sql` を実行してから、前後の連番を調べます。`WITH SOURCE(ID(seq))` は右側の `seq` を元の観測 ID に指定します。

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts) WITH SOURCE(ID(ts))
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts) WITH SOURCE(ID(seq))
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
WITH PROVENANCE AS evidence
ORDER BY c.ts;
```

`evidence` でセンサー入力 `s` の `left` と `right` を確認します。`04-prefilter.sql` の最後の 2 文は時間範囲だけを変更しています。

| 範囲 | 基準時刻 | left ID | right ID | 補間値 |
|---|---|---:|---:|---:|
| 09:59:58–10:05:02 | 10:00:00 | 1 | 2 | 12 |
| 09:59:58–10:05:02 | 10:05:00 | 3 | 4 | 23 |
| 10:00:00–10:05:00 | 10:00:00 | — | 2 | NULL |
| 10:00:00–10:05:00 | 10:05:00 | 3 | — | NULL |

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### SPLICE のイベント時刻と観測時刻 {#splice-sources}

[SPLICE 実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/splice-key/samples.zip) · [03-source.sql](/assets/dbms-9.0/time-series-sql/splice-key/03-source.sql)

`03-source.sql` は実習用のテーブルを 2 つ作成し、次のクエリを実行してから削除します。`WITH SOURCE(ID(ID))` で各入力の `ID` 列を使って観測を識別します。左側の観測は 10 ns と 30 ns、右側は 20 ns と 40 ns で発生します。

```sql
SELECT L.ID AS LI, R.ID AS RI,
       TO_TIMESTAMP(L.TM) AS LT, TO_TIMESTAMP(R.TM) AS RT,
       L.V AS LV, R.V AS RV
FROM T4373_SPI_L L TIMESTAMP(TM) WITH SOURCE(ID(ID))
SPLICE JOIN T4373_SPI_R R TIMESTAMP(TM) WITH SOURCE(ID(ID))
ON L.K=R.K;
```

| LI | RI | LT | RT | LV | RV |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | NULL | 10 | NULL | 11 | NULL |
| 1 | 101 | 10 | 20 | 11 | 101 |
| 2 | 101 | 30 | 20 | 12 | 101 |
| 2 | 102 | 30 | 40 | 12 | 102 |

説明のためイベント時刻順に示しています。`LT` と `RT` は元の観測時刻です。20 ns に右側の ID 101 が現れたときも、左側の ID 1 の時刻は 10 ns のままです。表示順を指定するには最終 `ORDER BY` を使います。

`WITH PROVENANCE` を追加すると現在のイベントと引き継いだ値の出典を区別できます。時間軸を省略した SAMPLE は結合したイベント時刻を使います。派生照会で `TIMESTAMP(LT)` を使うには LT を DATETIME で公開します。上の `LT` はナノ秒に変換した数値です。[SPLICE のキーと条件](/ja/dbms-v2/query/joins/splice/#key-cost)

## 6. 同じ非 UTC クロックセッションで結合 {#example-6}

両側を `CLOCK_DOMAIN('simulation')`、`CLOCK_SESSION('run1')` と宣言します。同じクロックなので比較でき、324 を返します。

クロック宣言は**名前を付けるだけで時刻は変換しません**。utc と宣言しても値は変わらないため、実際の変換と補正は入力時に行ってください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2 WITH PROVENANCE AS P;
```

結果は **1 行** です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 出所 JSON は全結果を参照 |


## 7. クロックドメインが異なる場合のエラー {#example-7}

左が simulation、右が utc で、クロックが違うためエラーになります。基準の異なる時刻を直接比較すると意味のある結果が得られないためです。この例には WITH PROVENANCE がありませんが、同じ検査が働きます。比較規則は JSON 出力とは独立し、WITH SOURCE の宣言で適用されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc')) ON e.NAME=m.NAME WHERE e.ID=2;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
Syntax error: near token (E_CLOCK_DOMAIN).
```


## 8. 明示した元の ID が NULL の場合 {#example-8}

`ID(CAST(NULL AS LONG))` のように常に NULL の式は ID に使えません。ID は元の行を識別するキーなので、行ごとに一意で NULL でない値を指定してください。再ロードで変わる物理行位置などは使わないでください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/provenance/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/provenance/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(CAST(NULL AS LONG))) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME WHERE e.ID=2 WITH PROVENANCE AS P;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_PROVENANCE_SOURCE_ID).
```

## READ と保存テーブルの出所 {#provenance-for-read-and-stored-tables}

選ばれた READ 行の source、target、mapping、locator は `read_origin` にあります。強いスナップショットの `read_origin.replay.example_sql` はリビジョンとマッピングを固定します。元ファイルの差し替えや、同一実行の再スキャン中の構成ファイルの差し替えは `SOURCE_CHANGED` と診断されます。固定したリビジョンを読み直すには該当する元ファイルが必要です。

| 保存元 | `storage_origin` の読み取り範囲 | 一貫性 |
|---|---|---|
| LOG | `log_rid_view` | best_effort |
| TAG | `tag_partition_views` | best_effort |

上記の保存範囲では `snapshot` は NULL です。複数のデータソースを使うクエリ全体の整合性と各ソースの範囲は区別します。`query.sql` と `query.binds` で実行文とバインド値を確認できます。`query.views` には展開した VIEW のカタログ ID、テーブル ID、定義の SHA-256 を記録します。名前と定義の表示範囲は `M$SYS_VIEWS` のアクセス権限に従います。[SQL のセルの元の位置](/ja/dbms-v2/files/read/sql-source/#find-the-source-location-for-a-sql-cell)も確認できます。

### リモートアドレスと revision {#remote-addresses-and-revisions}

リモートファイルを `source.consistency=strong` で読むと、転送を完了したバイト列から SHA-256 revision を計算します。source.expected_revision で同じファイルかを検証できます。既定の best_effort では公開 SHA-256 revision はありません。

URL のクエリ値は出所と診断でマスクします。元のクエリ文字列が必要な再照会 SQL やトークンは発行しません。署名付き URL を再読込する場合は、発行済みの有効なアドレスを新しい READ へ渡してください。サーバー認証情報と認証ヘッダーは結果に含めません。 [リモート転送と元のファイルの確認](/ja/dbms-v2/files/read/operations/#remote-read-spool)を参照してください。
