USE MACHBASEDB;
BACKUP DATABASE SALES INTO S3 = 's3://my-bucket/production/sales/full';
SHOW BACKUP 's3://my-bucket/production/sales';
VERIFY BACKUP 's3://my-bucket/production/sales/full';
