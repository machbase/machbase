---
type: dbms
title: SDT · 許容偏差に応じた点数の削減
weight: 60
toc: true
description: 許容偏差を調整して変化の緩やかな区間を圧縮します。結果の行数は入力信号によって変わります。
aliases:
  - /dbms/time-series-sql/subsample/sdt/
  - /dbms-9.0/time-series-sql/subsample/sdt/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "元の 8 行から SDT で選んだ点" "sdt" >}}

点線は元のデータ、実線は選んだ観測を結んだ線です。上のグラフと [例 1](#example-1) では[共通実習ファイル](/ja/dbms/query/#exercise-setup)の `TS13_SUB`、温度の例では `TS13_SDT`、直線の例では `TS13_LINE` を使います。3 つのテーブルはすべて `setup.sql` に含まれます。

SDT（Swinging Door Trending）は、値が緩やかに変化する区間で中間の観測を減らします。`compdev` で圧縮時の許容偏差を指定します。残る行数は信号によって変わります。

| 上のグラフの許容偏差 | 残る ID | 行数 |
|---:|---|---:|
| 0 | 0～7 のすべて | 8 |
| 3 | 0, 3, 4, 5, 7 | 5 |
| 4 | 0, 3, 4, 7 | 4 |
| 5 | 0, 7 | 2 |

偏差 5 では最高点と最低点も落ちます。アラームが発生した正確な値と時刻を確認するには、選択前の元データも調べてください。

**正の偏差を使って保存した 2 点を直線で結ぶと、元の観測時刻における復元誤差の上限は `2 × compdev` です。** たとえば温度を 0.5°C 以内の誤差で復元するには、`compdev` を 0.25 以下に設定します。

## 許容偏差 compdev {#the-compdev-tolerance}

compdev は、**値と同じ単位**の許容偏差です。温度を摂氏で保存している場合、0.5 は 0.5 度であり、比率ではありません。

- `compdev` を大きくすると省略できる行が増えますが、復元誤差の上限も大きくなります。
- `0` にすると直線上に正確に載る観測だけを除きます（例 3）。観測のたびに傾きが変わる信号では、すべての行が残ることがあります（[例 1](#example-1)、[例 6](#example-6)）。

compdev は定数でなければならず、バインドパラメーターは使えません。

### 復元誤差を計算する {#linear-error}

1 秒間隔の 3 点に `compdev=1` を適用します。専用のテーブルを使用するため、同名のテーブルがある場合は例全体で名前を変更してください。

```sql
CREATE LOG TABLE DOC_SDT (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_SDT VALUES (0, FROM_TIMESTAMP(0), 0);
INSERT INTO DOC_SDT VALUES (1, FROM_TIMESTAMP(1000000000), 0);
INSERT INTO DOC_SDT VALUES (2, FROM_TIMESTAMP(2000000000), 2.5);
SELECT id, tm, v FROM DOC_SDT TIMESTAMP(tm) SUBSAMPLE SDT(v, 1) ORDER BY tm;
```

| ID | 元の値 | 保存 | 線形補間値 | 絶対誤差 |
|---|---:|:---:|---:|---:|
| 0 | 0 | ✓ | 0 | 0 |
| 1 | 0 | — | 1.25 | 1.25 |
| 2 | 2.5 | ✓ | 2.5 | 0 |

検索結果には ID 0 と 2 だけが残ります。圧縮時には各観測の許容範囲を通る傾きがあるかを確認します。復元時には残った 2 点を結びます。中間の値は `(0 + 2.5) ÷ 2 = 1.25` です。誤差 1.25 は指定した偏差 1 より大きいものの、上限 2 の範囲内です。確認後、この例で作成したテーブルだけを削除します。

```sql
DROP TABLE DOC_SDT;
```

## NULL の扱い {#null-handling}

センサーが一時的に応答せず値のない点がある場合、区間を線で結んでよいかを先に判断します。線を切って表示する場合は既定値のままにし、グラフでもその点を欠測として表示します。

| 指定 | 動作 |
|---|---|
| RESPECT NULLS（既定） | 無効な入力を区間の境界として残し、途切れを結果に示します。 |
| `IGNORE NULLS` | 無効な入力を飛ばし、その前後を 1 つの区間としてつなぎます。 |

## 引数と制約 {#arguments-and-restrictions}

| 項目 | 内容 |
|---|---|
| `value` | 大小を比較する数値式。DECIMAL 引数はサポートしません。 |
| `compdev` | 0 以上の有限な数値定数です。 |
| 保持する列 | 選択した行の DECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

同じ階層の JOIN、GROUP BY、SAMPLE BY、DISTINCT と組み合わせたい場合は、派生クエリで先に入力を構成してください。記述順序と引数の制約は [SUBSAMPLE 句とウィンドウ形式の BNF 全文](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列を SELECT に直接含める必要があります（例 5）。以下の TIME_NS は、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号と SDT で選択した点の比較](/assets/dbms/ja/9.0/time-series-sql/plots/sdt.svg)

灰色の線は元の信号、色の付いた点は選んだ観測です。この SDT の図は偏差 0 で折れ曲がる信号を処理した例です。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [傾きが変わる信号で偏差を 0 にする](#example-1) | 正常終了 |
| 2 | [温度の許容偏差を 0.5 にする](#example-2) | 正常終了 |
| 3 | [偏差 0 でも直線なら両端だけが残る](#example-3) | 正常終了 |
| 4 | [負の許容偏差を指定した場合のエラー](#example-4) | エラーの確認 |
| 5 | [SELECT から時刻列を省略した場合のエラー](#example-5) | エラーの確認 |
| 6 | [同じ温度の入力で許容偏差 0 を試す](#example-6) | 正常終了 |

## 1. 傾きが変わる信号で偏差を 0 にする {#example-1}

値が 0、4、2、7、−1、5、1、3 と、各点で上下する信号です。許容偏差 0 では直線で代用できる観測がなく、8 行すべてが残ります。変動の大きい信号では、SDT でほとんど圧縮できない場合があります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

結果は **8 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 温度の許容偏差を 0.5 にする {#example-2}

20、21、22.25、23、24、30 の温度から 3 行が残ります。20 から 24 まではほぼ一定の傾きで、途中の 21、22.25、23 は位置 0 と 4 を結ぶ直線から 0.5 度以内で復元できるため除かれます。24 から 30 への急上昇は 0.5 度で説明できず、ID 5 が残ります。緩やかな上昇を圧縮し、急上昇を保持する動作です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5) ORDER BY TIME;
```

結果は **3 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |


## 3. 偏差 0 でも直線なら両端だけが残る {#example-3}

値が 20、21、22、23、24、25 と正確に 1 ずつ上がる直線です。中間の観測はすべて両端を結ぶ直線上にあり、偏差 0 でも両端の 2 行だけになります。例 1 と比べると、同じ偏差 0 でも信号の形によって結果が変わることが分かります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_LINE TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

結果は **2 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 5 | 2027-01-01 00:00:05 | 25 | 1798729205000000000 |


## 4. 負の許容偏差を指定した場合のエラー {#example-4}

許容偏差は 0 以上で、負数、無限大、NaN は指定できません。SDT の偏差は有限の 0 以上、LTTB、MINMAX、M4、UNIFORM の target は 2 以上、CADENCE の stride は 1 以上です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,-1);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_COMPDEV).
```


## 5. SELECT から時刻列を省略した場合のエラー {#example-5}

TIMESTAMP()で指定した時刻列が SELECT にないためエラーになります。選択時刻を結果から確認できないためです。例 2 のように TIME を SELECT に含めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. 同じ温度の入力で許容偏差 0 を試す {#example-6}

例 2 の温度入力で偏差だけを 0 にすると、6 行すべてが残ります。22.25 が 20 と 23 を結ぶ直線から少し外れており、偏差 0 では除けないためです。同じデータでも偏差 0.5 では 3 行、偏差 0 では 6 行になります。compdev を決める際は、このように複数の値で実際の圧縮率を比較してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/sdt/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

結果は **6 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 21 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 22.25 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 23 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |
