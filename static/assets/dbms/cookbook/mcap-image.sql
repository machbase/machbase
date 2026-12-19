SELECT LENGTH(d) AS bytes, TO_HEX(d) AS first_frame
FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
          'project.d=data', 'type.d=VARBINARY')
LIMIT 1;
