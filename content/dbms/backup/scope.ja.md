---
type: dbms
title: "インスタンス・DB・テーブルの選択"
weight: 20
toc: true
description: "名前の省略と対象テーブルの違い"
nextstep: backup/disk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "backup" "バックアップ SQL を作成" >}}

各文に新しい保存先を使います。既定 DB で名前を省略すると全稼働 DB、利用者、権限、カタログ、ポリシーとステージ定義を含みます。削除済み DB、一時オブジェクト、マウント、ステージのファイルは除外します。

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
BACKUP DATABASE SALES INTO DISK = '/backup/sales/another';
```

## テーブルを選ぶ {#table}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

手動 TABLE バックアップでは現在の DB を使い、所有者省略時は実行者です。先に USE で移動します。`DB.所有者.テーブル` はポリシーで指定します。

- LOG、TAG、KEYVALUE、LOOKUP、TRANSACTION に対応します。TAG はメタデータと静的 ROLLUP 結果を含みます。カスタム ROLLUP の別テーブルは別途保存します。
- 内部テーブル、ビュー、VOLATILE、マウント別名は単独で保存できません。DB イメージでは VOLATILE の定義のみ保持します。
