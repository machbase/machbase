---
type: dbms
title: ROLLUP による区間集計
weight: 20
toc: true
description: 時間軸 TAG の集計間隔と実行周期を設定し、センサー別の統計、品質条件、補正後の再集計を確認します。
nextstep: tables/rollup/overview-use-criteria
aliases:
  - /neo/sql/rollup/
  - /dbms/tag-rollup-usage/
  - /dbms-9.0/tag-rollup-usage/
---

{{< dbms_since >}}

**ROLLUP** は、一定の区間ごとに統計値をあらかじめ計算して保存する機能です。元データの集計を繰り返す負荷を減らせますが、集計結果の保存領域と更新時間が必要です。

例えばダッシュボードで過去 1 か月の 5 分平均を繰り返し照会する場合は、時間軸の TAG に ROLLUP を作成し、`rollup()` で計算済みの統計値を読みます。

{{< dbms-path "初めての集計検証" "[1 分単位で集計](/ja/dbms/tables/rollup/overview-use-criteria/)" "[処理状況を確認](/ja/dbms/tables/rollup/ingestion-control-rollup/)" "[区間を検索](/ja/dbms/tables/rollup/query-syntax-rollup/)" "[元データと照合](/ja/dbms/tables/rollup/performance-tuning-rollup/)" >}}

設備の異常発生時に元の波形を見直したり、特定の測定値を補正したりする必要があるなら、元データも別途保存してください。区間の平均や最大値だけでは個々の測定値を復元できません。
距離軸の TAG は[距離区間ごとに集計](/ja/dbms/tables/tag/query-analysis/#tag-query-distance)します。

## 区別すべき 3 つの間隔 {#three-intervals-to-distinguish}

<figure class="dbms-figure">
<figcaption>10 秒ごとに起動し、1 分の統計から 5 分平均を求める</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="10 秒ごとに処理を要求し、1 分間隔で集計を保存して 5 分間隔の結果を返します。" viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>10 秒ごとに起動し、1 分の統計から 5 分平均を求める</title>
<text x="123" y="27" class="flow-label">5 分レポート</text>
<text x="490" y="27" class="flow-label">0 時から 5 分間の温度測定値</text>
<path d="M248 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="248" y="225" class="flow-detail">00:00</text>
<rect x="250" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="295" y="119">1 分目</text>
<circle cx="248.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="263.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="279.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="295.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="310.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="326.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M342 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="342" y="225" class="flow-detail">00:01</text>
<rect x="344" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="389" y="119">2 分目</text>
<circle cx="342.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="357.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="373.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="389.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="404.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="420.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M436 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="436" y="225" class="flow-detail">00:02</text>
<rect x="438" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="483" y="119">3 分目</text>
<circle cx="436.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="451.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="467.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="483.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="498.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="514.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M530 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="530" y="225" class="flow-detail">00:03</text>
<rect x="532" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="577" y="119">4 分目</text>
<circle cx="530.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="545.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="561.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="577.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="592.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="608.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M624 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="624" y="225" class="flow-detail">00:04</text>
<rect x="626" y="92" width="90" height="42" rx="8" fill="var(--mist)"/>
<text x="671" y="119">5 分目</text>
<circle cx="624.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="639.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="655.3" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="671.0" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="686.7" cy="63" r="3.8" fill="var(--a)"/>
<circle cx="702.3" cy="63" r="3.8" fill="var(--a)"/>
<path d="M718 44 V209" fill="none" stroke="var(--chart)" stroke-width="1" stroke-dasharray="3 3"/>
<text x="718" y="225" class="flow-detail">00:05</text>
<text x="123" y="58">起動周期</text>
<text x="123" y="77" class="flow-detail">10 秒ごとに起動</text>
<text x="123" y="108">保存する集計間隔</text>
<text x="123" y="127" class="flow-detail">1 分単位で集計</text>
<text x="123" y="164">クエリの区間</text>
<text x="123" y="184" class="flow-detail">5 分単位の結果</text>
<rect x="249" y="146" width="468" height="47" rx="8" fill="var(--tint)"/>
<text x="483" y="175">5 区間の合計と有効件数から平均を計算</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>WAKEUP INTERVAL · 10 秒</strong><br>処理が必要か頻繁に確認</div>
<div><strong>INTERVAL · 1 分</strong><br>測定時刻を 1 分単位にまとめて統計を保存</div>
<div><strong>rollup() · 5 分</strong><br>1 分集計 5 件の合計と有効件数から 1 区間の平均を計算</div>
</div>
<p>10 秒はジョブの起動周期です。10 秒ごとに処理が完了する保証はありません。</p>
</figure>

| 概念 | 意味 | 例 |
|---|---|---|
| 作成時の INTERVAL | 保存する集計バケットの間隔 | 1 MIN |
| WAKEUP INTERVAL | 集計ジョブを起動する周期 | 10 SEC |
| クエリのバケット | レポートが要求する結果区間 | `rollup('min', 5, time)` |

同じバケットに複数の部分集計が保存される場合があります。通常の ROLLUP では照会時に必要な統計が統合されます。Custom の格納先の TAG では利用者が最終的な再集計クエリを記述します。
元データの保存期間と ROLLUP の保存や再構築の方針は別々に決めてください。

<a id="choose-the-statistics-you-need-ref"></a>

## 必要な統計に合わせて選ぶ {#choose-the-statistics-you-need}

{{< dbms-cards >}}
tables/rollup/conditional-rollup|正常な信号だけを集計|低品質の標本を除いた平均と全体の平均を比較
tables/rollup/extension-rollup|最初と最後の値|区間の最初と最後の値、同時刻の観測の順序を指定
tables/rollup/json-summarized-rollup|JSON 内の数値|特定のパスと文書全体の有効件数を確認
tables/rollup/custom-rollup|別の TAG に集計結果を保存|合計と有効件数から加重平均を求め、OHLCV を再集計
{{< /dbms-cards >}}

| 操作 | 確認内容 |
|---|---|
| 秒、分、時間の階層を構成 | [対象の設計](/ja/dbms/tables/rollup/target-tag-table-design/)で元データ、下位集計、間隔、サイズを決定 |
| 既存テーブルに追加、または新しいテーブルと同時に作成 | [作成と削除](/ja/dbms/tables/rollup/create-delete-rollup/)で `ON`、`FROM`、`WITH ROLLUP` を比較 |
| 温度と圧力を同時に収集 | [センサー別の例](/ja/dbms/tables/rollup/patterns-scenarios/)で名前と単位ごとの集計を確認 |
| 届いたばかりの値がまだ見えない | [ジョブの状態](/ja/dbms/tables/rollup/ingestion-control-rollup/)で `V$ROLLUP`、`GAP`、`FORCE` を確認 |
| 過去の元データを補正したが平均は同じ | [ROLLUP_REBUILD](/ja/dbms/tables/rollup/rollup-rebuild/) で対応する対象と再計算する区間全体を確認 |

## 実習の準備 {#prepare-the-exercise}

各ページは独立した実習で、オブジェクト名を`ch6_`で区別します。既存の業務オブジェクトと名前が重複しないことを確認し、意図的なエラー例は成功するスクリプトと分離してください。
固定時刻のデータは、示した固定区間で検索します。実習用テーブル・ROLLUP だけを削除してください。

Custom と REBUILD は Standard Edition 専用です。ROLLUP の作成や取り込みに成功したことだけで、集計が完了したと判断しないでください。
実習では名前を指定した FORCE で処理範囲に追いつき、結果を確認します。

[サポート範囲](/ja/dbms/reference/support-scope-constraints/rollup/)と [トラブルシューティング](/ja/dbms/troubleshooting/rollup/)で、制約と診断を引き続き確認してください。
