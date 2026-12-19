---
type: dbms
title: LOOKUP の主キーとセカンダリインデックス
weight: 60
toc: true
description: 機器 ID と設置場所で同じ機器を検索し、メモリ上の主キーとセカンダリインデックスを比較します。
nextstep: tables/lookup/operations-lifecycle
aliases:
  - /dbms/lookup-table-usage/index-performance/
  - /dbms-9.0/lookup-table-usage/index-performance/
---

{{< dbms_since >}}

この例では、ID で `DEV-01` を探すクエリもソウルの機器を探すクエリも結果は同じです。主キーで特定できるのは 1 台ですが、ソウルの機器は今後増えることがあります。
場所で探す頻度と一致する行数を調べてから、セカンダリインデックスが必要かを決めてください。

追加のインデックスも全行とともにメモリを使用します。追加前に[共有メモリの上限](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)と再起動時に復元するデータ量を確認してください。

<a id="index-tuning-lookup-volatile"></a>
<a id="original-85-lookup-indexes"></a>
<a id="index-strategy-lookup"></a>

## LOOKUP のインデックスチューニング {#tune-lookup-indexes}

LOOKUP の PRIMARY KEY には赤黒木インデックスが自動作成されます。全行とインデックスは、SQL 検索中にメモリに常駐します。必要に応じて、非 PK 列にも赤黒木のセカンダリインデックスを追加できます。

### LOOKUP テーブルのインデックス {#lookup-table-indexes}

#### 主キー（PK）の自動赤黒木インデックス {#automatic-red-black-tree-index-on-the-pk}

LOOKUP テーブルを作成すると、主キー（PRIMARY KEY）に赤黒木インデックスが自動で作成されます。各エントリーは、そのキーの全列値を持つメモリ上の行を指します。
ディスクに永続保存しながら、小規模なマスターデータをメモリ上でキーにより繰り返し検索するのに適しています。

```sql
CREATE LOOKUP TABLE ch9_index_device (
    device_id   VARCHAR(64) PRIMARY KEY,  -- 赤黒木を自動作成
    device_name VARCHAR(128),
    location    VARCHAR(256),
    category    VARCHAR(32)
);

INSERT INTO ch9_index_device VALUES ('DEV-01', 'Boiler', 'Seoul', 'temperature');
INSERT INTO ch9_index_device VALUES ('DEV-02', 'Pump',   'Busan', 'pressure');
```

```sql
-- PK 検索に赤黒木インデックスを使用
SELECT device_id, device_name, location FROM ch9_index_device
 WHERE device_id = 'DEV-01';
```

結果は 1 行です。イベントログと結合するときも LOOKUP 側は主キー（PK）で検索します。

```sql
CREATE LOG TABLE ch9_index_event (device_id VARCHAR(64), level SHORT);
INSERT INTO ch9_index_event VALUES ('DEV-01', 3);
INSERT INTO ch9_index_event VALUES ('DEV-02', 1);
EXEC TABLE_FLUSH(ch9_index_event);

SELECT e.device_id, e.level, d.location
  FROM ch9_index_event e, ch9_index_device d
 WHERE e.device_id = d.device_id
 ORDER BY e.device_id;
```

`DEV-01` には重大度 3 と `Seoul`、`DEV-02` には重大度 1 と `Busan` が表示されます。実際のイベント履歴では LOG 側に時間範囲を指定して読み込み区間を絞ってください。

#### 非 PK 列のセカンダリインデックス {#secondary-indexes-on-non-pk-columns}

非 PK 列にも赤黒木セカンダリインデックスを作成できます。セカンダリインデックスがない列でフィルタリングすると、テーブル全体を順次スキャンします。

```sql
-- 頻繁にフィルタリングする非 PK 列にセカンダリインデックスを作成
CREATE INDEX ch9_index_device_location ON ch9_index_device(location);

SELECT device_id FROM ch9_index_device WHERE location = 'Seoul';

-- インデックスのない列は全件走査になる場合があります
SELECT device_id FROM ch9_index_device WHERE category = 'temperature';
```

両方のクエリが DEV-01 を返します。結果が同じでもアクセス経路が異なるため、実際の比較は本番規模のデータで実行計画と併せて確認します。

セカンダリインデックスは検索を高速化しますが、更新コストとメモリ使用量が増えます。頻繁に使用する条件列だけに作成してください。

#### LOOKUP テーブルの使用指針 {#lookup-usage-guidelines}

PRIMARY KEY と赤黒木セカンダリインデックスの検索コストは、木のサイズに応じて増加します。インデックスのない条件は、メモリにロードされた全行をスキャンします。
行数だけで使用限界を決めず、全行の実サイズ、可変長値、インデックス数、検索と更新の比率を同じワークロードで測定してください。サーバー起動時には永続データをすべて読み取り、メモリ行とインデックスを構築するため、起動時間も確認します。

| 使用パターン | 適合性 |
|----------|-------|
| 主キー（PK）で機器情報を検索 | 主キー（PK）での検索に適している |
| 非 PK 列でリスト検索 | セカンダリインデックス作成時に適している |
| 小規模なコードマスター | 適している |
| 全行がサーバーメモリに収まらない大規模マスターデータ | TRANSACTION テーブルを検討 |
| リレーショナルトランザクションが必要なマスターデータ | TRANSACTION テーブルを検討 |

### VOLATILE との区別 {#how-lookup-differs-from-volatile}

VOLATILE は、再起動時にデータが消失する別のテーブルタイプです。インデックス設計は[VOLATILE のインデックスとパフォーマンス](/ja/dbms/tables/volatile/index-performance/)を参照してください。

### 大容量のマスターデータが必要な場合 {#large-reference-datasets}

LOOKUP テーブルのサイズとセカンダリインデックスの更新コストを考慮し、次のシナリオでは代替方法を検討します。

**例** · 設備のマスターデータを複数列で絞り込み、変更履歴も保持する場合

```sql
-- 代替案は LSM/BITMAP インデックス付きの LOG テーブル
CREATE LOG TABLE ch9_index_device_hist (
    device_id   VARCHAR(64),
    device_name VARCHAR(128),
    location    VARCHAR(256),
    category    VARCHAR(32),
    updated_at  DATETIME
);

-- 非 PK 列にインデックスを作成可能
CREATE INDEX ch9_index_hist_location ON ch9_index_device_hist (location);
CREATE INDEX ch9_index_hist_category ON ch9_index_device_hist (category) INDEX_TYPE BITMAP;
```

LOG は行を追記するテーブルなので、マスターデータの更新をどのように履歴として残すかを決めてください。

実習で使用したオブジェクトは、次のように削除します。

```sql
DROP TABLE ch9_index_device_hist;
DROP INDEX ch9_index_device_location;
DROP TABLE ch9_index_event;
DROP TABLE ch9_index_device;
```

### 要点 {#key-points}

- PRIMARY KEY インデックスは自動作成されます。
- 繰り返す非 PK 条件にだけセカンダリインデックスを作成します。
- 行・可変長値・インデックスのメモリ、起動時間、更新負荷を併せて測定します。
