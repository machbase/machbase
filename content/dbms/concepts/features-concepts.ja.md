---
type: dbms
title: 元データ、集計、標本の違い
weight: 20
toc: true
description: 報告書の平均値、元の波形の形状、長期保存のコストにはそれぞれ異なる方法を使います。
aliases:
  - /dbms/core-concepts/features-concepts/
  - /dbms/core-concepts/terminology-distinction/
  - /dbms-9.0/core-concepts/features-concepts/
  - /dbms-9.0/core-concepts/terminology-distinction/
---

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)

{{< dbms_since >}}

## 結果の 1 行が表すもの {#what-does-a-result-row-represent}

| 知りたいこと | 方法 | 結果に残る情報 |
|---|---|---|
| 毎分の平均温度はどうか | [SAMPLE BY](/ja/dbms/query/sample/) · 9.0 Standard | 区間ごとに計算した新しい値 |
| 同じ報告書を繰り返し照会するには | [ROLLUP](/ja/dbms/tables/rollup/) | 保存済みの区間統計 |
| 一部の観測だけをグラフに出すには | [SUBSAMPLE](/ja/dbms/query/subsample/) · 9.0 Standard | 入力行から選択した時刻と値 |
| データを別のシステムへ渡すには | [COPY TO FILE](/ja/dbms/files/export/) · 9.0 Standard | SELECT で選択した行と列 |
| 障害前の状態に戻すには | [BACKUP と RESTORE](/ja/dbms/operations/admin/backup-restore-mount/) | 復旧用のバックアップイメージ |

{{< dbms-figure "rollup" >}}

## ROLLUP 統計の役割 {#the-role-of-rollup-statistics}

TAG の長期間のデータを毎回元の行から集計すると、クエリ範囲が広がるほど処理コストも増えます。ROLLUP は、時間軸 TAG の指定した数値列などを区間ごとに集計し、繰り返しクエリに使う機能です。集計対象の列と集計方式は ROLLUP の定義で決まります。

基本 ROLLUP は秒（SEC）、分（MIN）、時間（HOUR）の階層を構成します。テーブル作成時に `WITH ROLLUP` を指定するか、通常の `CREATE ROLLUP` で必要な周期と条件を指定できます。生成されるオブジェクト名や内部保存構造に依存せず、公開された ROLLUP SQL で管理してください。

### 選択基準 {#selection-criteria}

| クエリパターン | 選択 |
| --- | --- |
| 長期間の分・時間単位の統計を繰り返し取得 | 基本 ROLLUP を検討 |
| 集計周期やフィルター条件を指定 | 周期・条件を指定する通常の ROLLUP を検討 |
| 独自の集計 SELECT の結果を別の TAG に保存 | Standard Edition の Custom ROLLUP を検討 |
| 最初・最後の値が必要 | 拡張 ROLLUP を検討 |
| 元の値のクエリが中心、または集計頻度が低い | ROLLUP なしで開始して実行時間を測定 |

ROLLUP は元データの代わりとなる保持ポリシーではありません。元データの保持期間は Retention Policy で別途設計し、TAG データを変更した場合は、その範囲の ROLLUP 再構築が必要かも確認します。

### 集計結果の解釈 {#interpreting-aggregates}

集計すると情報の解像度が下がります。1 分平均だけでは、その 1 分間の瞬間的な異常値や個々の計測順序を復元できません。最大・最小値を併せて保持すれば範囲は分かりますが、元の情報がすべて残るわけではありません。

区間平均をさらに平均すると、全体平均と異なることがあります。2 件の平均が 10、8 件の平均が 20 なら、全体平均は `(2 × 10 + 8 × 20) / 10 = 18` です。2 つの平均を単純に平均すると 15 になります。再集計には合計と有効件数などを組み合わせ、ROLLUP がサポートする関数を使います。

ROLLUP 処理は元データの入力と別に進むため、最新の元データと集計が反映される時点は異なることがあります。遅延到着や値の補正がある場合は、元データの範囲、集計の進行状態、再構築の必要性を併せて確認します。

作成構文、クエリ関数、再構築手順は [TAG ・ ROLLUP の利用](/ja/dbms/tables/rollup/)を参照してください。

<a id="reduce-rollup-sample-subsample"></a>

## データを減らす三つの方法 {#three-ways-to-reduce-data}

照会する行が多すぎるときに減らす方法が三つあります。名前は似ていますが、**いつ計算するか**と **元の値を残すか**が異なります。

| 方法 | 計算の時点 | 結果の値 | 主な用途 |
|---|---|---|---|
| ROLLUP | 入力とは別に**あらかじめ**計算して保存 | 区間の集計で作った新しい値 | 長期間の分・時間の統計を繰り返し照会する |
| SAMPLE BY | **照会するとき**に計算 | 区間の集計で作った新しい値 | 一定の時間格子の統計が必要なとき |
| SUBSAMPLE | **照会するとき**に計算 | 入力から選択した行 | チャートに送る行数を減らすとき |

TAG の ROLLUP は区間統計を事前に保存し、照会のたびに原本全体を集計する処理を減らせます。入力と集計は別々に進むため、直近の測定値が統計に含まれるか確認します。[電力の実習](/ja/dbms/cookbook/energy-rollup/)で `rollup()` を指定したクエリを確認してください。

[SAMPLE BY](/ja/dbms/query/sample/) は区間内の平均など新しい値を計算します。[SUBSAMPLE](/ja/dbms/query/subsample/) は入力された行からグラフに残す行を選びます。元の測定テーブルから選べば実測値が残り、1 分平均から選べば選択された点も 1 分平均です。ピークの実測時刻と測定値が必要なときは集計前のデータを使い、[最大値を含む行](/ja/dbms/sql/functions/arg-max/)も確認します。

区間が空のときの挙動も異なります。SAMPLE BY は計測が途切れた区間が結果から行ごと抜けるため、欠測を明らかにするには `FILL` を指定します。SUBSAMPLE は存在する観測から選ぶため、ない区間を作り出すことはありません。

SAMPLE BY と SUBSAMPLE は Standard Edition の機能です。構文とアルゴリズムごとの選択基準は [時系列分析 SQL](/ja/dbms/query/)を参照してください。

<a id="role-retention-policy"></a>
<a id="retention-vs-delete-truncate"></a>

## Retention Policy の役割 {#the-role-of-retention-policy}

Retention Policy は、LOG または TAG で保持期間を過ぎたデータを所定の周期で削除します。データが流入し続けるテーブルの保存領域を、管理者が手動削除を繰り返さずに管理するために使います。

| 要件 | 選択 |
| --- | --- |
| 一定期間を過ぎたデータを継続的に自動削除 | Retention Policy |
| 誤入力した範囲を直ちに削除 | テーブルタイプが対応する `DELETE` |
| 対応テーブルの全データを削除 | `TRUNCATE TABLE` |

Retention を適用しても、すべての古いデータが直ちに消えるわけではありません。実行周期、対象テーブルのサポート範囲、実際の削除状態を確認します。LOOKUP、VOLATILE、TRANSACTION のデータライフサイクルは、各テーブルが対応する明示的な DML で管理します。

保持期間は入力量とともに必要な保存容量を決めます。毎秒の入力件数に保持秒数を掛けると元の行数を概算できますが、実際のディスク容量は型、圧縮、インデックス、複製、バックアップにも左右されます。元データを削除する前に、集計の範囲・保持期間と、監査・再分析に必要な解像度を確認します。ROLLUP を作成しても、元データの保持期間は自動的には変わりません。

ポリシーの作成・適用・解除構文と運用点検は、 [データ保持ポリシー](/ja/dbms/operations/admin/policy-data-retention/)を参照してください。

<a id="concepts-backup-restore-mount"></a>
<a id="backup-vs-restore-mount"></a>

<a id="backup-restore-and-mount-ref"></a>

## Backup ・ Restore ・ Mount の関係 {#backup-restore-and-mount}

3 つの機能はどれもバックアップデータを扱いますが、得られる結果は異なります。

| 機能 | 目的 | 運用サーバー | 結果 |
| --- | --- | --- | --- |
| Backup | 復旧用コピーの作成 | 稼働中に実行可能 | 別のパスにバックアップを作成 |
| インスタンス Restore | バックアップからインスタンスを復旧 | オフライン手順が必要 | 運用データベースを復旧 |
| Mount | バックアップ内容を読み取り専用で確認 | 稼働中に実行可能 | 別名でバックアップを検索 |

インスタンスの復旧とは別に、論理データベースを復旧する `RESTORE DATABASE` SQL もあります。稼働中のサーバーで実行するため、オフラインのインスタンス復旧とは対象と手順を区別します。

Backup の成功だけでは復旧手順を検証したことになりません。対応 Edition で Mount による内容確認、または隔離環境での Restore を実施します。バックアップパスの権限と保持周期も管理してください。Mount はバックアップを運用データへ戻す処理ではなく、マウントしたデータには書き込めません。Restore と Mount は Standard Edition の機能なので、Cluster ではその Edition のバックアップ・障害復旧手順を確認します。

運用計画では、許容するデータ損失期間（RPO）とサービス復旧までの許容時間（RTO）を決めます。前者はバックアップ・複製間隔、後者は復旧するデータ量と実際のリストア時間を検討する基準です。特定の Edition やバックアップ周期だけで両方の目標が保証されるわけではありません。誤った削除も複製先に反映されることがあるため、複製とバックアップの目的を区別します。

コマンド、権限、Edition 別サポート、復旧順序は [バックアップ・リストア・マウント](/ja/dbms/operations/admin/backup-restore-mount/)を参照してください。複数の論理データベースを運用する場合は、 [複数データベースの運用](/ja/dbms/operations/admin/multi-database/)も確認します。

<a id="machloader-vs-csvimport-csvexport-tagmetaimport"></a>
<a id="load-data-infile-vs-machloader"></a>

## 入力経路の比較 {#comparing-input-paths}

小さな SQL 実習には `INSERT`、アプリケーションの継続収集には対応 SDK の Append、ファイルの読み込みには `machloader` などを検討します。対応テーブル、入力形式、失敗の確認方法が異なるため、名前が似ているだけでツールを置き換えることはできません。

{{< dbms_since "v9.0.0" >}} ファイルを取り込む必要があるかを先に検討します。サーバー上の CSV、JSON、Parquet、HDF5 などを一度確認したい場合や、
時々分析する程度なら、取り込まずに `READ()` で直接照会できます。何度も照会する場合やインデックスが必要な場合に取り込みます。直接照会は Standard Edition の機能です。詳しくは [DFQ（Direct File Query）](/ja/dbms/files/read/)を参照してください。

SQL、SDK、ファイル入力ツールの選択基準は、 [データの入力とエクスポート](/ja/dbms/connect/data-input-load-export/#machloader-vs-csvimport-csvexport-tagmetaimport) を参照してください。
