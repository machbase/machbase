---
type: dbms
title: TAG の検索条件に合うインデックスを選ぶ
weight: 60
toc: true
description: タグ名と軸の範囲を絞り、測定値、メタデータ、JSON パスの検索条件を区別します。
nextstep: tables/tag/operations-lifecycle
aliases:
  - /dbms/tag-table-usage/index-performance/
  - /dbms-9.0/tag-table-usage/index-performance/
---

{{< dbms_since >}}

「ライン A で 80 を超えたセンサー」と「アラーム状態を送ったセンサー」では調べる内容が異なります。前者は場所と測定値の両方を、後者は各測定の JSON 文書内の `state` を確認します。
2 つの結果が異なる理由を確認してから、`EXPLAIN` で条件ごとのアクセス経路を比較してください。

例では `TEMP-02` の 95.0 がアラーム検索には出ますが、場所も限定した検索には出ません。条件と範囲が目的に合っていることを確認してからセカンダリインデックスを選択します。

<a id="index-tuning-tag"></a>
<a id="original-85-tag-indexes"></a>

## 基本的な検索経路 {#basic-query-paths}

TAG テーブルは`PRIMARY KEY`のタグ名と`BASETIME`または`BASEDISTANCE`の軸を基準として検索できるように、必要な構造を自動管理します。
アプリケーションは、生成されるシステムオブジェクトの名前や保存段階に依存しないでください。

| 検索条件 | 調整方針 |
| --- | --- |
| 1 タグの軸範囲 | タグ名と軸範囲の両方を明示 |
| 複数タグの同じ時間範囲 | まず時間範囲を制限し、対象タグ数を管理 |
| メタデータ属性 | TAG `METADATA`列として定義 |
| 繰り返す時間集計 | ROLLUP を検討 |
| 値条件が中心の検索 | 値列のセカンダリインデックスを実行計画で検証 |

タグ名や軸範囲を指定せず広範囲のデータを検索すると、読み取り範囲が大きくなります。常に高速と考えず、実際のデータ量で`EXPLAIN`の結果と実行時間を確認してください。

## METADATA 列 {#metadata-columns}

設置場所や機器の種類など、タグごとに 1 回定義する属性は `METADATA` 列にします。通常のスカラー型の METADATA 列には検索用インデックスが自動で用意されます。
JSON 列自体には自動インデックスがないので、必要な JSON パスにインデックスを定義します。数値 ARRAY のメタデータ列は自動と明示的なインデックスのどちらにも対応しません。
詳しい規則は [TAG メタデータ](/ja/dbms/tables/tag/tag-metadata/)を参照してください。

時系列値や頻繁に変化する状態を METADATA に入れると、更新経路と意味が不明確になります。値の性質に応じて TAG データ列、LOOKUP、VOLATILE、または TRANSACTION（Standard Edition 専用） テーブルを検討してください。

<a id="secondary-indexes-on-value-columns-ref"></a>

## 値列のセカンダリインデックス {#secondary-indexes-on-value-columns}

値条件を頻繁に使用する場合は、`INDEX_TYPE TAG`のセカンダリインデックスを検討できます。追加インデックスは入力・保存コストを増やすため、作成前後の代表的なクエリを比較します。

次の例では専用の名前で値と JSON パスのインデックスを作成し、実行計画を確認して全オブジェクトを削除します。小規模なサンプルは構文と結果の検証用であり、性能の優位性を示すものではありません。
名前が重複しない独立した環境で実行します。

```sql
CREATE TAG TABLE ch5_index_tag (
    name    VARCHAR(32) PRIMARY KEY,
    time    DATETIME BASETIME,
    value   DOUBLE,
    payload JSON
) METADATA (
    location VARCHAR(64)
);

INSERT INTO ch5_index_tag METADATA VALUES ('TEMP-01', 'LINE-A');
INSERT INTO ch5_index_tag METADATA VALUES ('TEMP-02', 'LINE-B');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'),
     10.0, '{"state":"normal"}');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'),
     90.0, '{"state":"alarm"}');
INSERT INTO ch5_index_tag VALUES
    ('TEMP-02', TO_DATE('2026-01-01 00:02:00', 'YYYY-MM-DD HH24:MI:SS'),
     95.0, '{"state":"alarm"}');

CREATE INDEX idx_ch5_index_tag_value
    ON ch5_index_tag (value) INDEX_TYPE TAG;
CREATE INDEX idx_ch5_index_tag_json
    ON ch5_index_tag (payload->'$.state');

EXPLAIN SELECT name, time, value
  FROM ch5_index_tag
 WHERE name = 'TEMP-01'
   AND time BETWEEN TO_DATE('2026-01-01', 'YYYY-MM-DD')
                AND TO_DATE('2026-01-02', 'YYYY-MM-DD')
   AND value > 80.0;

SELECT name, value FROM ch5_index_tag
 WHERE location = 'LINE-A' AND value > 80.0
 ORDER BY name, time;
SELECT name, value FROM ch5_index_tag
 WHERE payload->'$.state' = 'alarm'
 ORDER BY name, time;

DROP INDEX idx_ch5_index_tag_json;
DROP INDEX idx_ch5_index_tag_value;
DROP TABLE ch5_index_tag;
```

最初の SELECT は TEMP-01 の 90.0 を 1 行、2 番目は TEMP-01 の 90.0 と TEMP-02 の 95.0 を返します。
インデックス作成の前後で結果が同じことを確認し、運用規模のデータでは照会時間に加え入力コストとインデックスサイズも比較します。

JSON パス演算子の戻り値の型と比較値の型を合わせ、対象パスが実際にインデックスを使用するか `EXPLAIN`で確認します。

## 適用できない調整方法 {#tuning-methods-that-do-not-apply}

- TAG の軸列には別途インデックスを作成しません。
- LOG 用の`MINMAX_CACHE_SIZE`設定を TAG の値列に適用しません。
- 広い期間の繰り返し集計をセカンダリインデックスだけで解決しようとせず、ROLLUP を検討します。

正確なインデックス構文は[SQL 構文リファレンス](/ja/dbms/sql/syntax/)、測定とチューニング手順は[クエリチューニング](/ja/dbms/operations/tuning/performance-query-tuning/)を参照してください。
