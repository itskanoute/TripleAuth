# TripleAuth — Authentification multi-facteurs & observabilité

Projet de **sécurité applicative** : module d’authentification combinant **trois facteurs** (OWASP ASVS, catégories *connaissance*, *possession*, *inhérence*), **journalisation JSON** structurée et **métriques Prometheus** pour tableaux de bord (Grafana) et intégration **SOC / SIEM**.

| Facteur | Catégorie | Implémentation |
|--------|-----------|----------------|
| Mot de passe | Connaissance | bcrypt (cost 12) |
| OTP (TOTP RFC 6238 + code e-mail) | Possession | speakeasy, e-mail (Nodemailer) |
| WebAuthn / FIDO2 | Inhérence | `@simplewebauthn/server` |

## Démarrage rapide (développement local)

### Prérequis

- Node.js 20+  
- MySQL 8  
- (Optionnel) navigateur Chromium / Edge pour WebAuthn sur `http://localhost:5173`

### Base de données

```bash
mysql -u root -p < database/schema.sql
# Si la base existait déjà avant les colonnes e-mail OTP :
# mysql -u root -p < database/migration_email_otp.sql
```

### Backend

```bash
cd backend
cp .env.example .env   # puis éditer JWT_SECRET, DB_*, SMTP_*
npm install
npm run dev
```

API : `http://localhost:3001` — santé : `GET /health` — métriques : `GET /metrics`.

### Frontend

```bash
cd frontend
cp .env.example .env   # VITE_API_URL=http://localhost:3001
npm install
npm run dev
```

## Stack Docker (une commande)

À la racine du dépôt :

```bash
docker compose up --build
```

| Service | URL | Rôle |
|--------|-----|------|
| Frontend (nginx) | http://localhost:8080 | UI |
| API | http://localhost:3001 | REST + `/metrics` |
| MySQL | localhost:3306 | Données |
| Prometheus | http://localhost:9090 | Collecte métriques |
| Grafana | http://localhost:3000 | Dashboards (`admin` / mot de passe cf. `GRAFANA_ADMIN_PASSWORD`) |

Variables : voir `.env.docker.example`.

### WebAuthn en Docker

`WEBAUTHN_RP_ID` reste `localhost` : ouvrir l’UI via **`http://localhost:8080`** (pas `127.0.0.1` si vous testez des subtilités de RP).

## Monitoring & SIEM

### Métriques (exigence projet)

Compteurs Prometheus (préfixe `tripleauth_`) :

- `tripleauth_factor_password_total` — étape mot de passe (`result`, `detail`)
- `tripleauth_factor_otp_total` — OTP / e-mail (`result`, `channel` : `totp`, `email`, …)
- `tripleauth_factor_webauthn_total` — WebAuthn (`phase`, `result`)
- `tripleauth_register_total`, `tripleauth_security_lockout_total`, `tripleauth_otp_email_resend_total`
- `tripleauth_http_request_duration_seconds` — latence par méthode / groupe de route / statut
- `tripleauth_http_server_errors_total` — erreurs 5xx côté handler
- Métriques processus Node (`tripleauth_node_*`)

**Brute force / lock** : seuil configurable dans le code (`MAX_PASSWORD_FAILURES`, `LOCK_MINUTES`) + métrique `tripleauth_security_lockout_total`.

### Logs structurés

- Fichier : `backend/logs/app.log` (une ligne JSON par événement : `level`, `message`, `timestamp`, `ip`, `route`, `userAgent`, `meta`).
- Compatible ingestion **Elastic / OpenSearch / Wazuh** (Filebeat, Logstash) ou **Splunk** (HEC sur JSON).

**CEF** : non émis en natif ; le format requis par l’énoncé est couvert par le **JSON normalisé** ; un transcodeur CEF peut être branché côté SIEM si besoin.

### Intégration SIEM (guide court)

1. Monter le volume `backend/logs` vers l’agent (Filebeat `paths: [app.log]`).
2. Parser JSON (`json.keys` sous Logstash / ingest pipeline Elastic).
3. Corréler avec les **même fenêtres temporelles** que Prometheus pour les incidents.

## Tests & couverture

```bash
cd backend
npm test
npm run test:coverage
```

Couverture actuelle : **partielle** (tests unitaires + HTTP sans MySQL). L’énoncé demande **≥ 70 %** : à compléter avec **tests d’intégration** (MySQL de test, Testcontainers, ou mocks `mysql2`) sur les contrôleurs et services.

## Cartographie livrables énoncé

| Livrable | Statut |
|----------|--------|
| Code Git | À pousser sur GitHub/GitLab |
| README | Ce fichier |
| Docker Compose | `docker-compose.yml` |
| Tests + couverture | Vitest + Supertest — **renforcer pour 70 %** |
| Dashboard temps réel | Grafana + requêtes PromQL sur `tripleauth_*` |
| Doc architecture / STRIDE / rapport | Hors dépôt (rapport Bachelor) |
| Présentation soutenance | Hors dépôt |

## Sécurité — rappels

- Ne jamais committer `.env`.
- `JWT_SECRET` fort en production.
- SMTP : mot de passe d’application (ex. Gmail), pas le mot de passe principal.

## Licence / contexte pédagogique

Projet Bachelor 3 — module MFA & SOC. TripleAuth est un exemple **pédagogique** ; un durcissement production passerait par TLS partout, secrets manager, politique CSP, revue OWASP ASVS complète, etc.
