---
type: dbms
title: CREATE INDEX と DROP INDEX
weight: 150
toc: true
description: テーブルの種類と検索対象に合うインデックスを選び、作成状況、対象列、検索できる状態かどうかを確認します。
aliases:
  - /dbms/reference/sql/syntax/index-syntax/
  - /dbms-9.0/reference/sql/syntax/index-syntax/
---

{{< dbms_since >}}

繰り返し検索に使うインデックスと重複を防ぐキーは目的に合わせて定義します。インデックスは入力や変更のたびに更新されるため、[実行計画](/ja/dbms/operations/tuning/performance-query-tuning/)で必要な列と演算子を確認してください。

| 目的 | 参照先 |
|---|---|
| 特定時刻のログやメッセージ内の単語を検索 | [LOG のインデックス](#log-indexes) |
| TAG の値、メタデータ、JSON パスを検索 | [TAG のインデックス](#tag-indexes) |
| キーの重複防止と複合条件の検索 | [TRANSACTION のインデックス](#transaction-indexes) |
| メモリテーブルの状態を検索 | [VOLATILE と LOOKUP](#volatile-and-lookup-indexes) |
| テキストの関連度やベクトルの類似度の順で検索 | [BM25, HNSW, IVF](#transaction-search-indexes) |

## CREATE INDEX {#create-index}

{{< sql_syntax name="create-index" >}}

通常のインデックス構文は次のとおりです。DBMS 9.0 の検索インデックスのオプションは[TRANSACTION の検索インデックス](#transaction-search-indexes-ref)を参照してください。

```text
create_index_stmt ::=
    'CREATE' [ index_modifier ] 'INDEX' [ 'IF NOT EXISTS' ] index_name
    'ON' index_target '(' index_column_list ')'
    [ 'INDEX_TYPE' ( 'LSM' | 'KEYWORD' | 'BITMAP' | 'REDBLACK' | 'TAG' | 'BTREE' ) ]
    [ 'TABLESPACE' tablespace_name ]
    [ index_property_list ]

index_modifier ::= 'UNIQUE' | 'PRIMARY KEY'

index_target ::= table_name | table_name 'METADATA'

index_column_list ::=
    column_name ( ',' column_name )*
  | column_name json_path

index_property_list ::=
    ( 'MAX_LEVEL'        '=' number
    | 'PAGE_SIZE'        '=' number
    | 'BITMAP_ENCODE'    '=' ( 'EQUAL' | 'RANGE' )
    | 'PART_VALUE_COUNT' '=' number )
    ( ',' index_property_list )*
```

<a id="create-index-if-not-exists"></a>

### IF NOT EXISTS {#if-not-exists}

{{< dbms_since "v8.7.0" >}}

`IF NOT EXISTS` は**現在のデータベース、所有者、インデックス名**が同じ場合、既存のインデックスを維持します。別のデータベースや別の所有者の同名インデックスは別々に扱います。

- 同名のインデックスがなければ、テーブル、列、インデックスの種類、プロパティ、権限を確認してから作成します。
- 同名のインデックスがあれば、既存の定義を保って成功を返します。指定したテーブルや列が存在しない場合や、JSON パスやプロパティが異なる場合も、既存の定義は変わりません。
- このオプションを省略すると、名前の重複エラーが発生します。

{{< callout type="warning" >}}
再デプロイ直後は `SHOW INDEX` またはシステムカタログで、実際の対象テーブル、列、種類、プロパティを確認してください。以下の 2 番目の作成コマンドに `value` を指定しても、実際のインデックス列は `sensor_id` のままです。
{{< /callout >}}

```sql
CREATE LOG TABLE sensor_log_ifne (
    sensor_id INTEGER,
    value     DOUBLE
);

CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(sensor_id);

-- 名前が重なるため既存のSENSOR_IDインデックスを維持します。
CREATE INDEX IF NOT EXISTS sensor_log_ifne_idx
    ON sensor_log_ifne(value);

SHOW INDEX sensor_log_ifne_idx;
```

`SENSOR_ID` を確認したら、この実習で作ったテーブルだけを削除します。

```sql
DROP TABLE sensor_log_ifne;
```

### 条件付き作成に対応する形式 {#supported-conditional-creation-forms}

| 形式 | サポート範囲 |
|---|---|
| 一般の `CREATE INDEX IF NOT EXISTS` | 対象テーブルの種類に対応する通常のインデックス |
| `CREATE UNIQUE INDEX IF NOT EXISTS` | Standard Edition TRANSACTION table |
| `CREATE PRIMARY KEY INDEX IF NOT EXISTS` | Standard Edition TRANSACTION table |
| TAG data JSON path / TAG METADATA index | Standard Edition, Cluster Edition |
| 一般構文の `INDEX_TYPE` 句 | 対象のテーブルとインデックスの種類の対応範囲 |

従来の専用構文 `CREATE BITMAP INDEX`、`CREATE KEYWORD INDEX`、`CREATE REDBLACK INDEX` では `IF NOT EXISTS` を使えません。通常の構文を使用してください。

```sql
CREATE INDEX IF NOT EXISTS idx_message
    ON app_log(message) INDEX_TYPE KEYWORD;
```

## テーブルタイプ別のサポート範囲 {#support-by-table-type}

| テーブルタイプ | インデックス | 主な用途 |
|------------|--------|-----------|
| LOG | LSM, KEYWORD, BITMAP | 範囲検索、テキスト検索、分析条件 |
| TAG | TAG/KV secondary, JSON path | 値列と JSON メンバーの条件 |
| TAG METADATA | 自動列インデックス、JSON パス | タグ属性の条件 |
| TRANSACTION | PRIMARY KEY, UNIQUE, BTREE, BM25, HNSW, IVF | リレーショナルキー、複合条件、テキスト・ベクトル検索 |
| VOLATILE | REDBLACK | メモリテーブルのキー・条件検索 |
| LOOKUP | REDBLACK | メモリテーブルのキー・条件検索 |

タイプを省略した場合の内部インデックスは、テーブルタイプによって異なります。他のテーブルタイプのインデックス名を指定しても、同じ構造が作成されるとは考えないでください。

## LOG のインデックス {#log-indexes}

この例の `sensor_log` には時刻列 `ts` と**数値型**の状態コード `status` があるとします。`status` が文字列のテーブルには 3 つ目の例の BITMAP を作成できません。`app_log.message` は VARCHAR または TEXT の列です。

```sql
CREATE INDEX idx_ts ON sensor_log (ts);
CREATE INDEX idx_msg ON app_log (message) INDEX_TYPE KEYWORD;
CREATE INDEX idx_status ON sensor_log (status)
    INDEX_TYPE BITMAP BITMAP_ENCODE = RANGE;
```

| タイプ | 対象と特性 |
|------|-------------|
| LSM | LOG の標準の範囲インデックス |
| KEYWORD | VARCHAR/TEXT の `SEARCH`、`ESEARCH` |
| BITMAP | 繰り返し値の分析。VARCHAR、TEXT、BINARY には使用しない |

LSM の `MAX_LEVEL`、`PAGE_SIZE`、BITMAP の `BITMAP_ENCODE` などの属性は、データ分布とクエリ条件に基づいて測定し、決定してください。

## TAG のインデックス {#tag-indexes}

タグ名と時間軸の基本的なアクセス構造は自動的に管理されます。値列を単独の条件にしてよく検索する場合は、その列に補助インデックスを作成できます。

```sql
CREATE INDEX idx_value ON sensor_tag (value) INDEX_TYPE TAG;
```

JSON 値列は、パスごとのインデックスを作成できます。

```sql
CREATE INDEX idx_sensor ON tag_json (value.sensor.name);
CREATE INDEX idx_metric ON tag_json (value->'$.metric');
CREATE INDEX idx_item ON tag_json (value.items[0]."product-id");
```

TAG METADATA の一般列にはインデックスが自動作成されます。
METADATA の JSON 列のパスを追加する場合は、次の形式を使用します。

```sql
CREATE INDEX idx_ship_owner
ON ships METADATA (info->'$.owner');
```

サポート範囲と実行計画の例は、[TAG のインデックスとパフォーマンス](/ja/dbms/tables/tag/index-performance/)を参照してください。

## TRANSACTION のインデックス {#transaction-indexes}

TRANSACTION は、PRIMARY KEY、UNIQUE INDEX、一般の単一・複合インデックスをサポートします。

```sql
CREATE PRIMARY KEY INDEX idx_pk_order ON orders (order_id);
CREATE UNIQUE INDEX uidx_account_email ON account (email);
CREATE UNIQUE INDEX uidx_tenant_login ON account (tenant_id, login_name);
CREATE INDEX idx_category_name ON product (category, product_name);
```

テーブルごとに 1 つの主キーを定義できます。`PRIMARY KEY (B, A)` または `CREATE PRIMARY KEY INDEX` で最大 16 列まで指定でき、宣言順を保ちます。すべてのキー列が NULL でなく、キーの組み合わせが一意である必要があります。列単位とテーブル単位の主キー宣言は併用できません。複合主キーには `AUTO_INCREMENT` を使えません。

UNIQUE インデックスは複合キーに対応し、NULL を含むキー同士は重複とみなしません。

## VOLATILE と LOOKUP のインデックス {#volatile-and-lookup-indexes}

VOLATILE と LOOKUP は REDBLACK メモリインデックスを使います。上の LOG の例と同じデータベース・アカウントを使う場合は、`idx_status` と重複しないように名前を変えてください。

```sql
CREATE INDEX idx_status ON device_status (status) INDEX_TYPE REDBLACK;
```

タイプ別の主キーと追加インデックスの設計は、次を参照してください。

- [VOLATILE のインデックスとパフォーマンス](/ja/dbms/tables/volatile/index-performance/)
- [LOOKUP のインデックスとパフォーマンス](/ja/dbms/tables/lookup/index-performance/)

## DROP INDEX {#drop-index}

{{< sql_syntax name="drop-index" >}}

```text
drop_index_stmt ::= 'DROP INDEX' index_name [ 'ON' table_name 'METADATA' ]
```

TAG メタデータのインデックスでは `ON テーブル名 METADATA` で対象を示します。以下の通常のインデックスは `SHOW INDEX idx_status;` で実際のテーブルと列を確認してから削除します。

```sql
DROP INDEX idx_status;
```

対象インデックスを使用するセッションがある場合は、削除に失敗することがあります。削除前に実行計画と、そのインデックスを使用する本番クエリを確認してください。

## 関連文書 {#related-documentation}

- [SEARCH / ESEARCH / REGEXP](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)
- [クエリのパフォーマンスチューニング](/ja/dbms/operations/tuning/performance-query-tuning/)

<a id="transaction-search-indexes-ref"></a>

## TRANSACTION の検索インデックス {#transaction-search-indexes}

{{< dbms_since "v9.0.0" >}}

Standard Edition の TRANSACTION に、テキスト列の BM25 と VECTOR 列の HNSW/IVF を作成できます。構文の角括弧は省略可能な項目で、実際の SQL には入力しません。

```text
CREATE INDEX [IF NOT EXISTS] index_name ON table_name(text_column)
 INDEX_TYPE BM25 ANALYZER=analyzer;

CREATE INDEX [IF NOT EXISTS] index_name ON table_name(vector_column)
 INDEX_TYPE HNSW [hnsw_property [,hnsw_property] ...];

hnsw_property ::= DISTANCE=COSINE|L2|INNER_PRODUCT
 | M=integer | EF_CONSTRUCTION=integer | EF_SEARCH=integer
 | STORAGE_PRECISION=FLOAT32|FLOAT16

CREATE INDEX [IF NOT EXISTS] index_name ON table_name(vector_column)
 INDEX_TYPE IVF [ivf_property [,ivf_property] ...];

ivf_property ::= DISTANCE=COSINE|L2|INNER_PRODUCT | LISTS=integer | PROBES=integer
```

| オプション | 既定値と範囲 | 意味 |
|---|---|---|
| ANALYZER | `CJK_EN` または `KO_EN` を指定 | テキスト解析器 |
| DISTANCE | COSINE | 距離。照会の METRIC と合わせます。|
| M | 16, 2～64 | HNSW の隣接接続数 |
| EF_CONSTRUCTION | 200, M~4096 | HNSW 構築時の候補幅 |
| EF_SEARCH | 100, 1～10000 | HNSW 検索時の候補幅 |
| STORAGE_PRECISION | FLOAT32 または FLOAT16、既定 FLOAT32 | HNSW の索引表現。元の VECTOR は FLOAT32 |
| LISTS | 自動選択 | IVF のリスト数。自動選択では `min(1024,ceil(sqrt(ベクトルの行数)))` を基にメモリ予算に合わせて調整します。|
| PROBES | min(32,実際の LISTS)、1〜実際の LISTS | IVF で探索するリスト数 |

明示 LISTS を予算不足だけで自動縮小しません。
BM25 はキーワード検索と Hybrid のテキスト側、HNSW/IVF は近似検索に使います。
MODE AUTO が常に近似経路を選ぶわけではありません。

### 作成と完了確認 {#create-an-index-and-check-completion}

[最初の検索実習](/ja/dbms/ai-search/getting-started/)の `M89_DOCS` を使います。実習を最後まで済ませていれば同じインデックスがあるため、次の `ALTER INDEX ... WAIT` だけを実行してもかまいません。

```sql
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY)
 INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 120;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

作成コマンドが成功した後も構築作業が続く場合があります。`WAIT` と状態ビューで `READY` を確認します。`IF NOT EXISTS` は既存の名前の定義を保つため、指定した距離やオプションには変更されません。

### 変更と再構築 {#altering-and-rebuilding}

```text
ALTER INDEX index_name WAIT [TIMEOUT seconds];
ALTER INDEX index_name REBUILD;
ALTER INDEX index_name SET PROBES=integer;
```

WAIT の既定は 60 秒、TIMEOUT 0 は即時の状態確認です。タイムアウトは構築のキャンセルではありません。
REBUILD も受付後に WAIT と状態ビューで完了を確認します。
IVF の PROBES は再構築なしで変更できます。
LISTS、解析器、距離、HNSW の固定設定は再作成が必要です。
HNSW の M/EF は ALTER SET で変更しません。再作成中の可用性と影響を確認してください。

IVF の PROBES は再構築なしで変更できます。LISTS、アナライザー、距離、HNSW の固定オプションを変更するときはインデックスを作成し直します。HNSW の M と EF のオプションは ALTER SET では変更しません。再作成中のインデックスの利用可否とサービスへの影響を確認してください。

- [検索インデックスの状態](/ja/dbms/reference/system-catalog/search-indexes/)
- [検索構文](/ja/dbms/sql/syntax/search-syntax/)
- [運用と性能](/ja/dbms/ai-search/operations/)
