# Machbase 9.0 Standard Edition · MCAP COUNT(*)

## 한국어

DB 서버의 비어 있는 `/srv/dfq/mcap-count`에 압축을 풉니다. 다른 경로를 사용하면 SQL의 절대 경로도
바꾸세요. DB 서버 프로세스에 파일 읽기 권한, DB 사용자에 디렉터리 READ 권한이 필요합니다.
모든 SQL은 파일 조회만 수행합니다.

- `frame.mcap`은 기존 frame.zip과 같은 811,715바이트 원본입니다.
- `nullable.mcap`에는 reading 값이 10, NULL, 30인 JSON 메시지가 있습니다.
- `topics.mcap`에는 왼쪽과 오른쪽 모터의 메시지가 각각 두 개 있습니다.
- `invalid-length.mcap`은 CDR 배열의 선언 길이와 본문 길이가 다른 오류 실습 전용 파일입니다.
  컨테이너와 CRC는 유효합니다. 정상 데이터로 사용하지 마세요.

01~05는 아래 순서대로 실행합니다. 06은 각 문장을 따로 실행하세요. 첫 문장의 오류는 예상된 결과입니다.
마지막 문장으로 정상 파일을 다시 읽습니다.

## English

Extract into an empty `/srv/dfq/mcap-count` on the DB server. Adjust SQL paths if needed.
The server process needs file access and the DB user needs directory READ privileges.
Run 01–05 normally. Run 06 one statement at a time. The first statement intentionally reads
a malformed CDR array in `invalid-length.mcap` and should fail. The final query reads the valid file again.

## 日本語

DB サーバーの空の `/srv/dfq/mcap-count` に展開し、必要に応じて SQL の絶対パスを変更します。
サーバープロセスのファイル読み取り権限と DB ユーザーのディレクトリ READ 権限を確認します。
01〜05 は通常どおり、06 は1文ずつ実行します。最初の文は異常な CDR 配列を含むテスト専用の
`invalid-length.mcap` を読み、エラーになります。最後の文で正常ファイルを再照会します。

## SQL

| Script | Expected results in statement order |
|---|---|
| 01-count.sql | 201, 201, (3, 2) |
| 02-decode.sql | 201, 201, 201 |
| 03-filter.sql | 0, 200, 200, 201 |
| 04-explain.sql | Inspect READ_INPUT.source_bytes and decoded_bytes for each query |
| 05-topic.sql | /motor/left = 2, /motor/right = 2 |
| 06-errors.sql | CORRUPT_DATA, 1, 1, 201 |

```bash
cd /srv/dfq/mcap-count
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-count.sql
```

SHA-256 (`frame.mcap`) `33185303cf80587836b003ac993d7ceecdacfc84e794f45a96fe9b62e1ad3eb7`
