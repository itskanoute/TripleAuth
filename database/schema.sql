-- TripleAuth — schéma MySQL
CREATE DATABASE IF NOT EXISTS smartauth_3fa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smartauth_3fa;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  otp_secret VARCHAR(255) NOT NULL,
  -- Stockage JSON : { "credentialID": "base64url", "credentialPublicKey": "base64", "counter": number }
  webauthn_public_key TEXT NULL,
  failed_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  -- Code à usage unique envoyé par e-mail (connexion étape 2), HMAC-SHA256 hex
  email_otp_hash CHAR(64) NULL,
  email_otp_expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS webauthn_challenges (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  challenge TEXT NOT NULL,
  challenge_type ENUM('registration', 'authentication') NOT NULL,
  expires_at DATETIME NOT NULL,
  CONSTRAINT fk_wa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_type (user_id, challenge_type)
) ENGINE=InnoDB;
