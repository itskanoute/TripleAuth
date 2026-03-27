-- À exécuter si la base existait avant l’ajout du code par e-mail
USE smartauth_3fa;

ALTER TABLE users
  ADD COLUMN email_otp_hash CHAR(64) NULL AFTER locked_until,
  ADD COLUMN email_otp_expires_at DATETIME NULL AFTER email_otp_hash;
