---
type: dbms
title: LOG のインデックス選択と検索への反映
weight: 60
toc: true
description: 時間範囲、数値、メッセージ内の単語に合わせてインデックスを選び、実行計画と結果を確認します。
nextstep: tables/log/operations-lifecycle
aliases:
  - /dbms/log-table-usage/index-performance/
  - /dbms-9.0/log-table-usage/index-performance/
---

{{< dbms_since >}}

エラーレベルが 3 の行と、メッセージに `timeout` という単語がある行では条件が異なります。値の比較には LSM、単語検索には KEYWORD を検討します。
実習で `timeout` を検索するとイベント 2 と 3 が選択されます。

検索結果が期待と異なる場合は、まず [SEARCH と LIKE の違い](/ja/dbms/tables/log/text-search-keyword-index/)を確認してください。
直近に入力した行だけがない場合は、[格納バッファとインデックスの処理タイミング](#when-data-and-indexes-become-visible-ref)を比較します。

<a id="index-tuning-log"></a>

<a id="choose-indexes-ref"></a>

## インデックスの選択 {#choose-indexes}

| 検索条件 | 検討するインデックス | 確認事項 |
|---|---|---|
| 数値・DATETIME などの値と範囲 | LSM | 条件に合う対応型と実際の実行計画 |
| VARCHAR・TEXT の単語・トークンパターン | KEYWORD | SEARCH、ESEARCH を使用。LIKE との検索結果の意味の違いを確認 |
| サポート型の繰り返し値の分析 | BITMAP | 値の分布とエンコーディング、入力・保存コスト |

LOG の`_arrival_time`範囲には、まず標準の時間アクセス経路を利用します。同じ目的のインデックスを慣習的に追加する必要はありません。サポート型と属性は[INDEX 構文](/ja/dbms/sql/syntax/index-syntax/)で確認してください。
一般的な RDBMS の複合インデックス設計をそのまま適用しないでください。

<a id="compare-results-before-and-after-index-creation-ref"></a>

## インデックス作成前後の比較 {#compare-results-before-and-after-index-creation}

```sql
CREATE LOG TABLE ch7_index (
    event_id   INTEGER,
    event_time DATETIME,
    severity   SHORT,
    message    VARCHAR(256)
);
INSERT INTO ch7_index VALUES (
    1, TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1, 'service started');
INSERT INTO ch7_index VALUES (
    2, TO_DATE('2026-01-01 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'database timeout');
INSERT INTO ch7_index VALUES (
    3, TO_DATE('2026-01-01 10:02:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'connection timeout');

EXPLAIN SELECT event_id FROM ch7_index WHERE severity = 3;

CREATE INDEX ch7_index_time ON ch7_index(event_time) INDEX_TYPE LSM;
CREATE INDEX ch7_index_message ON ch7_index(message) INDEX_TYPE KEYWORD;
CREATE INDEX ch7_index_severity ON ch7_index(severity)
    INDEX_TYPE BITMAP BITMAP_ENCODE = RANGE;

EXEC TABLE_FLUSH(ch7_index);
EXEC INDEX_FLUSH(ch7_index);

EXPLAIN SELECT event_id FROM ch7_index WHERE severity = 3;
EXPLAIN SELECT event_id FROM ch7_index WHERE message SEARCH 'timeout';

SELECT event_id FROM ch7_index
 WHERE message SEARCH 'timeout'
 ORDER BY event_id;
```

次は machsql でインデックス一覧を確認するコマンドです。SDK では上の SQL までを実行します。

```text
SHOW INDEXES;
```

`timeout` の検索では 2 番と 3 番が返ります。同じ 3 行で確認した実行計画の違いは以下のとおりです。

| 条件 | インデックス作成前 | インデックス作成後の例 |
|---|---|---|
| `severity = 3` | `FULL SCAN` | `INDEX SCAN` と `BITMAP RANGE` |
| `message SEARCH 'timeout'` | KEYWORD インデックスがないと[検索が拒否される](/ja/dbms/tables/log/constraints-errors-troubleshooting/) | `INDEX SCAN` と `KEYWORD` |

識別子と実行計画は導入環境によって変わります。数値のインデックス ID だけでなく、実際に使われた条件を確認してください。

<a id="when-data-and-indexes-become-visible-ref"></a>

## データとインデックスの反映 {#when-data-and-indexes-become-visible}

`TABLE_FLUSH`はテーブルデータを反映する操作、`INDEX_FLUSH`はインデックス構築が進むまで待機する操作です。実習で作成前後の計画と時間を比較するときは、上記のように区別して使用してください。

インデックスが存在しても、入力データ全体のインデックスへの反映が完了したとは限りません。構築の遅延は検索コストに影響し得ます。ただし、行を入力するたびに両方のコマンドを呼ぶと、バッチ入力の利点が減ります。
運用では入力レートとバックグラウンド処理速度を併せて監視し、必要な同期タイミングだけを決めてください。

インデックスへの反映が遅いことを理由に、同じデータを再入力しないよう注意してください。重複を避けるため、再入力前に元データの検索件数とインデックス状態を個別に確認する必要があります。

<a id="performance-measurement-criteria-ref"></a>

## 性能測定の基準 {#performance-measurement-criteria}

インデックス作成の前後でデータ量、条件値、同時入力の負荷をそろえます。1 回の実行時間に加え、繰り返し照会したときの時間、入力スループット、インデックス容量、構築の遅れを記録します。
LIKE と REGEXP は元の文字列に条件を適用するので、先に時間範囲を絞ると検査対象を減らせます。KEYWORD インデックスがあっても LIKE が SEARCH に切り替わることはありません。

```sql
DROP INDEX ch7_index_severity;
DROP INDEX ch7_index_message;
DROP INDEX ch7_index_time;
DROP TABLE ch7_index;
```

計画を読み取りにくい場合は、クエリと EXPLAIN の結果を比較してください。 [インデックスチューニング](/ja/dbms/operations/tuning/index-tuning/)の診断手順が、次の確認箇所を決める参考になります。
