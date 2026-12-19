---
type: dbms
title: テーブルの種類を選ぶ
weight: 10
toc: true
description: 履歴を残す場合、業務データを更新する場合、再起動後に状態を再構築する場合の選び方を比較します。
nextstep: schema-design/schema-objects-definition
aliases:
  - /dbms/data-modeling-table-design/table-types-selection-type/
  - /dbms-9.0/data-modeling-table-design/table-types-selection-type/
---

{{< dbms_since >}}

同じモーターの記録をまとめる前に、入力のたびに**新しい行を残す**のか、次の入力で**既存の行を変える**のかを確認してください。さらに再起動後も残すべき値と、取り消す操作の単位を決めれば候補を絞れます。

| データ | 最初に検討する種類 | 比較する基準 |
|---|---|---|
| モーター温度、配管の位置別の厚さ | [TAG](/ja/dbms/tables/tag/) | 繰り返し測定する対象の名前と時刻または距離で照会 |
| モーターのアラーム、受信パケット | [LOG](/ja/dbms/tables/log/) | イベントごとに 1 行を追加して受信順に追跡 |
| 部品在庫と出庫注文 | [TRANSACTION](/ja/dbms/tables/transaction/) | 複数の変更をまとめて確定または取り消すかを確認 |
| 設備 ID と設置場所 | [LOOKUP](/ja/dbms/tables/lookup/) | メモリに常駐できるマスターデータか確認 |
| 画面に表示する現在の状態 | [VOLATILE](/ja/dbms/tables/volatile/) | 再起動後に元データから再構築できるか確認 |

[選択の流れ](#selection-decision) · [機能比較表](#comparison-tag-log-rdb-volatile-lookup) · [TRANSACTION と LOOKUP の比較](#comparison-rdb-vs-lookup)

<a id="table-types-type"></a>

ここでの永続性とは、サーバーを正常に停止し、再起動してもデータが保持される性質です。[データモデルの概念](/ja/dbms/concepts/concepts/#time-series)も確認してください。

## テーブルを選ぶ前のデータ整理 {#describe-the-data-before-choosing-a-table}

テーブルに名前を付ける前に、1 行が表す事実を 1 文で書きます。同じ設備からのデータでも「温度測定 1 件」「現在の運転状態 1 件」「保守作業 1 件」では行の単位が異なり、キーも変更方法も変わります。

| 設計上の問い | 設備監視で決める内容 |
|---|---|
| 1 行は何を表すか | センサー 1 台の 1 回の測定か、設備の現在の状態かを区別 |
| 何を使って検索するか | センサー名と発生時刻、設備 ID、保守作業番号 |
| 値はどう変わるか | 新しい履歴の追加、不正な値の補正、現在の行の上書き |
| まとめて確定する変更はあるか | 保守作業の登録と部品数量の変更を 1 トランザクションにまとめるか決定 |
| どれだけの期間を保存するか | 元データと集計結果の保存期間、再起動後の再構築の可否 |
| どの程度の規模か | タグ数、秒あたりの行数、行サイズ、マスターデータとインデックスのメモリ使用量 |

たとえば温度履歴には TAG、アラームイベントには LOG、設備コード表には LOOKUP が候補になります。部品在庫の変更と作業の登録をまとめて確定するには Standard Edition の TRANSACTION を検討します。
元データから再構築できる現在の状態のキャッシュは、VOLATILE に分けて保存できます。1 つのテーブルにまとめる前に、各行の意味と失敗時の復旧方法を整理してください。

<a id="selection-decision"></a>

## テーブルの種類を選ぶ手順 {#table-type-selection-guide}

以下の流れで候補を絞ってから、必要な DML、トランザクション、メモリ使用量、エディションごとの対応を比較表で確認します。たとえばマスターデータでも複数の変更を 1 トランザクションにまとめる必要があれば、LOOKUP に代えて TRANSACTION を検討します。

### 選択フロー {#decision-flow}

<figure class="dbms-figure">
<figcaption>新しい行の追加か既存行の変更かでテーブルを選ぶ</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="測定には TAG、イベントには LOG、まとめて確定する更新には TRANSACTION、マスターには LOOKUP、再構築できる状態には VOLATILE を検討します。" viewBox="0 0 760 310" xmlns="http://www.w3.org/2000/svg">
<title>新しい行の追加か既存行の変更かでテーブルを選ぶ</title>
<text x="113" y="29" class="flow-label">目的</text>
<text x="386" y="29" class="flow-label">行の扱い</text>
<text x="654" y="29" class="flow-label">最初の候補</text>
<path d="M205 88 H244 V65 H281 m-8 -6 8 6 -8 6 M244 88 V118 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<path d="M205 218 H244 V166 H281 m-8 -6 8 6 -8 6 M244 218 H281 m-8 -6 8 6 -8 6 M244 218 V270 H281 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="18" y="56" width="187" height="69" rx="8" fill="var(--tint)"/>
<text x="111.5" y="88.5">履歴を蓄積</text>
<text x="111.5" y="108.5" class="flow-detail">入力ごとに 1 件追加</text>
<rect x="18" y="183" width="187" height="69" rx="8" fill="var(--mist)"/>
<text x="111.5" y="215.5">現在値・業務状態</text>
<text x="111.5" y="235.5" class="flow-detail">既存行を変更</text>
<rect x="282" y="45" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="70">時間・距離ごとの観測</text>
<path d="M490 65 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="45" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="70">TAG</text>
<rect x="282" y="98" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="123">アラームや再接続</text>
<path d="M490 118 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="562" y="98" width="180" height="40" rx="8" fill="var(--tint)"/>
<text x="652" y="123">LOG</text>
<rect x="282" y="146" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="171">複数の変更を一括確定</text>
<path d="M490 166 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="146" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="171">TRANSACTION</text>
<rect x="282" y="198" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="223">再起動後も残すマスター</text>
<path d="M490 218 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="198" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="223">LOOKUP</text>
<rect x="282" y="250" width="208" height="40" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="386" y="275">再構築できる状態</text>
<path d="M490 270 H561 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<rect x="562" y="250" width="180" height="40" rx="8" fill="var(--mist)"/>
<text x="652" y="275">VOLATILE</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>履歴を蓄積</strong><br>センサーの繰り返し測定は TAG、アラームとイベントは LOG</div>
<div><strong>まとめて確定・取消しする業務</strong><br>Standard Edition の TRANSACTION</div>
<div><strong>よく参照する現在値</strong><br>再起動後も保持するマスターは LOOKUP、再構築できる状態は VOLATILE</div>
</div>
<p>1 台の設備にも複数の型を使えます。例えばセンサー履歴は TAG に残し、現在の状態だけを VOLATILE から表示します。</p>
</figure>

<details><summary>質問ごとに選択の手順を表示</summary>

```text
センサーや機器の測定値ですか？
  ├── YES → 時間軸ですか？  YES → TAG TABLE (BASETIME)
  │         距離軸ですか？  YES → TAG TABLE (BASEDISTANCE)
  └── NO  ↓

追記専用のイベント、ログ、パケットですか？
  ├── YES → LOG TABLE
  └── NO  ↓

繰り返し参照・更新するコードやマスター情報ですか？
  ├── YES → LOOKUP TABLE
  └── NO  ↓

再起動時に破棄できるメモリ上の状態やキャッシュですか？
  ├── YES → VOLATILE TABLE
  └── NO  ↓

一般の業務データ（UPDATE、DELETE、SELECT、INSERT がすべて必要）
  └── TRANSACTION TABLE
```

</details>

### 主な判断基準 {#key-criteria}

| 質問 | タイプ |
|------|------|
| 時間または距離に基づく計測値か | TAG |
| 元イベントを追記し、古い範囲だけを削除するか | LOG |
| PRIMARY KEY が必要な参照データを繰り返し検索・更新するか | LOOKUP |
| 再起動でデータが消えてもよいか | VOLATILE |
| 一般的なリレーショナル業務（INSERT/UPDATE/DELETE/SELECT）か | TRANSACTION |

### 参照と更新が両方必要な場合 {#when-you-need-both-reads-and-updates}

収集機器の**元の履歴**を TAG に蓄積し、画面では毎回 1 行だけを読み出せるよう、最新状態を VOLATILE に置くことができます。元データとキャッシュは別々の処理です。
元データを書き込んだ後にキャッシュ更新が失敗したら、どの時刻の値を読み直して既存値と比較するかを決めておく必要があります。[現在の状態のキャッシュ実習](/ja/dbms/schema-design/patterns-modeling/#state-cache-status-modeling)で両方の操作を区別してください。

### 注意事項 {#considerations}

- イベントごとに一意なタグ名を付けると、タグ数とメタデータが増え続けます。繰り返し計測する対象がないイベントには LOG を検討します。
- LOG の元の行は修正できません。特定の業務キーの行だけを削除する一般条件の DELETE にも対応していません。`BEFORE`、`OLDEST`、`EXCEPT`、全行削除の範囲は [LOG のライフサイクル管理](/ja/dbms/tables/log/operations-lifecycle/)を確認します。
- TRANSACTION は Standard Edition で利用できます。Cluster Edition でマスターテーブルを管理する場合は、先に LOOKUP のメモリ上限とトランザクションへの参加可否を確認します。複数文をまとめてロールバックする必要があれば LOOKUP だけでは要件を満たせません。
- VOLATILE のデータは再起動で消失します。

<a id="comparison-tag-log-rdb-volatile-lookup"></a>

## タイプ比較表 {#type-comparison}

### 機能比較 {#feature-comparison}

| 項目 | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| DDL | `CREATE TAG TABLE` | `CREATE LOG TABLE` | `CREATE TABLE` / `CREATE TRANSACTION TABLE` / `CREATE TXN TABLE` | `CREATE VOLATILE TABLE` | `CREATE LOOKUP TABLE` |
| 主用途 | センサー・計測 | イベント・ログ | リレーショナル業務 | 一時集計 | コード・参照データ |
| INSERT | O | O | O | O | O |
| UPDATE | Standard Edition でタグと BASETIME の条件が必要 | X | 一般条件 | 主キーの一致 | WHERE 必須、主キーは修正不可 |
| DELETE | O（BEFORE、条件指定、全行） | O（BEFORE、OLDEST、EXCEPT、全行） | O | O（PK 一致、全行） | O（一般条件、全行削除） |
| PRIMARY KEY | 必須 | X | 任意 | 任意 | 必須 |
| BASETIME | 必須（時間軸） | X | X | X | X |
| _arrival_time | X | 自動追加 | X | X | X |
| インデックス | タグと軸によるアクセス、対応するセカンダリインデックス | BITMAP/KEYWORD/LSM | BTREE PK とセカンダリインデックス | キーとセカンダリインデックス | キーとセカンダリインデックス |
| 永続性 | O | O | O | X（メモリのみ） | O |
| Cluster Edition | O | O | X | O | O |

Append API の対応は、テーブルだけでなく SDK と入力経路でも変わります。 [SDK Append 対応表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)で使用するドライバーとテーブルの組み合わせを確認します。

### ストレージ特性 {#storage-characteristics}

| 項目 | TAG | LOG | TRANSACTION | VOLATILE | LOOKUP |
|------|-----|-----|-----|----------|--------|
| ストレージ | 列指向 | 列指向 | 行指向（リレーショナル） | メモリ | 永続保存 + 全行がメモリに常駐 |
| 容量検討基準 | タグ数、元データ、ROLLUP、保存期間 | 元データ、検索インデックス、保存期間 | 行・インデックス・トランザクション負荷 | 全行とインデックスのメモリ | 全行とインデックスのメモリ、再起動時のロード時間 |

インメモリテーブルが小さいとは、固定の行数を意味しません。行幅、可変長値、セカンダリインデックスを含めて実メモリ使用量を測定します。ディスク型でも圧縮率やサーバー仕様だけで性能は保証されないため、代表的な入力とクエリを同時に実行します。

### TRANSACTION の制約 {#transaction-table-restrictions}

{{< dbms_since "v8.7.0" >}}

Standard Edition で 1 列以上を定義します。[対応範囲](/ja/dbms/reference/support-scope-constraints/rdb/)でトランザクションとインデックスの条件を確認してください。
9.0 で `TRUNCATE` のコミット動作が変わったため、まず[削除とロールバック](/ja/dbms/schema-design/alter-data-mutation-policy/#policy-truncate)を比較してください。

<a id="comparison-rdb-vs-lookup"></a>

## TRANSACTION と LOOKUP の比較 {#compare-transaction-with-lookup}

TRANSACTION テーブルと LOOKUP テーブルはどちらもリレーショナルデータを保存しますが、対象規模と機能が異なります。

### 比較表 {#comparison}

| 項目 | TRANSACTION テーブル | LOOKUP テーブル |
|------|-----------|--------------|
| DDL | `CREATE TRANSACTION TABLE` | `CREATE LOOKUP TABLE` |
| PRIMARY KEY | 任意 | 必須 |
| INSERT | O | O |
| UPDATE（WHERE あり） | O | O |
| UPDATE（WHERE なし） | O（全行） | X |
| DELETE | O | O |
| 明示的トランザクション | 複数文を COMMIT/ROLLBACK で制御 | 参加しない。文ごとに変更 |
| インデックス | BTREE PK とセカンダリインデックス | メモリ上のキーとセカンダリインデックス |
| データ規模 | ディスク容量とトランザクション負荷で検証 | 参照データの検索・更新負荷で検証 |
| JOIN 対象 | O | O |
| Cluster Edition | X | O |

### 選択ガイド {#selection-criteria}

**TRANSACTION を選ぶ場合**
- 明示的トランザクションとリレーショナル DML が必要。
- UPDATE・DELETE・INSERT・SELECT がすべて必要な一般的ワークロード。
- PRIMARY KEY なしで多様な列の組み合わせを検索。
- Standard Edition 環境。

**LOOKUP を選ぶ場合**
- コード表と参照データ。
- PRIMARY KEY 検索と単一行 UPDATE/DELETE が必要。
- Cluster Edition でも使用。
- 参照データをリアルタイムに更新。

### 例 {#example}

国コードの例ではマスターテーブルの名前を 1 件修正します。注文履歴では金額と数量の変更規則を一緒に設計する必要があります。`country_code` と `order_history` を使用していない専用の Standard Edition の DB で 1 文ずつ実行してください。

```sql
-- LOOKUP の国コード表（PK 検索と条件付き UPDATE）
CREATE LOOKUP TABLE country_code (
    code   VARCHAR(4)   PRIMARY KEY,
    name   VARCHAR(64)
);
INSERT INTO country_code VALUES ('KR', 'Republic of Korea');
UPDATE country_code SET name = 'Korea' WHERE code = 'KR';
SELECT code, name FROM country_code WHERE code = 'KR';

-- TRANSACTION の注文履歴（大規模、一般の UPDATE/DELETE に対応）
CREATE TRANSACTION TABLE order_history (
    order_id  LONG PRIMARY KEY,
    item_id   INTEGER,
    qty       INTEGER,
    amount    DECIMAL(18,2)
);
INSERT INTO order_history VALUES (12345, 501, 1, 12000.00);
UPDATE order_history SET qty = 10 WHERE order_id = 12345;
SELECT order_id, qty, amount FROM order_history WHERE order_id = 12345;
DELETE FROM order_history WHERE order_id = 12345;
SELECT COUNT(*) FROM order_history WHERE order_id = 12345;
```

| 照会順序 | 想定結果 |
|---|---|
| 国コードの変更後 | `KR`, `Korea` |
| 注文数量の変更後 | 注文 12345、数量 10、金額 12000.00 |
| 注文削除後 | 該当注文 0 件 |

テーブル作成に失敗したら、以降の入力や削除に進まないでください。同名で列の異なるテーブルが存在する可能性があります。最後の件数 0 だけで処理が終わったと判断せず、それ以前に変わった数量も確認してください。

この例では数量を変更しても `amount` は自動で再計算されません。実際の注文モデルでは単価、数量、合計の関係と一緒に変更する列を明示します。実習が終わったら、ここで作成したテーブルだけを `DROP TABLE` で削除します。

## 状態と日時の区別 {#distinguish-status-and-time}

{{< dbms_since "v9.0.0" >}}

稼働状態は BOOLEAN、製造日は DATE、毎日の開始時刻は TIME を使います。予約の現地日時は TIMESTAMP WITHOUT TIME ZONE、測定した瞬間は DATETIME に保存します。

[型の範囲と制約](/ja/dbms/sql/types/)
