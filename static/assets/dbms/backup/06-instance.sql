USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE AFTER '/backup/server/full' INTO DISK = '/backup/server/inc1';
VERIFY BACKUP '/backup/server/inc1';
