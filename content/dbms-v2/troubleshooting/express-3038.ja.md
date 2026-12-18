---
type: dbms-v2
toc: true
title: "DBS 容量超過で検索が遮断される場合（エラー 3038）"
weight: 2
description: "まずエラーメッセージに「DBS storage」が含まれるかを確認します。ほかのライセンス違反でも 3038 が返ります。"
nextstep: operations/license
---

## 1. 照会できるか確認する {#1-check-whether-queries-work}

| 症状 | 次の対処 |
|---|---|
| SELECT が実行できる | [ライセンスと容量](/ja/dbms-v2/operations/license/)で最後に成功した点検の結果を確認します。 |
| SYS でも SELECT を実行できない | 以下のサーバーログで検索を許可するかどうかの判定を確認します。遮断中はライセンスビューも照会できません。 |
| サーバー自体に接続できない | [サーバーの起動と認証](/ja/dbms-v2/troubleshooting/server-connection/)から確認します。 |

## 2. 直近で成功した点検を探す {#2-find-the-last-successful-check}

9.0 Standard の Express が対象です。Linux の既定のトレースパスを使用している場合は、サーバーで次のコマンドを実行してください。

```bash
grep -E 'DBS storage|Failed to measure Express' "$MACHBASE_HOME/trc/machbase.trc" | tail -n 5
```

```text
[MM-WARN] EXPRESS DBS storage used>80.00 GiB, base=64.00 GiB, warning=48.00 GiB, limit=80.00 GiB, SELECT=blocked
```

- `used>80.00 GiB` は上限を超えたことを示します。超過を検出した時点で探索を停止するため、正確な総量はわかりません。
- `MM-WARN` は警告です。検索が制限されているかどうかは `SELECT` の後ろの値で判断してください。
- 末尾が `Failed to measure Express` なら、さらに前のログから直前に成功した点検を探してください。計測に失敗した場合は以前の判定が維持されます。

## 3. 使用量が少なく見える理由 {#3-why-reported-usage-can-look-low}

たとえば、テーブル、インデックス、DW、KV の 4 項目の合計が 59.63 GiB で、現場から報告された DBS 全体のサイズが 106 GB とします。既定の Express の制限は 80 GiB、約 85.9 GB です。4 項目の合計では上限未満でも、DBS 全体の論理サイズは上限を超える場合があります。`DBS_PATH` にある `transaction.store` など、合計に入っていないファイルを確認してください。測定時点と単位が異なる 2 つの数値の差が、特定ファイルのサイズとは断定できません。

## 4. 安全に空き容量を確保して検索を再開する {#4-free-space-safely-and-resume-queries}

{{< v2-path "復旧順序" "流入量を調整" "バックアップを確認" "DB から整理" "点検成功を確認" "再照会" >}}

1. 検索の遮断中も書き込みは可能です。必要に応じて収集量を調整してください。
2. 必要な保持期間とバックアップ状態を先に確認します。[保持ポリシー](/ja/dbms-v2/operations/admin/policy-data-retention/)とテーブルごとの削除手順を使います。
3. 次の点検で `SELECT=allowed` が記録されることを確認します。削除した行数だけでは実際のファイルサイズの減少量は予測できません。
4. 既存の接続で `V$LICENSE_INFO` を再照会します。使用量が上限以下なら、再起動や再接続は不要です。

> **OS から DBS 内のファイルを直接削除しないでください。** 別のパスだけを整理しても DBS の使用量は減りません。

## 5. 遮断が続く場合に技術サポートに伝える情報 {#5-what-to-send-support-if-queries-remain-blocked}

- サーバーのビルド、ライセンス種別、適用された基準容量、実際の DBS パス
- エラーの発生時刻、最後に成功した点検の時刻、`used`、`base`、`limit`、`SELECT` が見えるログ
- データを整理した時刻、その後の計測失敗メッセージ、再試行の時刻と結果

以前のビルドには点検間隔が約 1 時間のものがあります。そのビルドのログ形式と SYS にも制限が適用されるかを確認してください。元データをすべて残す必要がある場合は、管理担当者とライセンス容量の調整を検討します。診断記録にはパスワードやライセンスファイルの原文を含めないでください。
