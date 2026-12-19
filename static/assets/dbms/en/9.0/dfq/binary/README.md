# Machbase 9.0 Standard Edition · READ BINARY

## Extract and verify the images

1. Extract the ZIP to the empty directory `/srv/dfq/binary` on the DB server. If you use another
   directory, change the paths in each SQL file and pass the server path to Python with `--root`.
   The server process must be able to read the files and the DB user needs directory READ access.
2. Run `01-mcap-binary.sql` through `04-formats.sql` in machsql. The first message field in
   `frame.mcap` is a four-byte test value. In `robot.mcap`, look for the 320 × 240 JPEG attachment
   and camera messages with JPEG and PNG images. Large BINARY fields display in hex. The originals
   are `samples/front.jpg` and `samples/rear.png`.
3. Use Python 3.10 or later and the Machbase 9.0 Python SDK. If your client runs on a separate
   machine, extract the ZIP there too. Run the following in the extracted directory.

```bash
python3 -m pip install -r requirements.txt
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

The defaults are `--host 127.0.0.1 --port 5656 --user SYS`. Pass any overrides to each command.
Enter the password at the prompt. For another MCAP file, set `--file` to its absolute server path
and `--topic` to its CompressedImage topic. For duplicate attachment names, set `--log-time`
in nanoseconds. The default limit is one image. Use `--limit 0` for all. To protect existing files,
use a new directory with `--out` when repeating the exercise and pass the same directory to `--images`.

`images/attachment-0001.jpg` and `images/topic-0001.jpg` are 10,016 bytes each.
`images/topic-0002.png` is 2,672 bytes. The verifier compares files and DB results byte for byte.
Without `--images` it only compares the DB results with the samples. The LeRobot example includes only steps.

## Additional checks

4. Optional script `05-insert.sql` requires permission to create and drop practice tables.
   Check that `DOC_CAMERA` is absent and stop if creation fails. Expect two rows with minimum
   size 2,672 bytes and maximum size 10,016 bytes.
5. `06-errors.sql` checks errors for converting an entire Parquet LIST and exceeding a numeric
   array's limit. Run each statement separately from the successful examples.
