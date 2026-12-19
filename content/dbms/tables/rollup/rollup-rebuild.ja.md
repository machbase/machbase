---
type: dbms
title: ROLLUP_REBUILD で過去の集計を修正する
weight: 100
toc: true
description: 過去の測定値 2 件を修正し、再計算されるバケットの境界と通常の ROLLUP、Custom ROLLUP の結果を照合します。
nextstep: tables/rollup/performance-tuning-rollup
aliases:
  - /dbms/tag-rollup-usage/rollup-rebuild/
  - /dbms/tag-rollup-usage/delete-partial-rebuild-rollup/
  - /dbms-9.0/tag-rollup-usage/rollup-rebuild/
  - /dbms-9.0/tag-rollup-usage/delete-partial-rebuild-rollup/
---

{{< dbms_since "v8.5.0" >}}

00 時 00 分 30 秒の 200 を 20 に、01 分 00 秒の 300 を 30 に変更しました。`FORCE` で新規入力をすべて処理しても、計算済みの統計は変わらない場合があります。**Standard Edition** で対応する階層では、`ROLLUP_REBUILD` で影響を受けたバケットを削除し、元データから再計算します。

{{< callout type="warning" >}}
修正行のほかに、**同じバケット内のほかの元の値も**必要です。元データの保存期間を過ぎて一部が削除されていれば、元の統計を再現できません。上位集計の再計算範囲まで確認してから実行してください。
{{< /callout >}}

## サポート対象の事前確認 {#check-supported-targets-first}

| 対象 | 現在の対応 |
|---|---|
| WITH ROLLUP で作成した完全な SEC→MIN→HOUR 階層 | 通常の数値集計、拡張集計、JSON 文書全体の集計 |
| 元データに接続されたサポート対象の Custom ツリー | 1 SEC・1 MIN・1 HOUR の間隔と、再構築境界に合う SELECT を確認 |
| 任意の名前・間隔で手動作成した通常の ROLLUP | 自動階層と同じ対応を前提にしない |
| SEC がない MIN/HOUR だけの自動階層 | 完全な基本階層とは見なさない |
| 10 MIN など別の間隔の Custom | このプロシージャが対応しない間隔 |
| Cluster Edition | 非対応 |

Custom の SELECT が作るバケット、INTERVAL、基準タイムゾーンは、再構築境界と一致する必要があります。非対応のジョブがツリーに混在していないかを先に調べてください。
Custom で作成できる式・間隔を、この関数ですべて再構築できるとは考えないでください。

## 時間引数とバケット境界 {#time-arguments-and-bucket-boundaries}

時刻文字列または定数文字列を使った TO_DATE を指定します。一般の DATETIME 式を評価する引数ではないため、NOW の算術式やバインドパラメーターを使わないでください。

開始と終了の両時刻が属するバケットを含め、バケット全体に範囲を広げます。1 分の階層で 00:00:30～00:01:00 を指定すると、00:00 と 00:01 の 2 バケット、つまり [00:00:00, 00:02:00) が再計算されます。
開始と終了が同じならその時刻のバケットを再計算し、開始が終了より後ならエラーになります。上位の階層ではより広いバケットに拡張されます。

<figure class="dbms-figure">
<figcaption>終了時刻が次の 1 分区間の開始と一致する場合</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="変更対象は 00 分 30 秒の 200 と 01 分 00 秒の 300 です。2 つの 1 分区間全体を読み直すので 1 と 4 も必要です。" viewBox="0 0 760 249" xmlns="http://www.w3.org/2000/svg">
<title>終了時刻が次の 1 分区間の開始と一致する場合</title>
<rect x="193" y="27" width="371" height="34" rx="8" fill="var(--sand)"/>
<text x="379" y="50">指定範囲 · 00:00:30 から 00:01:00</text>
<rect x="25" y="85" width="348" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<rect x="383" y="85" width="351" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="192" y="109" class="flow-label">00 分の区間</text>
<text x="557" y="109" class="flow-label">01 分の区間</text>
<path d="M285 61 V129 M472 61 V129" fill="none" stroke="var(--c)" stroke-width="2" stroke-dasharray="4 4"/>
<rect x="40" y="130" width="145" height="56" rx="8" fill="var(--mist)"/>
<text x="112.5" y="156">1 を保持</text>
<text x="112.5" y="176" class="flow-detail">00:00:00</text>
<rect x="211" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="284.5" y="156">200 → 20</text>
<text x="284.5" y="176" class="flow-detail">00:00:30</text>
<rect x="398" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="471.5" y="156">300 → 30</text>
<text x="471.5" y="176" class="flow-detail">00:01:00</text>
<rect x="572" y="130" width="147" height="56" rx="8" fill="var(--mist)"/>
<text x="645.5" y="156">4 を保持</text>
<text x="645.5" y="176" class="flow-detail">00:01:30</text>
<text x="199" y="227">平均 10.5 = (1 + 20) ÷ 2</text>
<text x="559" y="227">平均 17 = (30 + 4) ÷ 2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>再構築の引数</strong><br>00:00:30 から 00:01:00 まで</div>
<div><strong>00 分の全データ</strong><br>1 はそのまま、200 を 20 に変更。平均 10.5</div>
<div><strong>01 分の全データ</strong><br>300 を 30 に変更、4 はそのまま。平均 17</div>
</div>
<p>開始と終了の各時刻を含む両方の 1 分バケットを再構築します。時間単位の集計がある場合は該当する 1 時間全体の元データが必要です。</p>
</figure>

## 既定の階層と Custom ROLLUP の補正実習 {#correct-a-default-hierarchy-and-a-custom-rollup}

### 1. 準備と初回集計 {#1-preparation-and-initial-aggregation}

```sql
CREATE TAG TABLE ch6_rebuild (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
) WITH ROLLUP (SEC);
CREATE TAG TABLE ch6_rebuild_dst (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, sum_value DOUBLE, cnt LONG
);
CREATE ROLLUP ch6_rebuild_custom INTO (ch6_rebuild_dst)
AS (
    SELECT name, DATE_TRUNC('minute', time) AS time, SUM(value), COUNT(value)
      FROM ch6_rebuild GROUP BY name, time
) INTERVAL 1 MIN;

INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:00'), 1);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), 200);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:00'), 300);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:30'), 4);
EXEC TABLE_FLUSH(ch6_rebuild);

SELECT DISTINCT ROLLUP_NAME, INTERVAL_TIME FROM V$ROLLUP
 WHERE ROOT_TABLE = 'CH6_REBUILD' ORDER BY INTERVAL_TIME, ROLLUP_NAME;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_SEC FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_MIN FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_HOUR FORCE;
ALTER ROLLUP ch6_rebuild_custom FORCE;
SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

制御コマンドの自動生成名が、上の V$ROLLUP の結果と一致することを確認してください。他のオブジェクト名を推測して実行しないでください。最初の分平均は 100.5 と 152 です。

### 2. 元データの補正と再構築 {#2-correct-source-data-and-rebuild}

```sql
UPDATE ch6_rebuild SET value = 20
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:00:30');
UPDATE ch6_rebuild SET value = 30
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:01:00');
EXEC ROLLUP_REBUILD(ch6_rebuild, 'S1',
    TO_DATE('2026-01-01 00:00:30'),
    TO_DATE('2026-01-01 00:01:00'));
```

<a id="3-compare-source-regular-and-custom-rollup-results-ref"></a>

### 3. 元データ、通常の ROLLUP、Custom ROLLUP の結果を比較 {#3-compare-source-regular-and-custom-rollup-results}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT rollup('min', 1, time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT time, SUM(sum_value), SUM(cnt), SUM(sum_value) / SUM(cnt)
  FROM ch6_rebuild_dst WHERE name = 'S1'
 GROUP BY time ORDER BY time;
```

machsql では以下のコマンドで集計が追いついていない範囲も確認できます。SDK ではこのコマンドを省略して [V$ROLLUP](/ja/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup) を照会してください。

```text
SHOW ROLLUPGAP;
```

元データ、通常の ROLLUP、カスタムの格納先の結果を次の値と照合してください。

| 1 分区間の開始 | 補正前の平均 | 再計算する値 | 合計 | 件数 | 補正後の平均 |
|---|---:|---|---:|---:|---:|
| 00:00 | 100.5 | 1 と 20 | 21 | 2 | 10.5 |
| 00:01 | 152 | 30 と 4 | 34 | 2 | 17 |

終了引数より後の 00 時 01 分 30 秒に測定した 4 も、同じバケットに属するので含まれます。

## 運用への影響と障害復旧 {#operational-impact-and-failure-recovery}

対象ジョブは未処理の入力を処理してから一時停止し、元データから再計算した後で再開します。再構築中は通常と同じ収集やクエリの応答時間を期待できない場合があります。
検証環境で遅延と停止時間を測定し、ユーザークエリと収集への影響が許容範囲内かを先に確認します。

複数の階層を 1 つの原子的なトランザクションとして取り消せるとは限りません。失敗時の状態復旧はベストエフォートなので、実データと V$ROLLUP を確認します。
元が停止状態でもその状態に戻る保証はありません。再実行前に対応対象、元データの残存状況、再集計範囲を確認してください。

有効な再構築対象があっても、存在しないタグを指定すると何も変えずに終了することがあります。成功応答だけで目的のタグが処理されたと判断せず、実際の結果を比較します。元データが削除されていれば元の統計は復元できません。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_rebuild_custom;
DROP TABLE ch6_rebuild_dst;
DROP TABLE ch6_rebuild CASCADE;
```

カスタムの格納先は別に削除します。通常の定義自体を変更する場合やこのプロシージャの対象外の場合は、対応する新しい定義とデータ移行手順を用意します。内部の保存テーブルを直接削除しないでください。
正確な引数は [REBUILD リファレンス](/ja/dbms/sql/syntax/rollup-rebuild-syntax/)を参照してください。
