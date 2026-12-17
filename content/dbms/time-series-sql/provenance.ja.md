---
type: docs
title: '14.9 SOURCEとPROVENANCE: 元の観測を追跡する'
weight: 90
toc: true
aliases:
  - /dbms-9.0/time-series-sql/provenance/
---

{{< dbms_since "v9.0.0" >}}

時系列JOINの結果には、保存された値と計算した値が混在します。
324という数値だけでは、3秒前の実測なのか、補間した推定値なのかを判断できません。
NULLも、実測値がNULLなのか、候補がなかったのかを区別できません。
出所情報は、この根拠を確認するための機能です。

- WITH SOURCEで、各入力に**安定したIDとクロック情報**を宣言します。
- WITH PROVENANCEで、結果の末尾に**JSON列を1つ**追加します。

値と行数は変わらず、説明列だけが増えます。
品質検証、異常値の調査、監査記録など、数値の根拠を残す用途に使います。

## 元の観測を宣言する

WITH SOURCEは入力の別名とTIMESTAMPの後に置きます。
ID(ID)は元の行を識別する非NULLのスカラーキーです。複合IDも指定できますが、
異なる観測に同じIDを付けないでください。物理的な行位置は安定したIDに使わないでください。

CLOCK_DOMAINの既定はutcです。非UTC入力にはCLOCK_SESSIONも必要で、
比較する両入力のdomain/sessionが一致する必要があります。
名前をutcに変えても時刻はUTCに変換されません。
ORIGINAL_TIMEとRECEIVED_TIMEはメタデータで、TIMESTAMPを自動置換しません。
CLOCK_ERRORは許容差へ自動加算されません。

| SOURCE項目 | 意味 |
|---|---|
| ID(expr, ...) | 元の観測を一意に識別する非NULLスカラーの組 |
| CLOCK_DOMAIN(expr) | クロック名。既定はutc |
| CLOCK_SESSION(expr) | 非UTCの実行セッションID。非UTCでは必須 |
| ORIGINAL_TIME(expr) | 元のDATETIME。未指定はNULL |
| RECEIVED_TIME(expr) | 受信DATETIME。未指定はNULL |
| CLOCK_VERSION(expr) | 外部の時刻補正バージョン |
| CLOCK_ERROR(expr) | 非負整数のナノ秒誤差。未指定またはNULLはunknown |

派生SAMPLEの時間軸は保持したdomain/sessionを継承します。
観測がないバケットのクロックはunknownです。SOURCEを省略してもUTC観測にはなりません。
異なるクロックの時刻を結合する場合は、入力側で実際の変換と補正を先に行ってください。

### 補間と UTC クロックの検証 {#interpolate-clock}

同じ装置に観測が集中していても、実行前に右入力全体が UTC と確認でき、左側の観測も UTC なら、通常のメモリ内探索で候補ごとにクロックを確認する処理を減らせます。既定の UTC と定数
`CLOCK_DOMAIN('utc')` が代表例です。

行ごとに変わるクロックや継承したクロックに同じ最適化を想定しないでください。非 UTC では実際の `CLOCK_DOMAIN` と `CLOCK_SESSION` を維持します。名前を UTC
に変えても時刻は変換されません。

同じキーの観測では `MAX GAP` の外でも `E_CLOCK_DOMAIN`
が発生することがあります。間隔を変える前に両側のドメインとセッションを確認します。[整数の複合キー](../joins/interpolate/#factory-device)

## 出所JSONを読む

| 項目 | 内容 |
|---|---|
| sources | SQLの**入力順**の配列 |
| columns | データの**出力順**の配列 |
| selected | 1行を選ぶJOINで選択した観測 |
| left / right | 補間に使用した両端点 |
| status、observed、value_null、reason | 値がその結果になった理由を区別する項目 |

配列の添字は0から、各要素のordinalは1から始まります。
statusとvalue_nullを併せると、実際のNULL観測、観測のない空バケット、候補のない未一致を区別できます。
値だけではいずれもNULLです（例3）。

時刻と期間は正確な10進ナノ秒の**文字列**で返ります。
大きい整数やDECIMALをJSON浮動小数点数に変換すると精度を失うためです。
解析時も、すぐ数値に変換せず文字列として受け取ってください。

`delta_ns = 選択した観測時刻 − 基準時刻` です。
過去なら負、未来なら正になります（例1、2）。絶対値が大きければ、遠い観測を使ったことが分かります。
contributorsは最終値に実際に寄与した根拠で、全入力観測の一覧とは異なる場合があります。

以下の表では長いJSON列Pを省略しています。
各例の全結果JSONで、元のID、時刻、符号付きdelta、補間端点を確認してください。
構文は[WITH SOURCEとWITH PROVENANCEのBNF](../../reference/sql/syntax/source-provenance-syntax/)を参照してください。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [過去の観測と負の時間差を確認する](#example-1) | 正常系 |
| 2 | [未来の観測と正の時間差を確認する](#example-2) | 正常系 |
| 3 | [未一致と実測NULLを区別する](#example-3) | 正常系 |
| 4 | [同時刻を除いて選んだ元の観測を確認する](#example-4) | 正常系 |
| 5 | [補間の両端点のIDと時刻を確認する](#example-5) | 正常系 |
| 6 | [同じ非UTCクロックセッションを結合する](#example-6) | 正常系 |
| 7 | [異なるクロックドメインは結合できない](#example-7) | エラー確認 |
| 8 | [明示した元IDにNULLは使えない](#example-8) | エラー確認 |

ウィンドウ集計で `WITH PROVENANCE` を指定すると、行ごとの出典を求めるためにフレームを再走査する場合があります。処理時間は同じ出典条件で比較します。
[全体件数と累積和](../../reference/sql/syntax/window-function-over-syntax/#window-aggregate)

## 1. 過去の観測と負の時間差を確認する {#example-1}

21秒のASOFの結果324は18秒の観測です。
delta_nsは18秒−21秒で、**負の3秒**になります。
値だけでは分からない、3秒前の実測を使ったという情報を確認できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/01.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 出所JSONは全結果を参照 |

## 2. 未来の観測と正の時間差を確認する {#example-2}

同じ21秒をNEARESTで照会すると、未来の22秒の484を選びます。
delta_nsは**正の1秒**です。
符号で過去か未来かを判断できるため、事後分析の結果をリアルタイム判定に転用する場合は、この符号も確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/02.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
NEAREST JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 484 | 出所JSONは全結果を参照 |

## 3. 未一致と実測NULLを区別する {#example-3}

60秒のイベントには許容差内の候補がなく、VALUEはNULLです。
これは測定結果のNULLではなく、選べる観測がないことを示します。
JSONのstatusとvalue_nullで区別できます。
値だけの集計では同じに見えるため、欠測率を計算するときは出所も確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/03.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=6
WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 6 | NULL | 出所JSONは全結果を参照 |

## 4. 同時刻を除いて選んだ元の観測を確認する {#example-4}

10秒をLTで照会すると8秒の64を選びます。
10秒にも観測がありますが、LTは厳密に前の時刻だけを使うためです。
元のIDを確認すると、ASOFとLTのどちらの選択規則を使ったかも追跡できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
LT JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=1
WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 1 | 64 | 出所JSONは全結果を参照 |

## 5. 補間の両端点のIDと時刻を確認する {#example-5}

444は保存された実測ではなく、18秒（324）と22秒（484）から計算した値です。
出所にはselectedではなくleftとrightの両端点が入ります。
計算値に架空の元IDを付けないため、単一の選択観測と補間値を区別できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/05.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2 WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 444 | 出所JSONは全結果を参照 |

右入力を事前に絞ると、除外した観測は出典にも現れません。補間値に加え、`left` と `right` の時刻と ID も確認します。
[境界の観測を残す](../joins/interpolate/#prefilter)

### 時間条件で除外された観測を確認する {#gap-sources}

[センサー A の実習](../joins/interpolate/#tag-interpolation)で `01-setup.sql`
を実行してから、前後の連番を調べます。`WITH SOURCE(ID(seq))` は右側の `seq` を元の観測 ID に指定します。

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

`evidence` 内のセンサー入力 `s` の `left` と `right` を調べます。`04-prefilter.sql` の最後の2文は時間範囲だけが異なります。

| 範囲 | 基準時刻 | left ID | right ID | 補間値 |
|---|---|---:|---:|---:|
| 09:59:58–10:05:02 | 10:00:00 | 1 | 2 | 12 |
| 09:59:58–10:05:02 | 10:05:00 | 3 | 4 | 23 |
| 10:00:00–10:05:00 | 10:00:00 | — | 2 | NULL |
| 10:00:00–10:05:00 | 10:05:00 | 3 | — | NULL |

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### SPLICE のイベント時刻と観測時刻 {#splice-sources}

[SPLICE 実習ファイル](/assets/dbms-9.0/time-series-sql/splice-key/samples.zip) ·
[03-source.sql](/assets/dbms-9.0/time-series-sql/splice-key/03-source.sql)

`03-source.sql` は2つのテーブルを作成し、次の照会後に削除します。`WITH SOURCE(ID(ID))` は各入力の `ID` 列で観測を識別します。左の観測は 10、30
ns、右は 20、40 ns に記録されます。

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

説明のためイベント時刻順に示しています。`LT` と `RT` は元の観測時刻です。20 ns に右側の ID 101 が現れたときも、左側の ID 1 の時刻は 10 ns
のままです。表示順を指定するには最終 `ORDER BY` を使います。

`WITH PROVENANCE` を追加すると現在のイベントと引き継いだ値の出典を区別できます。時間軸を省略した SAMPLE は結合したイベント時刻を使います。派生照会で
`TIMESTAMP(LT)` を使うには LT を DATETIME で公開します。上の `LT`
はナノ秒に変換した数値です。[SPLICE のキーと条件](../joins/splice/#key-cost)

## 6. 同じ非UTCクロックセッションを結合する {#example-6}

両側を `CLOCK_DOMAIN('simulation')`、`CLOCK_SESSION('run1')` と宣言します。
同じクロックなので比較でき、324を返します。

クロック宣言は**名前を付けるだけで時刻は変換しません**。
utcと宣言しても値は変わらないため、実際の変換と補正は入力時に行ってください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2 WITH PROVENANCE AS P;
```

結果は**1行**です。

| ID | VALUE | P |
| --- | --- | --- |
| 2 | 324 | 出所JSONは全結果を参照 |

## 7. 異なるクロックドメインは結合できない {#example-7}

左がsimulation、右がutcで、クロックが違うためエラーになります。
基準の異なる時刻を直接比較すると意味のある結果が得られないためです。
この例にはWITH PROVENANCEがありませんが、同じ検査が働きます。
比較規則はJSON出力とは独立し、WITH SOURCEの宣言で適用されます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('simulation'),CLOCK_SESSION('run1')) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc')) ON e.NAME=m.NAME WHERE e.ID=2;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
Syntax error: near token (E_CLOCK_DOMAIN).
```

## 8. 明示した元IDにNULLは使えない {#example-8}

`ID(CAST(NULL AS LONG))` のように常にNULLの式はIDに使えません。
IDは元の行を識別するキーなので、行ごとに一意でNULLでない値を指定してください。
再ロードで変わる物理行位置などは使わないでください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/provenance/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/provenance/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(CAST(NULL AS LONG))) ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID)) ON e.NAME=m.NAME WHERE e.ID=2 WITH PROVENANCE AS P;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_PROVENANCE_SOURCE_ID).
```

## READと保存テーブルの出所

選択したREAD行のsource、target、mapping、locatorは `read_origin` にあります。
strongスナップショットの `read_origin.replay.example_sql` はrevisionとmappingを固定します。
元のファイルが置換された場合や、同じ実行の再走査中に構成ファイルが置換された場合は、
SOURCE_CHANGEDと診断します。固定したrevisionを再読込するには、対応する元ファイルが必要です。

| 保存元 | storage_originの読込範囲 | 一貫性 |
|---|---|---|
| LOG | log_rid_view | best_effort |
| TAG | tag_partition_views | best_effort |

上の保存範囲のsnapshotはNULLです。混在問い合わせ全体の一貫性と、各入力の保証範囲は区別してください。
query.sqlとquery.bindsは実行文とバインドを提供します。
query.viewsは展開したVIEWのカタログID、テーブルID、定義のSHA-256を記録します。
名前と定義の公開範囲はM$SYS_VIEWSのアクセス権限に従います。
[SQLセルの元の位置](../../dfq/sql-source/#sql-셀의-출처-위치)も確認できます。

### リモートアドレスとrevision

リモートファイルを `source.consistency=strong` で読むと、転送を完了したバイト列からSHA-256 revisionを計算します。
source.expected_revisionで同じファイルかを検証できます。既定のbest_effortでは公開SHA-256 revisionはありません。

URLのクエリー値は出所と診断でマスクします。元のクエリー文字列が必要な再照会SQLやトークンは発行しません。
署名付きURLを再読込する場合は、発行済みの有効なアドレスを新しいREADへ渡してください。
サーバー認証情報と認証ヘッダーは結果に含めません。
[リモート転送と元のファイルの確認](../../dfq/operations/#remote-read-spool)を参照してください。
