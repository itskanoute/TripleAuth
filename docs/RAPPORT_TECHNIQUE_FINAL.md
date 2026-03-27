# Rapport technique final - TripleAuth

**Module d'authentification multi-facteurs avec observabilite locale (sans SIEM integre)**  
Projet Bachelor 3 - Developpeur d'application - Cybersécurité applicative

---

**Equipe :** [Noms, prenoms]  
**Encadrant :** [Nom]  
**Periode :** 2024-2025  
**Depot :** [URL GitHub / GitLab]

---

## Resume

Ce rapport presente **TripleAuth**, une application web de securite applicative qui implemente une authentification **multi-facteurs (MFA)** composee d'au moins trois facteurs issus de categories distinctes : connaissance, possession et inherence. Le projet a pour objectif de renforcer la robustesse de l'acces utilisateur face aux attaques courantes (brute force, credential stuffing, phishing), tout en assurant une visibilite technique suffisante pour l'exploitation.

La solution repose sur une architecture full-stack : **frontend React/Vite**, **backend Node.js/Express**, **base MySQL**, mecanismes **JWT + bcrypt + TOTP + OTP e-mail + WebAuthn**, et une couche d'observabilite locale avec **Prometheus** et **Grafana**. Les evenements applicatifs sont traces dans des **logs JSON**.

Point important : le projet est volontairement livre **sans integration SIEM operationnelle**. Les donnees (metrics + logs) sont structurees pour permettre un branchement ulterieur, mais aucune pile Elastic/Splunk/Wazuh n'est deployee dans le perimetre courant.

---

## Table des matieres

1. Introduction  
2. Description du projet  
3. Architecture et choix techniques  
4. Implementation MFA et mecanismes de securite  
5. Monitoring et journalisation (sans SIEM)  
6. Infrastructure Docker et deploiement local  
7. Strategie de tests et resultats  
8. Difficultes rencontrees  
9. Analyse de risques et limites  
10. Conclusion et perspectives  
11. References  
12. Annexes

---

## 1. Introduction

### 1.1 Contexte

Les systemes d'authentification classiques basés uniquement sur identifiant/mot de passe ne suffisent plus face aux menaces modernes. Dans un contexte de securite applicative, il devient necessaire de combiner plusieurs preuves d'identite et d'augmenter la capacite d'observation technique des flux d'authentification.

### 1.2 Problematique

Comment concevoir un module MFA qui soit :

- suffisamment robuste face aux attaques les plus frequentes ;
- observable en temps reel pour l'equipe projet ;
- deployable facilement dans un environnement pedagogique ;
- acceptable en termes d'experience utilisateur.

### 1.3 Objectifs du rapport

Ce document decrit le projet realise, justifie les choix techniques, presente les difficultes, expose les tests de securite effectues et conclut sur les limites et evolutions possibles.

---

## 2. Description du projet

### 2.1 Fonctionnalites principales

L'application permet :

1. l'inscription utilisateur (e-mail + mot de passe) ;
2. la connexion avec parcours MFA en plusieurs etapes ;
3. la verification OTP (TOTP ou code e-mail) ;
4. l'authentification WebAuthn (passkey / authentificateur materiel) ;
5. la consultation des journaux applicatifs ;
6. l'exposition des metriques Prometheus via `/metrics`.

### 2.2 Perimetre technique

- **Frontend** : React + Vite  
- **Backend** : Express, JWT, bcrypt, speakeasy, Nodemailer, @simplewebauthn/server, prom-client, winston  
- **Base de donnees** : MySQL 8  
- **Observabilite locale** : Prometheus + Grafana  
- **Orchestration** : Docker Compose

### 2.3 Positionnement vis-a-vis de l'enonce

- MFA a 3 facteurs : **oui**  
- Monitoring en temps reel : **oui**  
- Logs structures JSON : **oui**  
- Stack Docker composee : **oui**  
- SIEM integre : **non (hors perimetre livre)**  
- Tests automatises : **oui (partiels, couverture a renforcer)**

---

## 3. Architecture et choix techniques

### 3.1 Vue generale

Le frontend dialogue avec une API REST Express qui gere l'ensemble de la logique d'authentification et de securite. MySQL stocke les comptes, les donnees de verrouillage, les informations OTP e-mail et les challenges WebAuthn.

### 3.2 Stack backend

Le backend repose sur :

- **bcrypt** pour le hashage des mots de passe ;
- **jsonwebtoken** pour les jetons d'etapes de connexion ;
- **speakeasy** pour TOTP (RFC 6238) ;
- **Nodemailer** pour OTP e-mail ;
- **@simplewebauthn/server** pour WebAuthn/FIDO2 ;
- **prom-client** pour les metriques ;
- **winston** pour les logs JSON.

Ces composants sont standards, bien documentes et adaptes a un contexte pedagogique.

### 3.3 Base de donnees

Le schema SQL inclut notamment :

- table `users` (email unique, `password_hash`, secret OTP, etat de lockout, hash OTP e-mail) ;
- table `webauthn_challenges` pour les defis d'inscription/authentification.

Ce modele permet de separer clairement etat utilisateur et etat temporaire de preuve cryptographique.

---

## 4. Implementation MFA et mecanismes de securite

### 4.1 Facteur connaissance : mot de passe

- stockage uniquement hashé (`bcrypt`) ;
- validation des entrees cote API ;
- protection brute force via limitation de debit + verrouillage temporaire apres echecs successifs.

### 4.2 Facteur possession : OTP

- **TOTP** via application d'authentification ;
- **OTP e-mail** a duree de vie courte ;
- stockage du code e-mail sous forme hashée (pas de code en clair en base).

### 4.3 Facteur inherence : WebAuthn

Le projet integre WebAuthn cote navigateur/serveur pour demontrer un facteur fort base sur la cryptographie asymetrique. Le couplage `origin` / `rpId` est strict et doit correspondre a l'URL de test.

### 4.4 Flux d'authentification

Le processus suit une logique d'etapes : mot de passe -> OTP -> WebAuthn -> session valide. Cette sequence reduit les risques de compromission en imposant plusieurs preuves.

---

## 5. Monitoring et journalisation (sans SIEM)

### 5.1 Metriques Prometheus

L'endpoint `/metrics` expose des compteurs et histogrammes préfixes `tripleauth_`, incluant :

- tentatives de connexion par facteur ;
- succes/echecs OTP ;
- phases WebAuthn ;
- lockouts et erreurs serveur ;
- latence HTTP.

Ces metriques sont exploitees dans Grafana pour suivre la sante du service et les anomalies d'authentification.

### 5.2 Logs structures JSON

Les evenements applicatifs sont enregistres dans `backend/logs/app.log` au format JSON.  
Le format est homogene et facilement exploitable pour audit local.

### 5.3 Clarification SIEM

Le projet **n'integre pas** de SIEM (ni Elastic, ni Splunk, ni Wazuh).  
La demarche retenue est : produire des donnees propres (logs + metriques) qui pourront etre raccordees ulterieurement a une plateforme SOC.

---

## 6. Infrastructure Docker et deploiement local

Le fichier `docker-compose.yml` orchestre :

- `mysql` (avec initialisation schema) ;
- `api` (Express) ;
- `web` (frontend build via nginx) ;
- `prometheus` ;
- `grafana`.

### 6.1 URLs de verification

- Frontend : `http://localhost:8080`  
- API sante : `http://localhost:3001/health`  
- Metriques : `http://localhost:3001/metrics`  
- Prometheus : `http://localhost:9090`  
- Grafana : `http://localhost:3000`

### 6.2 Variables d'environnement

Les secrets et variables de runtime sont externalises (`.env`, `.env.docker.example`).  
A minima, `JWT_SECRET` et mots de passe doivent etre personnalises pour toute demo.

---

## 7. Strategie de tests et resultats

### 7.1 Outils

- **Vitest** (tests unitaires + integration legere)
- **Supertest** (tests HTTP sans serveur externe)

### 7.2 Scenarios verifies

- utilitaires JWT ;
- generation/hash/verification OTP e-mail ;
- regroupement de routes pour metriques ;
- endpoints `/health` et `/metrics` ;
- validations basiques sur `/register` et `/login` ;
- comportement 404.

### 7.3 Resultats observes

Les tests definis dans le projet passent, ce qui valide le socle fonctionnel de securite.  
La couverture globale reste toutefois **inferieure au seuil pedagogique de 70 %** : il faut ajouter des tests d'integration plus profonds avec MySQL (ou mocks de services) pour atteindre l'objectif.

---

## 8. Difficultes rencontrees

### 8.1 WebAuthn en environnement local

La coherence `origin`/`rpId`, les differences entre `localhost` et `127.0.0.1`, et la dependance navigateur ont demande des ajustements pour stabiliser les demos.

### 8.2 OTP e-mail et SMTP

La fiabilite SMTP varie selon l'environnement (retards, filtrage anti-spam).  
Le canal TOTP a ete conserve comme voie de secours pour les tests.

### 8.3 Observabilite et cardinalite

La conception des labels Prometheus a du etre maitrisee pour eviter une cardinalite excessive (normalisation des paths).

### 8.4 Couverture de tests

Le principal ecart avec l'objectif de l'enonce reste la couverture >= 70 %, qui necessite un investissement supplementaire en tests d'integration.

---

## 9. Analyse de risques et limites

### 9.1 Points forts du prototype

- MFA robuste par combinaison de facteurs complementaires ;
- traces techniques exploitables (logs JSON + metriques) ;
- deployment reproductible via Docker Compose ;
- separation claire des couches frontend/backend/data.

### 9.2 Limites assumees

- pas de SIEM integre ;
- couverture de tests incomplète au regard de la cible 70 % ;
- durcissements production non inclus (TLS de bout en bout, WAF, rotation automatisee des secrets, CI security scans complets).

---

## 10. Conclusion et perspectives

TripleAuth repond au besoin central du projet : fournir un module d'authentification multi-facteurs, observable et presentable en contexte pedagogique. La solution est coherente techniquement, demonstrable, et suffisamment structuree pour evoluer vers un niveau plus industriel.

Les evolutions prioritaires recommandees sont :

1. augmenter la couverture de tests et industrialiser la CI ;
2. renforcer la securite de production (TLS, en-tetes, gestion de secrets) ;
3. ajouter eventuellement un connecteur SIEM si le perimetre futur l'exige.

---

## 11. References

1. OWASP ASVS - https://owasp.org/www-project-application-security-verification-standard/  
2. OWASP Top 10 - https://owasp.org/www-project-top-ten/  
3. RFC 6238 (TOTP) - https://www.rfc-editor.org/rfc/rfc6238  
4. W3C WebAuthn - https://www.w3.org/TR/webauthn-2/  
5. FIDO2 - https://fidoalliance.org/fido2/  
6. Prometheus docs - https://prometheus.io/docs/introduction/overview/

---

## 12. Annexes

### Annexe A - Checklist demo soutenance (5 min)

1. `docker compose up --build`  
2. montrer `/health` puis `/metrics`  
3. effectuer un login MFA complet  
4. ouvrir Grafana et afficher les metriques `tripleauth_*`  
5. montrer un extrait de `app.log` JSON

### Annexe B - Elements a personnaliser avant diffusion

- Noms de l'equipe  
- Nom de l'encadrant  
- URL du depot  
- Captures d'ecran (dashboard, logs, parcours MFA)

---

*Document pret a diffuser - version sans SIEM integre.*
# Rapport technique final — TripleAuth

**Module d’authentification multi-facteurs avec observabilité locale (sans plateforme SIEM)**

*Projet Bachelor 3 — Développeur d’application — Cybersécurité applicative*

---

**Équipe :** [Noms, prénoms]  
**Encadrant :** [Nom]  
**Période :** 2024–2025  
**Dépôt :** [URL GitHub / GitLab]

---

## Résumé

Ce rapport présente **TripleAuth**, une application full-stack conçue pour répondre à une problématique de **sécurité des accès** : proposer un module d’authentification combinant **au moins trois facteurs** issus d’**au moins deux catégories** (connaissance, possession, inhérence), tout en restant **observable en local** via des **métriques** (Prometheus) et des **journaux structurés** (JSON). **Aucune plateforme SIEM** (Elastic Security, Splunk, Wazuh, etc.) **n’est déployée ni connectée** dans ce périmètre : la stack s’arrête à **Prometheus** et **Grafana**, plus la consultation du fichier de log côté application. L’architecture repose sur une API **Node.js / Express**, une base **MySQL 8**, un frontend **React (Vite)**, déployable via **Docker Compose**.

Les résultats présentés couvrent la **description fonctionnelle et technique** du projet, les **difficultés rencontrées** durant la conception et l’implémentation, une synthèse des **tests de sécurité et de qualité** réalisés (automatiques et manuels), ainsi qu’une **conclusion** sur les apports pédagogiques et les limites du prototype.

**Mots-clés :** authentification multi-facteurs (MFA), WebAuthn / FIDO2, TOTP, JWT, OWASP ASVS, observabilité, Prometheus, Grafana, journalisation JSON.

---

## Table des matières

1. [Introduction](#1-introduction)  
2. [Description du projet](#2-description-du-projet)  
3. [Architecture et choix techniques](#3-architecture-et-choix-techniques)  
4. [Module MFA et politique de sécurité](#4-module-mfa-et-politique-de-sécurité)  
5. [Monitoring et journaux (sans SIEM)](#5-monitoring-et-journaux-sans-siem)  
6. [Infrastructure, tests et livrables](#6-infrastructure-tests-et-livrables)  
7. [Difficultés rencontrées](#7-difficultés-rencontrées)  
8. [Résultats des tests de sécurité](#8-résultats-des-tests-de-sécurité)  
9. [Conclusion et perspectives](#9-conclusion-et-perspectives)  
10. [Bibliographie et références](#10-bibliographie-et-références)  
11. [Annexes](#11-annexes)

---

## 1. Introduction

### 1.1 Contexte

Les mécanismes d’authentification fondés uniquement sur un **identifiant et un mot de passe** ne suffisent plus face aux menaces courantes : **hameçonnage**, **credential stuffing**, **brute force**, ou vol de sessions. Les organismes et cadres de bonne pratique incitent à généraliser l’**authentification forte** et l’**observabilité** des flux d’accès, afin de détecter et d’investiger les incidents.

Le présent projet se place dans ce contexte : il simule une mission d’**équipe de sécurité applicative** chargée de livrer un module MFA **sécurisé** et **traçable** (logs et métriques), **sans** mise en œuvre d’une **plateforme SIEM** centralisée, tout en gardant une **expérience utilisateur** acceptable sur un périmètre web classique.

### 1.2 Problématique

La question centrale peut être formulée ainsi : **comment concevoir un module d’authentification multi-facteurs à la fois résistant aux attaques courantes, traçable pour les équipes de sécurité, et acceptable pour l’utilisateur final ?**

### 1.3 Objectifs du livrable rapport

Ce document vise à :

- décrire **l’ensemble du projet** (vision, périmètre, architecture) ;
- expliciter les **choix techniques** et leur lien avec les exigences pédagogiques ;
- rendre compte des **obstacles** rencontrés et des solutions retenues ;
- présenter de manière structurée les **résultats des tests de sécurité** (objectifs, méthode, constats, limites) ;
- conclure sur la **valeur** du travail réalisé et sur les **pistes d’évolution** vers un environnement de production.

---

## 2. Description du projet

### 2.1 Vision fonctionnelle

**TripleAuth** est une application de démonstration permettant à un utilisateur de :

1. **S’inscrire** avec une adresse e-mail et un mot de passe.
2. **Configurer** un second facteur de type **TOTP** (application d’authentification type Google Authenticator, compatible RFC 6238).
3. **Enrôler** un **passkey** ou une **clé de sécurité** via **WebAuthn** (FIDO2 / niveau navigateur).
4. **Se connecter** selon un flux en plusieurs étapes : vérification du mot de passe, puis **OTP** (TOTP ou **code à usage unique envoyé par e-mail**), puis **WebAuthn** pour finaliser la session.

Le produit inclut en outre une **interface de consultation de journal** (événements applicatifs) côté opérateur, et expose des **métriques** au format Prometheus pour alimenter des tableaux de bord Grafana.

### 2.2 Périmètre technique

| Couche | Technologies principales |
|--------|---------------------------|
| Frontend | React, Vite, build servi en production via nginx (Docker) |
| Backend | Node.js, Express, JWT, bcrypt, speakeasy (TOTP), Nodemailer, `@simplewebauthn/server`, `prom-client`, Winston (logs JSON) |
| Données | MySQL 8 — schéma utilisateurs, défis WebAuthn, gestion des verrouillages et OTP e-mail |
| Observabilité | Prometheus (scrape `/metrics`), Grafana (provisionnement datasource) |
| Orchestration locale | Docker Compose (MySQL, API, frontend, Prometheus, Grafana) |

### 2.3 Public cible et hypothèses

Le public visé est **pédagogique** : encadrants, jury de soutenance, pairs techniques. Les hypothèses suivantes ont été posées :

- déploiement en **HTTP local** pour les démonstrations (TLS non obligatoire sur le prototype, mais **recommandé en production**) ;
- les utilisateurs disposent d’un navigateur **compatible WebAuthn** pour les démonstrations du facteur biométrique / possession matérielle ;
- un service **SMTP** peut être configuré pour le facteur « possession » par e-mail (optionnel en développement).

### 2.4 Alignement avec l’énoncé académique

| Exigence énoncé | Réponse dans TripleAuth |
|-----------------|---------------------------|
| ≥ 3 facteurs, ≥ 2 catégories | Mot de passe (connaissance), TOTP + OTP e-mail (possession), WebAuthn (inhérence / possession selon lecteur — positionnement **inhérence** au sens projet : facteur « ce que vous êtes » côté terminal) |
| Monitoring temps réel | Compteurs et histogrammes Prometheus ; visualisation Grafana |
| Logs structurés CEF ou JSON | **JSON** ligne par ligne (`app.log`) |
| Intégration SIEM (énoncé type connecteur) | **Hors périmètre livré** : pas de conteneur ni de connecteur SIEM ; les **logs JSON** et **métriques** pourraient être **branchés ultérieurement** sur un SIEM (section 5) |
| Docker Compose | Fichier `docker-compose.yml` à la racine |
| Tests automatisés | Vitest, Supertest ; couverture à renforcer vers l’objectif ≥ 70 % |

---

## 3. Architecture et choix techniques

### 3.1 Vue d’ensemble

L’architecture suit un modèle **client–serveur** classique :

- le **navigateur** exécute le frontend et gère les API Web du **WebAuthn** ;
- l’**API REST** centralise la logique métier, l’émission de **JWT** d’étape de connexion, le **hashage** des mots de passe, la **vérification TOTP**, l’**envoi d’e-mails** et la **validation des assertions** WebAuthn ;
- **MySQL** assure la persistance des secrets TOTP (chiffrés côté applicatif selon conception), des états de verrouillage, des hashes d’OTP e-mail et des données d’inscription des credentials WebAuthn.

Un fichier **`createApp`** (factorisation Express) facilite les **tests d’intégration HTTP** sans lancer un serveur réseau complet dans chaque scénario.

### 3.2 Sécurisation des communications applicatives

En développement, **CORS** est paramétré pour autoriser l’origine du frontend. En production réelle, il conviendrait de :

- terminer le TLS au niveau d’un **reverse proxy** ou d’un **API Gateway** ;
- restreindre les origines CORS ;
- appliquer des en-têtes de sécurité (CSP, HSTS, etc.).

Ces points sont **partiellement hors périmètre** du prototype mais rappelés dans la analyse de risques du document d’architecture complémentaire.

### 3.3 Gestion des sessions et jetons

Le flux multi-étapes s’appuie sur des **JWT** à durée de vie contrôlée, distincts du jeton de **session finale** (si applicable selon implémentation). Cette approche permet de **ne pas révéler** l’état d’avancement à un attaquant sans possession du jeton issu de l’étape précédente, tout en gardant une implémentation **stateless** côté API entre les étapes.

### 3.4 Stockage et modèle de données

Le schéma relationnel inclut notamment :

- des compteurs de **tentatives échouées** et une date de **fin de verrouillage** ;
- des **défis WebAuthn** horodatés et typés (enregistrement / authentification) ;
- des champs pour le **hash** et l’**expiration** du code e-mail OTP.

Ce modèle limite la **surface d’attaque** sur les secrets : le mot de passe n’est jamais stocké en clair ; les codes OTP e-mail sont stockés sous forme **dérivée** (hash) plutôt qu’en clair.

---

## 4. Module MFA et politique de sécurité

### 4.1 Facteur « connaissance » — mot de passe

- **Algorithme :** bcrypt avec facteur de coût **12** (compromis sécurité / performance acceptable pour un backend Node.js de démonstration).
- **Politique :** résistance au **brute force** via limitation du débit (**express-rate-limit**) et **verrouillage temporisé** après un seuil configurable de **mots de passe incorrects** (ex. cinq échecs).
- **Métriques :** incrémentation de compteurs PromQL sur succès / échec et motifs de détail pour l’analyse dans **Grafana** / Prometheus.

### 4.2 Facteur « possession » — TOTP et OTP e-mail

- **TOTP :** implémenté via **speakeasy**, compatible **RFC 6238** ; QR code ou secret saisi par l’utilisateur selon parcours UI.
- **OTP e-mail :** code à courte durée de vie, hashé en base ; envoi via **Nodemailer** lorsque la configuration SMTP est présente.
- **Observabilité :** libellés de canal (`totp`, `email`, etc.) pour distinguer les séries temporelles dans Prometheus.

### 4.3 Facteur « inhérence / WebAuthn »

- **Bibliothèque serveur :** `@simplewebauthn/server` pour la validation des attestation et des assertions.
- **Paramètres RP :** identifiant de partie de confiance (`rpId`) et **origine** (`WEBAUTHN_ORIGIN`) doivent être **cohérents** avec l’URL réellement utilisée par le navigateur (notamment `localhost` vs `127.0.0.1`).

### 4.4 Cartographie indicative OWASP ASVS

Le projet ne constitue pas une certification ASVS ; il peut toutefois être **rapproché** des contrôles suivants (formulation indicative) :

| Zone ASVS (V2/V3/V4…) | Réalisation dans le prototype |
|----------------------|------------------------------|
| Exigences sur mots de passe / stockage | Hash bcrypt, pas de stockage clair |
| MFA | Trois mécanismes complémentaires en chaîne |
| Journalisation et échecs d’auth | Logs JSON + métriques Prometheus |
| Protection brute force | Rate limit + lockout + métriques dédiées |

Une analyse **STRIDE** plus détaillée doit figurer dans le **document d’architecture** (10–15 pages) prévu par l’énoncé et n’est pas redéveloppée exhaustivement ici.

---

## 5. Monitoring et journaux (sans SIEM)

### 5.1 Périmètre volontairement limité

Le livrable **ne comprend pas** de déploiement **SIEM** : pas d’**Elastic / Kibana**, **Splunk**, **Wazuh** ni autre moteur de corrélation dans le `docker-compose`. L’observabilité s’appuie uniquement sur :

- **Prometheus** (scrape de l’endpoint **`GET /metrics`** de l’API) ;
- **Grafana** (visualisation, datasource Prometheus provisionnée) ;
- **fichier de log JSON** (`app.log`) et **page « Journal »** dans l’application pour consultation **locale** ou équipe projet.

Cette limite est **assumée** dans le rapport : le projet illustre la **collecte** et la **visualisation** des signaux de sécurité applicatifs, pas l’industrialisation SOC.

### 5.2 Métriques applicatives

L’endpoint **`GET /metrics`** expose des métriques préfixées **`tripleauth_`**, incluant notamment :

- tentatives par **facteur** (mot de passe, OTP avec `channel`, WebAuthn avec `phase` / `result`) ;
- **inscriptions**, **lockouts**, **renvois** d’OTP mail ;
- **latence HTTP** par groupe de chemins pour limiter la **cardinalité** des labels ;
- erreurs **5xx** et métriques **processus** Node (`tripleauth_node_*`).

Ces métriques permettent de construire dans **Grafana** des graphiques de **taux de succès**, d’**échecs** et d’**anomalies** (pics d’échecs, latence), **sans** passer par un SIEM.

### 5.3 Journaux structurés

Les événements sont écrits en **JSON** (une ligne par entrée), avec horodatage, niveau, route, adresse IP, user-agent et métadonnées contextuelles. Ce format est **adapté** à une **future** ingestion par un SIEM ou une stack logs, mais **aucun agent** de collecte ni **pipeline** distant n’est configuré dans ce projet.

Le format **CEF** n’est **pas** émis nativement par l’application ; seul le **JSON** est produit. Si l’énoncé ou un cahier des charges exige du CEF, une **conversion** aurait lieu **en aval**, hors code applicatif livré ici.

### 5.4 Justification auprès du jury (énoncé vs réalisation)

Si l’énoncé mentionne explicitement des **connecteurs SIEM**, ce rapport présente un **échelon intermédiaire** : **métriques normalisées** et **logs structurés**, préparés pour un branchement ultérieur. Les travaux futurs (hors périmètre actuel) pourraient ajouter par exemple un conteneur **OpenSearch + Dashboards** ou un **Filebeat** pointant vers `app.log`, puis des règles de corrélation — ce qui correspondrait alors à une véritable **intégration SIEM**.

---

## 6. Infrastructure, tests et livrables

### 6.1 Docker Compose

Le fichier **`docker-compose.yml`** orchestre :

- **MySQL** avec script d’initialisation de schéma ;
- **API** Node.js ;
- **Frontend** nginx ;
- **Prometheus** et **Grafana** avec provisioning de datasource.

Variables sensibles (secrets JWT, mots de passe base, Grafana) sont externalisées via **fichiers d’environnement** et documentées dans **`.env.docker.example`**.

### 6.2 Qualité et tests automatisés

La suite **Vitest** couvre notamment :

- utilitaires (JWT, génération / validation OTP e-mail) ;
- regroupement de chemins pour les métriques (`pathGroup`) ;
- endpoints **santé**, **métriques**, et validations sur des routes d’**inscription** / **connexion** via **Supertest** sans base réelle dans les scénarios légers.

**Constat :** la **couverture de code** globale reste **inférieure à l’objectif de 70 %** fixé par l’énoncé tant que des tests d’intégration avec **MySQL** (ou **mocks** poussés sur `mysql2` et services métier) ne sont pas ajoutés. Ce point est une **dette technique explicite** et figure dans le README du dépôt.

### 6.3 Autres livrables attendrus par le cursus

Outre le code et ce rapport, l’énoncé prévoit un **document d’architecture** (UML, flux, STRIDE), une **présentation de soutenance**, et un dépôt **Git** accessible à l’encadrant. Ces éléments complètent le présent rapport sans le dupliquer.

---

## 7. Difficultés rencontrées

### 7.1 WebAuthn et environnements hétérogènes

**Problème :** WebAuthn est sensible au **contexte de sécurité** du navigateur (HTTPS en production, alignement **rpId** / **origin**). En local, l’usage de **`localhost`** vs **`127.0.0.1`** ou de ports différents a provoqué des **échecs d’assertion** difficiles à diagnostiquer pour des profils non familiers avec FIDO2.

**Réponse :** documentation dans le README ; paramètres **`WEBAUTHN_ORIGIN`** et **`WEBAUTHN_RP_ID`** explicités ; consigne de démo sur **`http://localhost:8080`** en Docker.

### 7.2 OTP e-mail et configuration SMTP

**Problème :** les environnements étudiants n’ont pas toujours un relais SMTP fiable ; les codes e-mail peuvent être **retardés** ou **filtrés**, donnant l’impression d’un bug applicatif.

**Réponse :** OTP e-mail optionnel côté configuration ; possibilité de s’appuyer sur **TOTP** pour les démonstrations ; journalisation des **renvois** et erreurs SMTP dans les logs.

### 7.3 Observabilité sans explosion de cardinalité

**Problème :** étiqueter les métriques Prometheus avec des **chemins bruts** (`/api/user/123`) ferait exploser la **cardinalité** et dégrader Prometheus.

**Réponse :** fonction **`pathGroup`** (ou équivalent) pour **agréger** les routes dynamiques en **groupes stables** (ex. `/api/users/:id`).

### 7.4 Cohérence Docker — santé MySQL et secrets

**Problème :** un *healthcheck* MySQL utilisant un mot de passe **figé** diverge d’un **`MYSQL_ROOT_PASSWORD`** personnalisé par l’utilisateur, bloquant le démarrage de l’API en `depends_on: service_healthy`.

**Réponse :** healthcheck en **`CMD-SHELL`** avec interpolation contrôlée de la variable d’environnement du conteneur.

### 7.5 Couverture de tests et temps disponible

**Problème :** les tests **bout en bout** avec base réelle nécessitent une **couche d’infrastructure de test** (conteneur MySQL éphémère, resets de schéma, parallélisation Vitest).

**Réponse :** priorisation des tests **à fort rapport risque / effort** (JWT, OTP, HTTP, métriques) ; report documenté des tests d’intégration complets.

---

## 8. Résultats des tests de sécurité

Cette section synthétise les **campagnes** et **contrôles** réalisés dans le cadre du projet. Il s’agit d’une **évaluation de prototype pédagogique**, non d’un **audit de sécurité** certifié ou d’un **pentest** externe complet.

### 8.1 Méthodologie

Les contrôles ont combiné :

1. **Tests automatisés** (régression fonctionnelle et sécurité minimale) ;
2. **Revue de code** ciblée sur les flux d’auth, stockage des secrets, et gestion d’erreurs ;
3. **Tests manuels exploratoires** sur le flux MFA et la résistance sommaire au brute force **sur le périmètre local** ;
4. **Vérification de configuration** Docker / variables d’environnement (absence de secrets dans les dépôts publics, exemples en placeholders).

### 8.2 Tests automatisés (backend)

| Domaine | Outil | Résultat principal |
|---------|-------|-------------------|
| Unité / intégration légère | Vitest + Supertest | Les scénarios exécutés **passent** (santé, métriques, validations sur routes clés, utilitaires crypto / OTP) |
| Couverture | `@vitest/coverage-v8` | **Inférieure au seuil 70 %** au moment de la rédaction ; voir section 6.2 |

**Interprétation :** les tests protègent contre les **régressions évidentes** mais ne garantissent pas l’absence de vulnérabilités logiques complexes (race conditions, bypass d’étapes JWT, etc.).

### 8.3 Tests manuels et scénarios de menace

| Scénario | Objectif | Observation |
|----------|----------|-------------|
| Multiples échecs de mot de passe | Vérifier **lockout** / **rate limit** | Comportement cohérent avec la politique implémentée ; événements **traçables** dans logs / métriques |
| OTP invalide répété | Stresser la voie TOTP / e-mail | Échecs attendus ; pas de contournement identifié sur le prototype |
| Rejeu de JWT (modification payload) | Vérifier **intégrité** JWT | Rejet côté serveur si signature invalide |
| WebAuthn avec mauvaise origine | Valider la **solidité** du contexte RP | Échecs si origine / rpId incohérents — comportement conforme aux attentes FIDO2 |

### 8.4 Revue statique (OWASP Top 10 — lecture indicative)

| Risque OWASP | Commentaire sur le prototype |
|--------------|------------------------------|
| A07 — Identification / auth failures | MFA multi-étapes, lockout, rate limit — **réduction du risque** ; renforcements production : MFA partout, gestion session stricte |
| A02 — Crypto failures | bcrypt pour mots de passe ; secrets TOTP stockés côté base — **recommandation** : chiffrement applicatif ou KMS en production |
| A09 — Logging / monitoring failures | **Logs JSON + Prometheus** — bonne base ; à compléter par **rétention** et **PII minimisées** |
| A05 — Misconfiguration | Risque si **JWT_SECRET** faible ou logs trop verbeux — mitigé par documentation README |

### 8.5 Limites des résultats

- Absence de **pentest** tiers, de **fuzzing** HTTP systématique, de tests de **charge** sur la base.
- Pas d’analyse **SAST/DAST** industrielle intégrée en CI dans le périmètre décrit.
- Le frontend n’a pas fait l’objet ici d’une **liste de tests de sécurité** détaillée (XSS, CSRF selon architecture cookie).

Ces limites sont **acceptables** pour un **projet académique** mais seraient **insuffisantes** pour une mise en production sans phase d’**hardening** supplémentaire.

---

## 9. Conclusion et perspectives

### 9.1 Bilan

Le projet **TripleAuth** répond à la problématique posée en proposant une **chaîne MFA** à trois facteurs couvrant **connaissance**, **possession** et **inhérence** (via WebAuthn), avec une **observabilité locale** : **Prometheus**, **Grafana** et **journaux JSON**. **Aucun SIEM** n’a été intégré ; les artefacts produits (métriques, logs) constituent toutefois une **base technique** réutilisable si une équipe infrastructure devait ensuite brancher une plateforme de type Elastic, Splunk ou Wazuh.

### 9.2 Apports pédagogiques

Les membres de l’équipe ont renforcé leurs compétences sur :

- les **standards** d’authentification modernes (**TOTP**, **WebAuthn**) ;
- la **modélisation des risques** liés aux flux d’auth (document d’architecture complémentaire) ;
- la **mise en œuvre** d’une stack **observable** et **containerisée**.

### 9.3 Travaux futurs

- Atteindre et **maintenir** une **couverture de tests ≥ 70 %** avec intégration MySQL de test.  
- Ajouter **TLS** partout, **CSP**, **rotation des secrets**, et **gestion des sessions** plus fine (révocation, détection de session hijacking).  
- **Dashboards Grafana** versionnés et **alertes** Prometheus (seuils d’échecs, disponibilité).  
- **Pipeline CI** avec scans de dépendances (`npm audit`), éventuellement SAST.  
- **Éventuelle intégration SIEM** : collecte centralisée des logs JSON, normalisation, règles de corrélation (hors périmètre actuel).

### 9.4 Mot de la fin

TripleAuth reste un **prototype pédagogique** : il illustre comment relier **exigence métier** (MFA), **exigence sécurité** (résistance, traçabilité) et **exigence opérationnelle** (monitoring applicatif **sans** SIEM central). Le **passage à l’échelle** et la **conformité** à un référentiel complet (ASVS niveau visé, ISO 27001, etc.) dépassent le cadre d’un semestre mais constituent une **feuille de route** crédible pour la suite.

---

## 10. Bibliographie et références

1. OWASP Foundation, *Application Security Verification Standard (ASVS)* — https://owasp.org/www-project-application-security-verification-standard/  
2. OWASP Foundation, *OWASP Top 10* (2021) — https://owasp.org/www-project-top-ten/  
3. IETF / RFC 6238, *TOTP: Time-Based One-Time Password Algorithm* — https://www.rfc-editor.org/rfc/rfc6238  
4. W3C, *Web Authentication: An API for accessing Public Key Credentials* — https://www.w3.org/TR/webauthn-2/  
5. FIDO Alliance, *FIDO2 / Web Authentication* — https://fidoalliance.org/fido2/  
6. Cloud Native Computing Foundation, *Prometheus — monitoring* — https://prometheus.io/docs/introduction/overview/  
7. National Institute of Standards and Technology (NIST), *Digital Identity Guidelines* (SP 800-63) — références générales sur AAL / IAL (consultation recommandée selon profil du rapport d’architecture).

---

## 11. Annexes

### Annexe A — Glossaire rapide

| Terme | Définition courte |
|-------|-------------------|
| MFA | Authentification multi-facteurs |
| TOTP | Mot de passe à usage unique basé sur le temps |
| WebAuthn | API navigateur pour authentification par clé publique (FIDO2) |
| SIEM | Agrégation et corrélation d’événements de sécurité — **non déployé dans ce projet** |
| SOC | Centre d’opérations de sécurité — **non modélisé ici** |

### Annexe B — Screenshot et preuves de démo

*À insérer avant rendu : captures Grafana, logs filtrés, extrait Prometheus.*

### Annexe C — Table de matrice « exigence énoncé / preuve »

*Reprendre le tableau section 2.4 et le compléter avec numéros de pages du document d’architecture et liens vers commits Git pour la traçabilité jury.*

---

*Fin du rapport technique — TripleAuth.*

---

**Note de mise en page (Word / PDF) :** importer ce texte dans un traitement de texte ; appliquer une police 11–12 pt, interligne 1,15–-1,5 ; sauter de page avant les chapitres majeurs ; insérer figures (architecture, captures) pour atteindre **15–20 pages** selon le modèle de votre école. La longueur « pages » dépend fortement des illustrations et des marges : le corps du présent document correspond approximativement à **12–14 pages** de texte brut ; les annexes figures et le document d’architecture croisé complètent le volume attendu.
