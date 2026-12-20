---
type: dbms
title: "業務別の回答の組み立て方"
weight: 30
toc: true
description: "利用者が求める最終結果に合わせて、必要なテーブルと検索方法を選びます。"
nextstep: reference/ai-agent-reference/support-matrix
aliases:
  - /dbms-9.0/reference/ai-agent-reference/task-map/
---

{{< dbms_since >}}

「複数の設備のセンサー値を合計してください」と依頼されたとき、2 つの設備が同じ計器を共有している場合は、**建物全体の使用量** と **設備ごとの使用量レポート** を区別する必要があります。

[共有計器の例](/ja/dbms/cookbook/building/)では、設備 5 と 7 が計器 `M5` を共有しています。対象日にこの計器が送信した 2 つの値は 2 と 9 です。

| 知りたいこと | 集計単位と確認する結果 |
|---|---|
| 建物 4 の使用量はいくらですか。 | 計器は一度だけ集計します。`IN` で対象計器の集合に属する測定値を 2 件読み取ると、合計は 11 です。 |
| 設備別レポートにも値を含めますか。 | 設備ごとの関連を維持すれば、両方の設備にそれぞれ 11 と表示できます。その結果を足すと、同じ元データを 2 回数えて 22 になります。 |
| 測定値がない計器も表示しますか。 | 計器の一覧から始まる `LEFT JOIN` と、期間条件の位置を確認します。測定件数には実際の測定行の列を使います。 |

## 作業ごとの確認手順 {#checks-by-task}

表から目的の結果を選んでください。中央の列の最初のページで方法を調べてから、最後の列の質問に答えられるか確認します。

| 操作 | 確認する順序 | 完了を判断する質問 |
|---|---|---|
| 初回インストール | [インストール](/ja/dbms/operations/install/) → [はじめに](/ja/dbms/getting-started/) | 予定したアドレスとポートに接続して、エディションとサンプル 1 行を読み取れましたか。 |
| テーブルの選択 | [選択基準](/ja/dbms/schema-design/) → [テーブル別の動作](/ja/dbms/tables/) | 使用するエディションで測定時刻、修正する値、検索基準、保持条件の要件を満たしていますか。 |
| 大量データ入力 | [連携方法](/ja/dbms/connect/concepts-common/) → [入力とエクスポート](/ja/dbms/connect/data-input-load-export/) | バッチの終了応答と成功・失敗件数を、元データと実際に保存された行に照らして確認しましたか。 |
| SQL の作成 | [SQL 構文](/ja/dbms/sql/) → [対応範囲](/ja/dbms/reference/support-scope-constraints/) | 1 行が表す内容、サンプル結果、同順位と NULL の扱いは依頼と一致していますか。 |
| SDK の選択 | [連携方法の選択](/ja/dbms/connect/selection-integration-method/) → [SDK のサポート範囲](/ja/dbms/connect/sdk-support-scope/) | 実際に使うドライバーで必要なバインド、結果の取得、診断の機能を確認しましたか。 |
| 性能診断 | [基準値の測定](/ja/dbms/operations/tuning/performance-approach/) → [症状別のチューニング](/ja/dbms/operations/tuning/) | 入力、期間、結果の件数をそろえて変更前後を比較しましたか。 |
| 障害診断 | [トラブルシューティング](/ja/dbms/troubleshooting/) → [エラーコード](/ja/dbms/reference/error-codes/) | 原因、対処、正常化したかどうか、再発防止策を記録しましたか。 |
| バックアップと復旧 | [バックアップ範囲とマウント](/ja/dbms/operations/admin/backup-restore-mount/) → [復元の確認](/ja/dbms/cookbook/check-restore/) | バックアップイメージの照会と、別環境での復元の検証のどこまでが完了しましたか。 |
| 名前でファイルを共有 | [ステージ実習](/ja/dbms/files/stage/quick-start/) → [実効権限](/ja/dbms/reference/system-catalog/meta/#stages) | 所有者と現在の DB を確認し、実際の利用者で照会したか |
| COPY で結果をエクスポート | [ファイルへのエクスポート](/ja/dbms/files/export/) → [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/) | 新しいファイルを開き直し、保存した行数と代表値を元の検索結果と照合しましたか。 |

書き込み、削除、再起動が含まれる場合は、対象と影響範囲を決めてから[運用チェックリスト](/ja/dbms/reference/ai-agent-reference/operations-checklist/)を確認します。

## 9.0 の文と結果型の確認 {#9-0-statements-and-result-types}

{{< dbms_since "v9.0.0" >}}

- **同じプリペアドステートメントなのに結果の型が変わった。** [実行後の結果メタデータ](/ja/dbms/connect/concepts-common/#param90)を参照し、新しい型とバインドを照合します。
- **テーブル作成に失敗したのに先行する変更が残った。** [DDL の処理結果](/ja/dbms/tables/transaction/transaction/#ddl-outcome)と実際に保存された行を確認してから再試行します。
- **異なるエラーが同じ SQLSTATE で表示された。** [SQLSTATE](/ja/dbms/reference/sqlstate/) と製品のエラー番号を一緒に記録してください。
