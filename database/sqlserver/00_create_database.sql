/* 00_create_database.sql — local / Docker only (Azure SQL: create the database in the portal instead). */
IF DB_ID('careerpath') IS NULL
    CREATE DATABASE careerpath;
GO
