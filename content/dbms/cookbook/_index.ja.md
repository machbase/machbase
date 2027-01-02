---
type: dbms
title: "分野別 SQL Cookbook"
weight: 130
toc: true
description: "分足と気配値、障害直前の負荷、電力量、走行距離、関節角、設備履歴を SQL で分析します。"
---

**SQL Cookbook** は、現場でよく出る疑問を小さなデータと実行可能な SQL で解く例題集です。先に結果を予想し、照会を実行してその結果になった理由を確かめます。

機器が何分停止したかを求めるには、停止と再起動を組にして時間を合計します。停止回数だけでは長さは分かりません。自分のデータに合わせるときは、機器のキー、時刻の単位、終了記録がない場合の扱いを確認します。

{{< dbms_since "v9.0.0" >}} 実習は Standard Edition を前提としています。各ページから準備用の資料と実行用 SQL をダウンロードできます。
同名のテーブルがない実習用 DB を使い、共通の準備 SQL は一度だけ実行します。

## 同じデータを SQL で分析する {#sectors}

ブラウザーでサンプルを確認し、準備 SQL で単体 DBMS に投入します。
Neo で同じ表に投入済みの場合は分析から始めます。6 つの分野別演習のあとに個別の SQL を学ぶ 26 の例があります。

[演習ファイル一式 ZIP](/assets/examples/all.zip) · [同じデータで Neo のダッシュボードを作成](/ja/neo/cookbook/)

{{< sector-cards >}}

## 生産ラインの設備診断 {#diagnose-equipment-on-a-production-line}

{{< dbms-cards >}}
cookbook/stage-transfer|PC の CSV を Parquet に変換|PUT で送り、変換後に GET で取得
cookbook/latest|各モーターの現在の温度は？|測定時刻の異なる 2 台について、それぞれの最新値を取得します。
cookbook/temperature-delta|直前の温度からの変化量は？|モーターごとに LAG が参照する直前の行を確認します。
cookbook/spike|点検が必要な機器は？|上昇幅または低下幅が設定値以上の測定だけを抽出します。
cookbook/averages|瞬間的な変動を抑えて表示するには？|実測値と 2 点移動平均を比較します。
{{< /dbms-cards >}}

## 同じイベントを複数の方法で見る {#several-ways-to-interpret-the-same-event}

基準時刻から 21 秒後にアラームが鳴りました。モーターの測定値は 18 秒で 324、22 秒で 484 です。アラーム時点の値として何を示すべきでしょうか。表の最初の 3 行は 1 つの値を選ぶか推定する方法、後半の 3 行はアラーム前後の変化や統計を示します。

| 目的 | 結果 | 実習 |
|---|---|---|
| アラーム後の情報を除外 | 324 | [停止直前の状態](/ja/dbms/cookbook/before-stop/) |
| 時間差が最も小さい実測値を選ぶ | 484 | [最も近い観測](/ja/dbms/cookbook/nearest/) |
| 2 点間を直線で補間 | 444 | [欠測値の補間](/ja/dbms/cookbook/interpolation/) |
| アラーム後の状態変化を追跡 | イベント 2 に対応する 4 行 | [2 つの信号の変化時点](/ja/dbms/cookbook/splice/) |
| 直前の区間を集計 | 7 件、平均約 129.143 | [アラーム直前 1 分の統計](/ja/dbms/cookbook/window/) |
| アラームの前・発生時・後を比較 | 指定した 3 時点 | [複数のオフセットを照会](/ja/dbms/cookbook/horizon/) |

グラフに表示する点を絞る場合は、別の信号 `TS13_SUB` を使って [8 点から 4 点を選ぶアルゴリズム](/ja/dbms/cookbook/downsample/)を比較できます。

## エネルギーと建物の管理 {#energy-and-buildings}

{{< dbms-cards >}}
cookbook/power-peak|最大電力の発生時刻|最大値とその行の測定時刻を取得します。
cookbook/energy-total|電力を電力量に換算|1 分間の平均電力を kWh に換算して累積します。
cookbook/energy-rollup|繰り返し照会する区間統計|1 分周期の ROLLUP から 2 分単位の統計を求めます。
cookbook/building|建物全体の電力量|再帰 SQL で共有メーターの二重計上を防ぎます。
{{< /dbms-cards >}}

## ファイル処理とロボットデータ {#files-and-robotics-data}

| 状況 | 実習 |
|---|---|
| エラーのある行を特定して修正 | [CSV 5 件から不正な行を選別](/ja/dbms/cookbook/validate-csv/) |
| 空の値と欠損値の件数を比較 | [COUNT と NULL](/ja/dbms/cookbook/null-count/) |
| 複数のサーバーファイルを合計 | [リモートの Parquet 2 ファイルを結合](/ja/dbms/cookbook/remote-files/) |
| ロボットカメラの元のバイト列を確認 | [MCAP の先頭フレーム](/ja/dbms/cookbook/mcap-image/) |
| 振動波形の長さと NULL を保持 | [HDF5 配列の保存と復元](/ja/dbms/cookbook/array-export/) |

## 保守文書の検索と運用 {#maintenance-search-and-operations}

- [保守文書の段落間でベクトル距離を比較](/ja/dbms/cookbook/manual-search/)
- [「ポンプ」という語と症状を合わせて検索](/ja/dbms/cookbook/hybrid-search/)
- [ベアリングから関連設備と文書をたどる](/ja/dbms/cookbook/graph/)
- [Express の容量警告と照会制限を区別](/ja/dbms/cookbook/storage-limit/)
- [増分バックアップ復元後のデータ検証](/ja/dbms/cookbook/check-restore/)
