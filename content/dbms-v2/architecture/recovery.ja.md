---
type: dbms-v2
toc: true
title: バックアップ、復元、マウントの使い分け
weight: 60
description: 過去の履歴を参照するときと、サービス全体を以前の状態に戻すときでは手順が異なります。
---

{{< v2-figure "backup" >}}

| 目的 | 選ぶ方法 | 確認事項 |
|---|---|---|
| 過去の測定期間を照会 | 対応するバックアップを読み取り専用で MOUNT | 別名と照会期間 |
| サービス全体を復旧 | 別の環境にフルバックアップまたは正しい増分チェーンを復元 | バージョン、親バックアップ、スキーマ、行数、合計 |
| 外部の分析チームに提供 | [COPY TO FILE](/ja/dbms-v2/files/export/) | 選択した列、データ型、出力ファイル |
| 元データを減らして統計を保持 | [ROLLUP](/ja/dbms-v2/tables/rollup/) と[保存ポリシー](/ja/dbms-v2/operations/admin/policy-data-retention/) | 集計の欠落と元データを再作成できるか |

## 障害時にどの時点まで戻せるか {#how-far-back-can-you-recover}

まず許容できるデータ損失の期間を決め、それより短い間隔でバックアップできるか確認します。サービスの再開に必要な時間には、イメージの復元に加え、インスタンスの起動、照会結果の照合、アプリの切替も含みます。最新のバックアップファイル名だけで成功を判断せず、[復元確認の実習](/ja/dbms-v2/cookbook/check-restore/)で元の値と一致することを確かめてください。

[バックアップ構文](/ja/dbms-v2/sql/syntax/backup-restore-mount-syntax/) · [対応する組み合わせ](/ja/dbms-v2/reference/support-scope-constraints/backup-mount/) · [復元失敗時の対処](/ja/dbms-v2/troubleshooting/recovery-backup/)
