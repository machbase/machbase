---
type: dbms
title: はじめに
weight: 10
toc: true
description: 環境と目的に合わせて実習を選びます。サーバーがすでに動いていれば、最初の SQL から始められます。
nextstep: getting-started/edge-platform
aliases:
  - /dbms-9.0/getting-started/
---

**Machbase DBMS** は、機器やアプリケーションから受け取った記録を保存し、複数の利用者が SQL で照会できるようにするサーバーです。温度計が毎秒送るセンサー名・測定時刻・温度を 1 行ずつ記録すると、時間による変化を追えます。

最初の実習はクライアントで接続し、テーブルに値を書き込んで読み戻します。件数と値が一致すれば書き込みと読み取りの両方を確認できます。

{{< dbms_since >}} まず接続と行の挿入を試し、各実習に記載されたバージョンとエディションを確認してください。

## 環境を確認する {#check-your-environment}

| 現在の状況 | 開始するページ | 確認すること |
|---|---|---|
| 導入を検討中 | [エッジから企業サーバーまでの配置設計](/ja/dbms/getting-started/edge-platform/) | 現場に残すデータと中央に送るデータを区別できます。 |
| Linux でこれから導入する | [Linux でのインストールと起動](/ja/dbms/operations/install/standard-edition/#linux) | `machadmin -e` でサーバーの状態を確認します。 |
| Windows を使用中 | [Windows へのインストール](/ja/dbms/operations/install/standard-edition/#windows) | サービスの状態と接続ポートを確認します。 |
| 起動済みのサーバーがある | [10 分で試す SQL](/ja/dbms/getting-started/quick-start/) | サービス開始イベントを記録し、発生時刻と到着時刻を比較します。 |
| Neo の Web 画面を使用中 | [SQL エディター](/ja/neo/getting-started/sql-editor/) | 実習用 DB に接続し、照会結果を表で確認します。 |

## 分野別サンプルで始める {#sectors}

単位と時刻を確認し、準備 SQL を一度実行します。導入前でも各演習の表やグラフを確認できます。

{{< sector-links "sample" >}}

## 最初の入力から分析まで {#from-first-insert-to-analysis}

センサーの実習は **モーター A の 3 件を入力 → モーター B の 2 件を追加 → Python で集計** の順に進めます。各手順で同じテーブルを使います。複数の現場データを組み合わせる実習には [PRESS-07 の停止調査](/ja/dbms/getting-started/press-incident/)を選んでください。

{{< dbms-cards >}}
getting-started/overview|テーブルと SQL の役割|モーターの例で行、列、主キー、測定時刻を理解します。
getting-started/first-sensor|初めてのセンサーデータ記録|タグ名と時刻を指定して温度を 3 件保存します。
getting-started/first-query|2 台のモーターの時系列分析|モーター B を追加し、各モーターの最新値と変化量を比較します。
getting-started/first-python|初めての Python プログラム|入力した 5 件をセンサー別に集計します。
getting-started/first-file|初めての CSV ファイル|別の入力ファイルを取り込む前に SQL で内容を確認します。
getting-started/command-cheatsheet|コマンド早見表|シェルコマンド、machsql コマンド、SQL を使い分けます。
{{< /dbms-cards >}}

## 自分のデータで試す {#apply-this-to-your-data}

1 行ずつ入力する実習でテーブルの構造を確認したら、実際のデータに合わせて[入力方法](/ja/dbms/ingestion/)と[スキーマ](/ja/dbms/schema-design/)を選びます。

{{< dbms_since "v9.0.0" >}} Standard Edition で照会結果を共有するには、[ファイル出力の基本](/ja/dbms/files/export/getting-started/)を参照してください。
`COPY` を使って 1 文の結果をローカルファイル、S3 オブジェクト、HTTPS のアップロード先のいずれかに保存できます。[出力先と SQL 構文](/ja/dbms/sql/syntax/copy-syntax/)を確認し、[結果をファイルに保存する](/ja/dbms/files/export/getting-started/)か[作業別のガイド](/ja/dbms/getting-started/choose-next-doc/)に進みます。

## 単体サーバーの学習経路 {#standalone}

[導入確認](/ja/dbms/operations/install/validation-checklist/) → [設計](/ja/dbms/schema-design/) → [SQL](/ja/dbms/sql/) → [入力検証](/ja/dbms/ingestion/validate-load/) → [運用](/ja/dbms/operations/admin/) → [復元確認](/ja/dbms/cookbook/check-restore/)

[ポンプ振動 8 件](/ja/dbms/getting-started/pump/)で設計と検索を試せます。
[Neo の最初のダッシュボード](/ja/neo/getting-started/first-dashboard/)で同じ標本を可視化できます。
