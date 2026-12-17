# Machbase 9.0 Standard Edition · INTERPOLATE JOIN

## 한국어

14.1.4의 기존 실습과 별개입니다. 전용 실습 DB에서 REQUESTS4720, OBSERVATIONS4720,
KEYS4720이 미사용 상태인지 확인하세요. CREATE 오류가 발생하면 즉시 중단하고 기존 테이블을
삭제하지 마세요.

- 공장별 장비 보간은 01 → 02 → 04 순서로 실행합니다. 01은 입력 테이블 두 개를 만들고
  02는 공장 번호와 장비 번호를 함께 비교합니다. 결과는 ID 순서로 20, 30, NULL입니다.
  04는 01에서 만든 테이블 두 개만 삭제합니다.
- 03은 독립 실습입니다. ZIP을 DB 서버의 빈 `/srv/dfq/interpolate-key`에 풉니다.
  다른 위치에 풀었다면 03의 CSV 경로도 변경합니다. 서버의 파일 접근 권한과 사용자의
  디렉터리 READ 권한을 확인하세요. 03은 KEYS4720을 만들고 CSV를 읽은 뒤 조회하고 삭제합니다.
  1초마다 SEQ가 1씩 증가하는 데이터입니다. 양쪽 시각이 정확히 일치하므로 3,601행 모두
  V가 SEQ와 같습니다. 기대 결과는 expected.json에 있습니다.

## English

These examples are independent of the other labs in 14.1.4. Use a lab database where REQUESTS4720,
OBSERVATIONS4720 and KEYS4720 are unused. Stop on any CREATE error and never drop an existing table.
Run 01 → 02 → 04 for the factory and device example. Expect 20, 30 and NULL in ID order.
Script 04 drops the two tables created by 01.

Run 03 independently. Extract the archive to an empty `/srv/dfq/interpolate-key` on the DB server
or adjust the CSV path in 03. Check server file access and directory READ privileges. Script 03 creates,
loads and drops KEYS4720. Each second advances SEQ by one. All 3,601 timestamps match exactly and V
equals SEQ in every row. See expected.json.

## 日本語

14.1.4 の他の例とは独立した実習です。実習 DB で REQUESTS4720、OBSERVATIONS4720、
KEYS4720 が未使用か確認します。CREATE に失敗したら中断し、既存テーブルを削除しないでください。
工場と装置の例は 01 → 02 → 04 の順です。ID 順に 20、30、NULL を確認します。
04 は 01 で作成した2テーブルを削除します。

03 は単独で実行します。DB サーバーの空の `/srv/dfq/interpolate-key` に展開するか、03 の
CSV パスを変更します。ファイルへのアクセス権とディレクトリの READ 権限が必要です。
03 は KEYS4720 を作成し、入力と照会の後に削除します。1秒ごとに SEQ が 1 増えます。
全 3,601 行で時刻が完全一致し、V は SEQ と同じです。期待結果は expected.json にあります。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-mixed-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-cleanup.sql
```
