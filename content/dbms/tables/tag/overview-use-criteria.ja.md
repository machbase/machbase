---
type: dbms
title: TAG テーブルと観測の単位
weight: 10
toc: true
description: センサー名 1 つに複数の測定行が対応する理由と、BASETIME と BASEDISTANCE を選ぶ基準を確認します。
nextstep: tables/tag/table-structure-schema
aliases:
  - /dbms/tag-table-usage/overview-use-criteria/
  - /dbms-9.0/tag-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

センサー 1 台の 1 日の傾向を見るなら時刻、配管の厚さが減った箇所を探すなら距離が基準になります。TAG は繰り返し観測する対象を名前でまとめます。
同じ名前で複数行を入力でき、名前が同じというだけで重複が排除されることはありません。

| 確認したいこと | タグ名の範囲 | 軸 |
|---|---|---|
| いつ温度が上昇したか | 温度センサー 1 台 | `BASETIME` で測定時刻を指定 |
| どの位置で厚さが減ったか | 配管 1 本の 1 回の検査 | `BASEDISTANCE` で基準点からの距離を指定 |

来月同じ配管を再検査すると、同じ場所でも異なる値が得られることがあります。前回と区別するために検査回を名前に含める方法は[距離軸の設計](/ja/dbms/tables/tag/table-structure-schema/#distance-axis-design-tag)を参照してください。

<figure class="dbms-figure">
<figcaption>センサー 1 台で 2 回測定した場合</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="TEMP_001 の 25.5 と 25.7 は別々の DATA 行です。現在の設置場所は METADATA の 1 行に保存します。" viewBox="0 0 760 207" xmlns="http://www.w3.org/2000/svg">
<title>センサー 1 台で 2 回測定した場合</title>
<text x="119" y="29" class="flow-label">タグ名</text>
<text x="372" y="29" class="flow-label">DATA · 測定履歴</text>
<text x="636" y="29" class="flow-label">METADATA · 現在の属性</text>
<rect x="22" y="71" width="194" height="70" rx="8" fill="var(--mist)"/>
<text x="119" y="104">TEMP_001</text>
<text x="119" y="124" class="flow-detail">センサー 1 台</text>
<rect x="274" y="46" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="71">10:00 · 25.5</text>
<text x="372" y="91" class="flow-detail">1 回目の測定</text>
<rect x="274" y="112" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="137">10:01 · 25.7</text>
<text x="372" y="157" class="flow-detail">2 回目の測定</text>
<rect x="537" y="71" width="198" height="70" rx="8" fill="var(--tint)"/>
<text x="636" y="104">設置場所 · 1 階</text>
<text x="636" y="124" class="flow-detail">現在の登録情報 1 行</text>
<path d="M216 106 H245 V73 H273 m-8 -6 8 6 -8 6 M245 106 V139 H273 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M537 106 H505 V73 H471 m8 -6 -8 6 8 6 M505 106 V139 H471 m8 -6 -8 6 8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="119" y="191" class="flow-detail">名前は 1 つ</text>
<text x="372" y="191" class="flow-detail">異なる観測 2 件</text>
<text x="636" y="191" class="flow-detail">両時点に同じ場所を表示</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>タグ名 1 つ</strong><br>温度計 TEMP_001</div>
<div><strong>DATA 2 行</strong><br>10:00 に 25.5、10:01 に 25.7</div>
<div><strong>METADATA 1 行</strong><br>2 回の観測に現在の設置場所 1 階を表示</div>
</div>
<p>設置場所は測定ごとにはコピーされません。以前の場所も残したい場合は、測定時の設置場所を別途記録してください。</p>
</figure>

<a id="overview-tag-characteristics"></a>

## TAG テーブルの特性 {#tag-table-characteristics}

`PRIMARY KEY` はタグ名を指定します。リレーショナルテーブルの行ごとの一意キーとは役割が異なります。1 つのテーブルには時間軸か距離軸のどちらか 1 つを指定します。

```sql
-- 時間に沿って発生した観測値を保存する時間軸 TAG です。
CREATE TAG TABLE ch5_overview_time (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- 距離や位置の区間に基づいて観測値を保存する距離軸 TAG です。
-- 距離軸 TAG では ROLLUP を使用できません。
CREATE TAG TABLE ch5_overview_distance (
    name     VARCHAR(64) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

どちらの例も 1 列目が名前、2 列目が軸です。時間軸には `DATETIME BASETIME`、距離軸には `DOUBLE`、`LONG`、`ULONG` のいずれかと `BASEDISTANCE` を使います。`SUMMARIZED` を使う場合は 3 列目に指定します。
列順と指定可能な型は[作成、変更、削除](/ja/dbms/tables/tag/create-alter-drop/)、モデル別の設計判断は[テーブル構造とスキーマ](/ja/dbms/tables/tag/table-structure-schema/)を参照してください。

`SUMMARIZED`は代表値の統計・集計に使用する列を指定する属性であり、ROLLUP オブジェクトを自動作成するものではありません。

次の表は例のテーブルの列一覧ではなく、TAG テーブルの使用時に区別するデータの範囲です。DATA はユーザーが入力する観測行で、METADATA と STAT はタグごとの属性・統計を確認するための別の範囲です。

| データの範囲 | 意味 |
|---|---|
| タグ名 | センサーや繰り返し観測する対象を識別する最初の列 |
| DATA | ユーザーが入力する観測行。軸の値と複数のデータ列 |
| METADATA | タグごとの位置・単位・設定などの現在の属性。通常の DATA 列とは区別 |
| STAT | `V$<TABLE>_STAT`で確認するタグごとの入力統計。例のテーブルの直接の列ではない |

<a id="overview-tag-use-criteria"></a>

## TAG が適している場合 {#when-to-use-tag}

- 同じスキーマで複数の対象の履歴を継続して追加します。
- 特定タグの時間・距離範囲を頻繁に検索します。
- 現在の属性を条件としてタグを選択し、その履歴を分析します。
- 時間軸 TAG で繰り返し区間統計を保存・検索する必要があります。この場合、ROLLUP の設計は [TAG ROLLUP](/ja/dbms/tables/rollup/)で別途確認します。

単一値モデルでは測定項目ごとにタグを分けます。複数値モデルでは同じ観測で得られた温度や圧力などを 1 行にまとめます。時刻の異なる値を無理に同じ行へ入れず、欠損と品質の扱いを決めます。
時系列の同じ時刻のデータも重複収集の可能性があるため、名前、時刻、値に関する重複処理規則を別途確認します。

<a id="overview-tag-not-use"></a>

## 他のテーブルを検討する場合 {#when-to-consider-other-tables}

| 要件 | 検討する代替案 |
|---|---|
| 観測対象よりイベント自体が重要なイベント検索 | LOG |
| 永続的なマスターデータの一般条件による検索・変更 | LOOKUP |
| 複数の DML に対する明示的なトランザクションとリレーショナルな変更 | TRANSACTION（Standard Edition 専用） |
| 元データから再構成できる共有状態キャッシュ | VOLATILE |

TAG でも JOIN と制限付きの値補正を使用できます。「JOIN が必要なら TAG は使えない」 「計測値は必ず TAG に保存する」といった判断は避けます。

ただし、DATA の UPDATE は Standard Edition 専用です。Cluster Edition では METADATA UPDATE のみ使用できるため、値補正が必要な場合は再入力と再集計の手順も設計します。

<a id="overview-tag-design-flow"></a>

## 設計手順 {#design-sequence}

1. タグがセンサー・装置・検査回のどれを識別するかを決めます。
2. 測定時刻または距離・位置の意味と単位を決めます。
3. 値の型、NULL と品質表示、観測周期を決めます。
4. 観測ごとに保存する属性と現在の METADATA を区別します。
5. 区間検索・集計・補正・保管の要件を Edition のサポート範囲と照合します。

作成直後のテーブルにはまだデータがありません。まず machsql で構造を確認し、`BASETIME` と `BASEDISTANCE` の宣言を比較してください。SDK では `DESC` コマンドを省略します。

```text
-- 例のテーブルのスキーマを確認します。
DESC ch5_overview_time;
DESC ch5_overview_distance;
```

両方のテーブルを作成した場合は、次のように削除してください。

```sql
-- 後の例と名前が重複しないように削除します。
DROP TABLE ch5_overview_distance;
DROP TABLE ch5_overview_time;
```

次は[スキーマ設計](/ja/dbms/tables/tag/table-structure-schema/)と [入力・検索の実習](/ja/dbms/tables/tag/data-input-mutation/)です。
