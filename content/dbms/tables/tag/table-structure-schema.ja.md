---
type: dbms
title: TAG の名前・測定軸・値の列を設計する
weight: 20
toc: true
description: タグ名の識別範囲と軸を決め、代表値、LSL・USL、BINARY、メタデータを配置します。
nextstep: tables/tag/create-alter-drop
aliases:
  - /neo/sql/outlier-remove/
  - /dbms/tag-table-usage/table-structure-schema/
  - /dbms/tag-table-usage/time-distance-axis/
  - /dbms-9.0/tag-table-usage/table-structure-schema/
  - /dbms-9.0/tag-table-usage/time-distance-axis/
---

{{< dbms_since >}}

同じ設備から温度、圧力、振動を収集しても、3 つの測定周期や欠測するタイミングが同じとは限りません。周期が違えば各センサーの名前と軸を基準に記録し、同時に採取した値と品質コードは同じ行にまとめられます。

| 設計上の問い | 確認項目 |
|---|---|
| 複数の工場に同じ番号のセンサーがあるか | [名前の範囲](#tag-name-column-design)と工場、ライン、設備の識別子 |
| いつ、どこで測定したか | [時間軸](#time-axis-design-tag)または[距離軸](#distance-axis-design-tag)と単位 |
| 過去の値とともに当時の状態も必要か | [毎回保存する値](#tag-table-design-design-column)と[現在の属性](#metadata-column-design-summary) |
| センサーの許容範囲を外れたらどうするか | [LSL と USL](#original-85-lsl-usl-limits) の対応範囲と違反時の処理 |
| 元のバイト列を保存する必要があるか | [BINARY](#original-85-binary-columns) の長さと入力表記 |

<a id="tag-table-design"></a>

## TAG テーブルの設計 {#design-a-tag-table}

列の位置で決まる役割、軸の列の型、指定できない型は[作成、変更、削除](/ja/dbms/tables/tag/create-alter-drop/#original-85-creating-tag-tables)を参照してください。

このページの DDL はモデルごとの独立した例です。作成順序が必要な実習は各節で説明します。同名の既存オブジェクトがある場合は、別名で実行します。

スキーマを決める際は、次の項目を合わせて検討します。

- [活用例](#tag-schema-use-case-summary)
- [タグ名の列](#tag-name-column-design)
- [時間軸と距離軸の選択](#time-axis-design-tag)
- [値の列の設計](#tag-table-design-design-column)
- [METADATA 列の設計](#metadata-column-design-summary)
- [JSON METADATA 列の設計](#json-metadata-column-design-summary)
- [バイナリデータ列の設計](#tag-table-design-design-column-binary)
- [VARCHAR ストレージの最適化](#tag-table-design-storage-varchar)
- [ストレージ戦略](#tag-table-design-strategy)
- [LSL・USL の設計](#tag-table-design-lsl-usl)
- [補正と重複のポリシー](#correction-duplication-policy-summary)
- [制約とサポート範囲](#tag-schema-limitations-summary)

<a id="tag-schema-use-case-summary"></a>

### 活用例 {#use-cases}

TAG は、同じ構造の観測値が複数の対象から継続して蓄積される業務に適しています。センサー、設備、移動体、検査回などの反復観測対象を先に決め、対象ごとの履歴を時間軸または距離軸で検索できるか確認します。
ここでは、対象を TAG でモデル化するか、別のテーブルタイプに分けるかを決定します。業務モデルの例は[活用例](/ja/dbms/tables/tag/patterns-scenarios/#use-cases-tag)を参照してください。

<a id="tag-name-column-design"></a>

### タグ名の列 {#tag-name-column}

最初に、センサーごと、設備ごと、検査回ごとのどの単位を 1 タグとするか決めます。細かく分けるとタグ数が増えてメタデータやインデックスの負荷が高まり、大きくまとめると 1 タグに異なる対象の履歴が混在します。
命名規則は [VARCHAR ストレージの最適化](#tag-table-design-storage-varchar)でも扱います。

<a id="time-axis-design-tag"></a>

### 時間軸と距離軸の選択 {#choose-a-time-or-distance-axis}

クエリで何を範囲指定するかによって軸を選びます。測定時刻で区間を指定するなら時間軸、特定の経路に沿った累積位置のように距離で指定するなら距離軸です。1 つの TAG テーブルに両方の軸は持てないため、後で変更するにはテーブルの再作成が必要になります。

```sql
-- 測定時刻で区間を指定する時間軸 TAG です。
CREATE TAG TABLE time_sensor (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
```

<a id="distance-axis-design-tag"></a>
<a id="distance-axis-query-range"></a>

```sql
-- 距離・位置で区間を指定する距離軸 TAG です。
CREATE TAG TABLE rail_sensor (
    name     VARCHAR(40) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

TAG テーブルの時間範囲は `WHERE` で BASETIME 列に条件を指定します。`DURATION` は LOG の到着時刻を基準にするため、TAG に指定すると `ERR-02281` になります。
時間軸の ROLLUP には BASETIME を使います。距離範囲は WHERE で通常の比較や `BETWEEN` を使って指定します。[照会と分析](/ja/dbms/tables/tag/query-analysis/)で例を確認してください。

<a id="tag-table-design-design-column"></a>

### 値の列の設計 {#design-value-columns}

TAG テーブルの値の列は、タグ名と軸列を除く通常のデータ列です。計測値、状態、品質コードなど測定行ごとに変わる値を保存します。

#### 対応する型 {#supported-types}

以下はよく使用する型の例です。JSON、BINARY、DECIMAL、数値 ARRAY を含む全サポート範囲は [データ型リファレンス](/ja/dbms/sql/types/)を参照してください。

| 型 | 説明 | 保存サイズ |
|------|------|---------|
| `DOUBLE` | 64 ビット浮動小数点 | 8 バイト |
| `FLOAT` | 32 ビット浮動小数点 | 4 バイト |
| `LONG` | 64 ビット整数 | 8 バイト |
| `INTEGER` (`INT`) | 32 ビット整数 | 4 バイト |
| `SHORT` | 16 ビット整数 | 2 バイト |
| `VARCHAR(n)` | 可変長文字列 | 最大 n バイト |

#### 推奨する型の選択 {#recommended-types}

| データ | 推奨する型 |
|--------|---------|
| 温度、湿度、圧力などのアナログ値 | `DOUBLE` |
| カウンター、状態コード | `INTEGER` |
| フラグ、二値状態 | `SHORT` |
| エネルギー、流量の累積値 | `DOUBLE`または`LONG` |
| タグの文字列値 | `VARCHAR(n)` |

#### 複数の値の列の設計 {#store-multiple-measurements-in-one-row}

1 つのテーブルに複数の計測項目をまとめて保存すると、NULL が生じる場合があります。同時に収集する項目に適した設計です。

```sql
CREATE TAG TABLE weather_station (
    name        VARCHAR(64) PRIMARY KEY,
    time        DATETIME    BASETIME,
    temperature DOUBLE,     -- 常に収集
    humidity    DOUBLE,     -- 常に収集
    wind_speed  DOUBLE,     -- 任意
    rainfall    DOUBLE      -- 任意
);
```

#### NULL を許容する設計 {#allow-null-values}

TAG テーブルの値の列はデフォルトで NULL を許可します。特定タグが一部の項目だけを収集する場合は、残りの列に NULL を挿入します。

```sql
-- wind_speed と rainfall がない場合
INSERT INTO weather_station VALUES ('WS-01', NOW, 22.5, 65.0, NULL, NULL);
```

<a id="metadata-column-design-summary"></a>

### METADATA 列の設計 {#design-metadata-columns}

METADATA 列は DATA 行ごとに繰り返す値ではなく、タグごとの現在の属性を保存するために使用します。設置場所、単位、装置設定、管理状態など、タグ名に付随する属性が該当します。
DATA と METADATA を分離すると、観測履歴を維持しながらタグの現在の属性だけを検索・変更できます。ここでは各属性を METADATA に置くか DATA 列に残すかを決定します。
観測ごとに値が変わる場合は DATA、タグの寿命を通しておおむね固定なら METADATA です。入力・検索・更新の例は [METADATA の使用](/ja/dbms/tables/tag/tag-metadata/#original-85-tag-metadata)を参照してください。

<a id="json-metadata-column-design-summary"></a>

### JSON METADATA 列の設計 {#design-json-metadata-columns}

タグの属性が階層構造を持つ場合や属性の組み合わせが頻繁に変わる場合は、JSON METADATA 列を検討します。たとえば設備の場所、メーカー情報、設置オプションを 1 つの JSON 文書に保存し、必要なパスだけを照会できます。
ここで METADATA を個別の列にするか、JSON 文書 1 つにするかを決めます。属性が固定されていて条件検索が多ければ個別の列が、タグごとに属性の構成が異なれば JSON が適しています。
条件によく使うパスはインデックスの設計も検討します。詳しい構文と例は [JSON METADATA](/ja/dbms/tables/tag/tag-metadata/#metadata-design-json) を参照してください。

<a id="tag-table-design-design-column-binary"></a>

### バイナリデータ列の設計 {#design-columns-for-binary-data}

TAG テーブルの`BINARY(n)`は、1～32767 バイトのセンサーフレームの保存に使用します。入力リテラル、長さの制約、ドライバーの動作は[Binary 列](#original-85-binary-columns)を参照してください。
大きな画像や波形は外部ストレージに置き、参照キーだけを保存する設計も検討してください。

<a id="tag-table-design-storage-varchar"></a>

### VARCHAR ストレージの最適化 {#varchar-storage-optimization}

`VARCHAR`は実際の最大長に合わせて宣言します。保存オプションの正確な構文は [DDL リファレンス](/ja/dbms/sql/syntax/ddl-syntax/)を参照してください。
タグ名はサイト、設備、センサーの識別子を一貫した区切り文字で組み合わせ、範囲検索できるように設計します。

<a id="tag-table-design-strategy"></a>

### ストレージ戦略 {#storage-strategy}

データはタグごとに分離された列指向ストレージに保存されます。データ量と検索パターンに応じて適切な戦略を選択します。

#### 単一テーブルと複数テーブル {#one-table-or-multiple-tables}

##### 単一 TAG テーブル（推奨） {#one-tag-table-recommended}

同じ種類のセンサーは 1 つの TAG テーブルにまとめて管理します。

```sql
-- すべての温度センサーを同じテーブルに格納
CREATE TAG TABLE temperature_sensor (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    value DOUBLE
);
```

**利点**
- 管理箇所を最小化
- タグを横断する集計が容易
- 運用を簡素化

##### 複数 TAG テーブル {#multiple-tag-tables}

列構成が異なる場合や保持期間・アクセス権・運用周期を分けて管理する必要がある場合は、テーブルの分割を検討します。センサー数が増えたという理由だけでセンサー別テーブルを作成しません。

```sql
-- 温度・湿度センサー（DOUBLE 値）
CREATE TAG TABLE thermo_sensor (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    temp  DOUBLE,
    humid DOUBLE
);

-- 振動センサー（DOUBLE + BINARY 波形）
CREATE TAG TABLE vibration_sensor (
    name     VARCHAR(64) PRIMARY KEY,
    time     DATETIME    BASETIME,
    rms      DOUBLE,
    waveform BINARY(4096)
);
```

#### タグ数の管理 {#manage-tag-counts}

- タグ数の増加に伴うタグインデックスとメタデータのメモリ使用量を、本番規模のデータで測定します。
- センサーの階層構造をタグ名に符号化して管理します。
- タグ名がレコードごとに一意になる設計は避けます（アンチパターン）。

#### パーティション戦略 {#partition-strategy}

時間軸 TAG は`BASETIME`に基づいて範囲を絞って検索します。システムのストレージオブジェクトやパーティション名に依存せず、保持期間は [データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/)で管理してください。

<a id="tag-table-design-lsl-usl"></a>
<a id="original-85-lsl-usl-limits"></a>

<a id="design-lsl-and-usl-limits-ref"></a>

### LSL・USL の設計 {#design-lsl-and-usl-limits}

LSL（Lower Specification Limit）は下側規格限界、USL（Upper Specification Limit）は上側規格限界です。
TAG テーブルの METADATA 列にタグごとの許容範囲を設定すると、範囲外の DATA 入力を拒否できるため、タグごとに異なる入力品質基準を適用できます。

範囲外の値は自動的に限界値へ丸めて保存されません。コレクターで拒否された測定値と理由を記録し、再処理するかどうかを決めてください。

#### 制約条件 {#constraints}

- Standard Edition と Cluster Edition のどちらもテーブル作成時に限界列を定義して、タグ別に値を設定できます。`INSERT` と Append のどちらでも限界を検査します。以下の `ALTER` で既存の METADATA に限界列を追加する実習は Standard Edition を使用します。
- 3 列目の測定値列に `SUMMARIZED` を指定する必要があります。
- 両方の限界を指定する場合、下限は上限以下である必要があります。両端を含むため、`LSL ≤ 値 ≤ USL` なら入力できます。
- 限界を設定する前に入力した既存の値には遡って適用されません。

| 下限（LSL） | 上限（USL） | 検査範囲 |
|---|---|---|
| 100 | 200 | 100 以上 200 以下 |
| 100 | NULL または省略 | 100 以上のみ許可 |
| NULL または省略 | 200 | 200 以下のみ許可 |
| NULL | NULL | 下限と上限のどちらも検査しない |

#### サポートされるデータ型 {#supported-data-types}

限界列の型は対象の __Value__ 列と同じにします。以下では基本的な数値型の規格範囲を設定します。SUMMARIZED 自体は JSON にも対応するため、SUMMARIZED を宣言できる条件と数値の上限や下限を設定できる条件を区別してください。

|型|説明|範囲|有効桁数|
|----|------|-----|----|
|short|16 ビット符号付き整数型|-32767 ~ 32767|-|
|ushort|16 ビット符号なし整数型|0 ~ 65534|-|
|integer|32 ビット符号付き整数型|-2147483647 ~ 2147483647|-|
|uinteger|32 ビット符号なし整数型|0 ~ 4294967294|-|
|long|64 ビット符号付き整数型|-9223372036854775807 ~ 9223372036854775807|-|
|ulong|64 ビット符号なし整数型|0~18446744073709551614|-|
|float|32 ビット浮動小数点データ|-|6[^1]|
|double|64 ビット浮動小数点データ|-|15[^1]|

#### LSL/USL の設定と使用 {#configure-and-use-lsl-usl}

次の CREATE 例は異なる選択肢を示します。以降の INSERT・UPDATE 実習では基本の`example`だけを使用し、代替テーブルは別途作成します。

タグメタデータテーブルの列に`LOWER LIMIT`（LSL）または`UPPER LIMIT`（USL）キーワードを指定します。Tag テーブルの作成時またはメタデータ列の追加時に設定できます。

##### CREATE {#create}

```sql
CREATE TAG TABLE example (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED)
METADATA (
    lsl     INTEGER LOWER LIMIT,
    usl     INTEGER UPPER LIMIT
);
```

両列を一緒に使うことも、片方だけ使うこともできます。LSL だけを指定すると `Value >= LSL` を検査し、上限は設けません。USL を `NULL` にした場合と同じです。

```sql
CREATE TAG TABLE example_lower_only (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED)
METADATA (
    lsl    INTEGER LOWER LIMIT
);
```

##### ADD COLUMN {#add-column}

既存のデータがある状態で `ADD COLUMN` を使って追加すると、既定値は **NULL** です。

```sql
CREATE TAG TABLE example_alter_limits (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED
);

ALTER TABLE example_alter_limits METADATA ADD COLUMN (lsl INTEGER LOWER LIMIT);
ALTER TABLE example_alter_limits METADATA ADD COLUMN (usl INTEGER UPPER LIMIT);
```

[CREATE](#create)と同様、片方の属性だけを追加することもできます。

```sql
CREATE TAG TABLE example_alter_upper (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED
);

ALTER TABLE example_alter_upper METADATA ADD COLUMN (usl INTEGER UPPER LIMIT);
```

##### INSERT {#insert}

特定の TAG ID の LSL/USL 値を設定します。

```sql
INSERT INTO example metadata VALUES ('TAG_01', 100, 200);
```

<figure class="dbms-figure">
<figcaption>TAG_01 で 100 以上 200 以下だけを許可した結果</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="100、150、200 は保存されます。95 と 205 は許容範囲外のため拒否されます。" viewBox="0 0 760 184" xmlns="http://www.w3.org/2000/svg">
<title>TAG_01 で 100 以上 200 以下だけを許可した結果</title>
<rect x="20" y="47" width="205" height="65" rx="8" fill="var(--pale)"/>
<rect x="225" y="47" width="310" height="65" rx="8" fill="var(--tint)"/>
<rect x="535" y="47" width="205" height="65" rx="8" fill="var(--pale)"/>
<text x="116" y="31" class="flow-detail">下限未満</text>
<text x="380" y="31" class="flow-label">許容範囲 · 両端を含む</text>
<text x="643" y="31" class="flow-detail">上限超過</text>
<path d="M38 80 H722" fill="none" stroke="var(--dim)" stroke-width="1"/>
<path d="M225 80 H535" fill="none" stroke="var(--a)" stroke-width="4"/>
<path d="M225 47 V114 M535 47 V114" fill="none" stroke="var(--a)" stroke-width="2" stroke-dasharray="4 4"/>
<circle cx="108" cy="80" r="7" fill="var(--c)"/>
<text x="108" y="137">95</text>
<circle cx="225" cy="80" r="7" fill="var(--a)"/>
<text x="225" y="137">100</text>
<circle cx="380" cy="80" r="7" fill="var(--a)"/>
<text x="380" y="137">150</text>
<circle cx="535" cy="80" r="7" fill="var(--a)"/>
<text x="535" y="137">200</text>
<circle cx="651" cy="80" r="7" fill="var(--c)"/>
<text x="651" y="137">205</text>
<text x="108" y="161" class="flow-detail">ERR-02342</text>
<text x="225" y="161" class="flow-label">LSL</text>
<text x="380" y="161" class="flow-label">範囲内</text>
<text x="535" y="161" class="flow-label">USL</text>
<text x="651" y="161" class="flow-detail">ERR-02341</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>下限未満</strong><br>95 で ERR-02342</div>
<div><strong>許容範囲</strong><br>下限の 100、範囲内の 150、上限の 200 をすべて保存</div>
<div><strong>上限超過</strong><br>205 で ERR-02341</div>
</div>
<p>5 件を入力しても保存されるのは 3 件です。拒否された測定値をそのまま再送すると同じ条件で再び拒否されます。</p>
</figure>

同じタグに 95、100、150、200、205 を順に入力します。95 と 205 は意図的に拒否される例です。エラーが出ても次の文に進み、最後に 3 行が残ることを確認してください。

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 95);  -- Failure
```

```text
[ERR-02342: SUMMARIZED value is less than LOWER LIMIT.]
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 100); -- Success (Inclusive)
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 150); -- Success
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 200); -- Success (Inclusive)
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 205); -- Failure
```

```text
[ERR-02341: SUMMARIZED value is greater than UPPER LIMIT.]
```

Tag テーブルを検索すると、規格範囲内のデータだけが入力されたことを確認できます。

```sql
SELECT * FROM example;
```

```text
TAG_ID                                              TIME                            VALUE       LSL         USL
------------------------------------------------------------------------------------------------------------------------------
TAG_01                                              2023-09-12 09:31:27 923:289:631 100         100         200
TAG_01                                              2023-09-12 09:31:27 929:013:232 150         100         200
TAG_01                                              2023-09-12 09:31:27 939:209:248 200         100         200
[3] row(s) selected.
```

##### UPDATE {#update}

LSL/USL 列の値を変更します。入力済みのデータには遡及適用されない点に注意してください。

```sql
UPDATE example metadata SET lsl = 10, usl = 100 WHERE tag_id = 'TAG_01';
```

```text
1 row(s) updated.
```

```sql
SELECT tag_id, lsl, usl FROM example METADATA;
```

```text
TAG_ID                                              LSL         USL
----------------------------------------------------------------------------------------
TAG_01                                              10          100
[1] row(s) selected.
```

##### DELETE {#delete}

LSL/USL 列は`DROP COLUMN`で削除せず、値を NULL に設定して制約を解除します。

```sql
UPDATE EXAMPLE METADATA SET lsl = NULL, usl = NULL WHERE tag_id = 'TAG_01';
```

```text
1 row(s) updated.
```

```sql
SELECT tag_id, lsl, usl FROM example METADATA;
```

```text
TAG_ID                                              LSL         USL
----------------------------------------------------------------------------------------
TAG_01                                              NULL        NULL
[1] row(s) selected.
```

#### TRACE ログで LSL・USL 違反を確認する {#check-trace-logs-for-lsl-and-usl-violations}
`$MACHBASE_HOME/trc/machbase.trc` で `LIMIT_DROP` が記録された直近の 20 行を確認します。

- コマンド
  ```bash
  grep LIMIT_DROP $MACHBASE_HOME/trc/machbase.trc | tail -n 20
  ```
- ログ形式は `LIMIT_DROP (TYPE=<UPPER|LOWER>) TABLE=<テーブル名> TAG=<tag name> <列名=値 ...>` です。
  - TYPE=LOWER/UPPER で違反した限界を区別します。
  - DATETIME は`YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`形式です。
- 下限未満と上限超過のログ例
  ```
  [2025-11-29 13:50:34 P-151395 T-126343511537344][QP-INFO] LIMIT_DROP (TYPE=LOWER) TABLE=TAG3 TAG=tag-1  TIME=2020-01-01 00:00:00 000:000:000 VALUE=5.55
  [2025-11-29 13:50:34 P-151395 T-126343511537344][QP-INFO] LIMIT_DROP (TYPE=UPPER) TABLE=TAG3 TAG=tag-1  TIME=2020-01-01 00:00:04 000:000:000 VALUE=30.55
  [2025-11-29 13:50:35 P-151395 T-126344475694784][QP-INFO] LIMIT_DROP (TYPE=LOWER) TABLE=TAG3 TAG=tag-2  TIME=1998-12-24 09:00:00 000:000:000 VALUE=0
  [2025-11-29 13:50:35 P-151395 T-126344475694784][QP-INFO] LIMIT_DROP (TYPE=UPPER) TABLE=TAG3 TAG=tag-2  TIME=1998-12-24 09:00:00 000:000:008 VALUE=45
  ```
- 活用のポイント
  - TAG ごとの LOWER/UPPER 違反時刻と値を一覧できます。
  - grep で TAG 名・テーブル名を追加フィルターすると、特定対象だけを追跡できます。
- 1 行の上限は約 4 KB です。列が多いと後半が切り捨てられる場合があります。サーバーの起動直後はメタデータキャッシュの準備が整うまで、テーブル名の代わりに ID が表示されることがあります。

[^1]: [IEEE 754](https://en.wikipedia.org/wiki/IEEE_754)

<a id="correction-duplication-policy-summary"></a>
<a id="tag-table-design-duplication-removal"></a>

### 補正と重複のポリシー {#correction-and-duplicate-policies}

値の補正と重複排除は列定義だけで完結しませんが、スキーマ設計時に事前に決める必要があります。補正が必要な場合は、変更可能な値の列、元データを別列または別テーブルに保持するか、補正後の ROLLUP をどう再構築するかを決めます。
DATA の UPDATE は Standard Edition 専用のため、Cluster Edition では補正の代わりに再入力と再集計の手順を設計します。
詳細は [データ補正](/ja/dbms/tables/tag/tag-data-update-correction/#design-correction-tag)を参照してください。

同じタグと同じ軸値が繰り返し入力される可能性がある場合は、重複を許可するか、収集段階で排除するか、Machbase の自動重複排除を使用するかを決めます。
設定変更と運用検証の手順は [自動重複排除](/ja/dbms/tables/tag/operations-lifecycle/#original-85-duplication-removal)を参照してください。

<a id="tag-schema-limitations-summary"></a>

### 制約とサポート範囲 {#constraints-and-support}

TAG テーブルは反復観測の履歴に合わせた構造のため、すべての SQL 機能を一般的なリレーショナルテーブルと同様にサポートするわけではありません。軸列、METADATA、値の補正、ROLLUP、Edition ごとのサポート範囲を設計前に確認します。
ここでは設計案がサポート範囲内かを確認し、範囲外なら該当項目に戻ってスキーマを調整します。非対応機能と代表的なエラーは [制約と注意事項](/ja/dbms/tables/tag/constraints-errors-troubleshooting/#limitations-tag)を参照してください。

<a id="original-85-binary-columns"></a>

## BINARY 列 {#binary-columns}

`BINARY(n)`は Tag テーブルでセンサーフレーム用の固定長バイナリ値を保存します。TAG で長さを省略した`BINARY`は 32767 バイトとして扱われます。
必要なフレームサイズを明示すると、保存・転送サイズを把握しやすくなります。TAG 以外のテーブルでは長さ指定形式の`BINARY(n)`を宣言できません。
有効な長さは 1～32K-1（1～32767）バイトで、インデックスは作成できません。

明示的なバイナリリテラルで`BINARY`値を入力します。

### DDL の規則 {#ddl-rules}

```sql
CREATE TAG TABLE t1(
  name VARCHAR(32) PRIMARY KEY,
  time DATETIME BASETIME,
  frame BINARY(4)
);
```

- 有効な長さの範囲は `1 <= n <= 32767`（32K-1）です。
- 範囲外の場合は作成時にエラーになります（`BINARY(0)`など）。
- `DESC` とテーブルメタデータに表示されるのは宣言したバイト長で、16 進表記の桁数とは異なります。SQL の `LENGTH(binary_col)` は短い入力値に追加された末尾の 0 パディングを除いた表示値の長さを返します。

### サポートされる入力形式 {#supported-input-formats}

次の 6 行は `INSERT` の値に使う**表記形式**です。単独の文としてそのまま実行しないでください。実行できる完全な文は下の `t_bin` の例にあります。

```text
X'hex_digits'
x'hex_digits'
B'bit_digits'
b'bit_digits'
O'octal_digits'
o'octal_digits'
```

| 形式 | 意味 | 単位 |
| --- | --- | --- |
| `X'...'`, `x'...'` | 16 進数リテラル | 16 進数 2 桁 = 1 バイト |
| `B'...'`, `b'...'` | 2 進数リテラル | 8 ビット = 1 バイト |
| `O'...'`, `o'...'` | 8 進数リテラル | 8 進数 3 桁 = 1 バイト |

接頭辞は大文字・小文字のどちらも使用できます。

```sql
CREATE TAG TABLE t_bin (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(4)
);

INSERT INTO t_bin VALUES('hex1', '2024-01-01 00:00:00', X'0A');
INSERT INTO t_bin VALUES('hex2', '2024-01-01 00:00:01', x'00010203');
INSERT INTO t_bin VALUES('bit1', '2024-01-01 00:00:02', B'00001010');
INSERT INTO t_bin VALUES('oct1', '2024-01-01 00:00:03', O'012');
```

`X'0A'`、`B'00001010'`、`O'012'` はすべて 1 バイトの値 `0x0A` を表します。

### バイナリリテラルの規則 {#binary-literal-rules}

{{< dbms_since "v8.5.1" >}} Cluster Edition で対応。

{{< dbms_since "v8.5.6" >}} Standard Edition で対応。

#### 16 進数リテラル {#hexadecimal-literals}

`X'...'`と`x'...'`には`0-9`、`A-F`、`a-f`を使用できます。

```text
X'00'
X'0AFF'
x'abcdef'
```

16 進数の桁数は必ず偶数にします。2 桁が 1 バイトに相当します。

#### 2 進数リテラル {#binary-literals}

`B'...'`と`b'...'`には`0`と`1`だけを使用できます。

```text
B'00000000'  -- 0x00
B'00001010'  -- 0x0A
b'11111111'  -- 0xFF
```

ビット数は必ず 8 の倍数にします。8 桁が 1 バイトに相当します。

#### 8 進数リテラル {#octal-literals}

`O'...'`と`o'...'`には`0-7`だけを使用できます。

```text
O'000'  -- 0x00
O'012'  -- 0x0A
o'377'  -- 0xFF
```

8 進数は必ず 3 桁ずつ指定します。各 3 桁の値は `000` から `377` までの 1 バイトの範囲に収める必要があります。

#### 空の値 {#empty-values}

長さ 0 のバイナリ値は単一引用符の中を空にして表します。

```text
X''
B''
O''
```

### 長さの制限 {#length-limits}

`BINARY(n)`列には最大`n`バイトまで入力できます。

```sql
CREATE TAG TABLE t_limit (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(2)
);

INSERT INTO t_limit VALUES('ok_hex', '2024-01-01 00:00:00', X'0AFF');
INSERT INTO t_limit VALUES('ok_bit', '2024-01-01 00:00:01', B'0000101011111111');
INSERT INTO t_limit VALUES('ok_oct', '2024-01-01 00:00:02', O'012377');
```

3 行の入力値はすべて 2 バイトです。次は 3 バイトを入力しようとする**失敗例**です。`ERR-02233` が想定されるため、正常な入力と分けて確認してください。

```sql
INSERT INTO t_limit VALUES('bad_hex', '2024-01-01 00:00:03', X'000102'); -- 3 バイトの入力は失敗
```

元の表記にかかわらず、最終的なバイト数が格納先の `BINARY(n)` の長さを超えると入力が拒否されます。バイナリリテラル、通常の文字列、従来の `'0x...'` 文字列入力、ほかの `BINARY` 列の値を `INSERT ... SELECT` でコピーする場合にも同じ規則が適用されます。

```sql
CREATE TAG TABLE t_src (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(8)
);

CREATE TAG TABLE t_dst (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(4)
);

INSERT INTO t_src VALUES('k1', '2024-01-01 00:00:00', X'0102030405060708');
```

格納先の `t_dst` には 4 バイトまでしか入力できません。次のコピーも長さを超えるため `ERR-02233` で拒否されます。

```sql
INSERT INTO t_dst SELECT name, time, value FROM t_src; -- BINARY(4) に 8 バイトの値を入れると失敗
```

`CASE` を使った値やビューから取得した値にも同じ格納先の長さ制限が適用されます。

### 無効な入力 {#invalid-input}

次の入力は無効です。

```text
X'0'        -- 16 進数の桁数が奇数
X'0G'       -- G は 16 進数で使えない
B'0101'     -- ビット数が 8 の倍数ではない
B'00000002' -- 2 は 2 進数で使えない
O'12'       -- 8 進数は 3 桁ずつ指定する
O'400'      -- 1 バイトの範囲を超過
X'0102      -- 閉じる単一引用符がない
```

この実習で長さを超えた 2 つの入力は、3 列目で次のエラーになります。閉じる引用符がないなど構文自体に誤りがある場合は、先に構文検査で拒否されることがあります。

```text
[ERR-02233: Error occurred at column (n): (Invalid insert value.)]
```

### 従来の文字列入力との違い {#differences-from-legacy-string-input}

互換性のため、文字列形式の `'0x...'` も使えます。`'0x...'` は文字列から `BINARY` 列の値に変換する方式です。`X'...'`、`B'...'`、`O'...'` は SQL でバイナリ値であることを明示するバイナリリテラルです。

通常の文字列を`BINARY(n)`列に入力することもできますが、文字列のバイト長が`n`を超えると失敗します。新しく SQL を記述する場合は、意味が明確なバイナリリテラル形式を推奨します。

`'0b...'`、`'0o...'`、引用符のない`0x...`、`0b...`、`0o...`形式はバイナリリテラルとしてサポートされません。

### 出力とツールの補足 {#output-and-tools}

- machsql は `0x` を付けずに大文字の 16 進数で表示します。短い入力値に追加された末尾の 0 パディングはテキスト出力には表示されません。
- machloader ではスキーマに `BINARY(n)` を宣言します。不正な値や長さを超えた値は失敗します。
- Machbase SQLCLI、ODBC、Java、C#、Node.js ドライバーは固定長バッファで送受信し、メタデータの `LENGTH`はバイト長です。

## 例の後片付け {#clean-up-examples}

このページで実際に作成したテーブルのみ削除します。代替 DDL を実行していない場合は、そのテーブルの DROP 文も実行しません。

```sql
DROP TABLE time_sensor;
DROP TABLE rail_sensor;
DROP TABLE weather_station;
DROP TABLE temperature_sensor;
DROP TABLE thermo_sensor;
DROP TABLE vibration_sensor;
DROP TABLE example;
DROP TABLE example_lower_only;
DROP TABLE example_alter_limits;
DROP TABLE example_alter_upper;
DROP TABLE t1;
DROP TABLE t_bin;
DROP TABLE t_limit;
DROP TABLE t_dst;
DROP TABLE t_src;
```

## 状態と予定の列 {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

測定した瞬間を示す BASETIME には DATETIME を使います。点検日 DATE と開始時刻 TIME は別のデータ列またはメタデータ列にします。

[型の範囲と制約](/ja/dbms/sql/types/)
