# Spécification Système de Commande Restaurant IA

## 1. Aperçu du Projet

**Nom du Projet**: Restaurant IA - Système de Commande WhatsApp

**Description**: Système de commande restaurant intelligent permettant aux clients de commander via WhatsApp en scannant un QR code sur leur table. Le système utilise l'IA pour comprendre le langage naturel, générer des reçus et gérer les paiements.

**Langue**: Français

**Technologies**:
- Frontend: React + Vite
- Backend: Node.js + Express + PostgreSQL
- IA: OpenRouter API
- WhatsApp: whatsapp-web.js
- Payments: Intégration Shwary
- Conteneurisation: Docker + Docker Compose

---

## 2. Structure du Projet

```
AI-Restaurant-/
├── frontend/                 # Application React
│   ├── src/
│   │   ├── components/      # Composants réutilisables
│   │   ├── pages/           # Pages principales
│   │   ├── contexts/        # Contextes React
│   │   ├── hooks/           # Hooks personnalisés
│   │   ├── services/        # Services API
│   │   └── utils/           # Utilitaires
│   └── ...
├── backend/                 # API Node.js
│   ├── src/
│   │   ├── controllers/    # Contrôleurs
│   │   ├── services/       # Services métier
│   │   ├── models/         # Modèles base de données
│   │   ├── routes/         # Routes API
│   │   ├── middleware/     # Middleware
│   │   ├── ai/             # Module IA
│   │   ├── whatsapp/       # Module WhatsApp
│   │   ├── payments/       # Module paiements
│   │   └── utils/          # Utilitaires
│   └── ...
└── docker-compose.yml      # Orchestration Docker
```

---

## 3. Spécification Base de Données

### Tables PostgreSQL

#### restaurants
- id (UUID, PK)
- name (VARCHAR 255)
- phone (VARCHAR 20)
- address (TEXT)
- settings (JSONB)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)

#### tables
- id (UUID, PK)
- restaurant_id (UUID, FK)
- number (INTEGER)
- qr_code (VARCHAR 500)
- capacity (INTEGER)
- is_active (BOOLEAN)
- created_at (TIMESTAMP)

#### users
- id (UUID, PK)
- restaurant_id (UUID, FK)
- email (VARCHAR 255)
- password_hash (VARCHAR 255)
- name (VARCHAR 255)
- role (ENUM: admin, waiter, kitchen)
- is_active (BOOLEAN)
- created_at (TIMESTAMP)

#### customers
- id (UUID, PK)
- phone (VARCHAR 20)
- name (VARCHAR 255)
- created_at (TIMESTAMP)

#### menu_items
- id (UUID, PK)
- restaurant_id (UUID, FK)
- name (VARCHAR 255)
- description (TEXT)
- price (DECIMAL 10,2)
- category (VARCHAR 100)
- available (BOOLEAN)
- image_url (VARCHAR 500)
- created_at (TIMESTAMP)

#### sessions
- id (UUID, PK)
- table_id (UUID, FK)
- customer_id (UUID, FK)
- phone (VARCHAR 20)
- status (ENUM: active, completed, expired)
- started_at (TIMESTAMP)
- ended_at (TIMESTAMP)
- last_activity (TIMESTAMP)

#### orders
- id (UUID, PK)
- session_id (UUID, FK)
- table_id (UUID, FK)
- customer_id (UUID, FK)
- status (ENUM: pending, confirmed, preparing, ready, delivered, cancelled)
- total (DECIMAL 10,2)
- payment_method (ENUM: cash, mobile_money)
- payment_status (ENUM: pending, paid, failed)
- notes (TEXT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)

#### order_items
- id (UUID, PK)
- order_id (UUID, FK)
- menu_item_id (UUID, FK)
- quantity (INTEGER)
- unit_price (DECIMAL 10,2)
- subtotal (DECIMAL 10,2)
- special_instructions (TEXT)

#### receipts
- id (UUID, PK)
- order_id (UUID, FK)
- content (JSONB)
- sent_at (TIMESTAMP)
- customer_phone (VARCHAR 20)

#### payment_requests
- id (UUID, PK)
- order_id (UUID, FK)
- amount (DECIMAL 10,2)
- method (ENUM: mobile_money)
- status (ENUM: pending, initiated, completed, failed)
- shwary_reference (VARCHAR 255)
- created_at (TIMESTAMP)
- completed_at (TIMESTAMP)

#### status_updates
- id (UUID, PK)
- order_id (UUID, FK)
- status (VARCHAR 50)
- message (TEXT)
- sent_at (TIMESTAMP)

#### audit_logs
- id (UUID, PK)
- entity_type (VARCHAR 50)
- entity_id (UUID)
- action (VARCHAR 100)
- details (JSONB)
- user_id (UUID, FK)
- created_at (TIMESTAMP)

---

## 4. Spécification Backend

### 4.1 API REST Endpoints

#### Authentification
- POST /api/auth/login - Connexion utilisateur
- POST /api/auth/logout - Déconnexion
- GET /api/auth/me - Profil actuel

#### Restaurants
- GET /api/restaurants - Liste restaurants
- POST /api/restaurants - Créer restaurant
- GET /api/restaurants/:id - Détails restaurant
- PUT /api/restaurants/:id - Modifier restaurant

#### Tables
- GET /api/tables - Liste tables
- POST /api/tables - Créer table
- GET /api/tables/:id - Détails table
- PUT /api/tables/:id - Modifier table
- DELETE /api/tables/:id - Supprimer table
- GET /api/tables/:id/qr - Générer QR code

#### Menu
- GET /api/menu - Liste menu restaurant
- POST /api/menu - Ajouter plat
- PUT /api/menu/:id - Modifier plat
- DELETE /api/menu/:id - Supprimer plat
- PUT /api/menu/:id/availability - Disponibilité

#### Commandes
- GET /api/orders - Liste commandes
- GET /api/orders/:id - Détails commande
- PUT /api/orders/:id/status - Modifier statut
- GET /api/orders/table/:tableId - Commandes par table

#### Paiements
- POST /api/payments/create-request - Créer demande paiement
- POST /api/payments/webhook - Webhook Shwary
- GET /api/payments/:orderId - Statut paiement

#### Dashboard
- GET /api/dashboard/stats - Statistiques
- GET /api/dashboard/active-tables - Tables actives
- GET /api/dashboard/kitchen-queue - File cuisine

#### Webhook WhatsApp
- POST /api/webhook/whatsapp - Réception messages WhatsApp
- GET /api/webhook/whatsapp - Vérification webhook

### 4.2 Module IA (OpenRouter)

**Modèle**: deepseek/deepseek-chat

**Fonctions**:
1. Analyse de commande
   - Extraction des articles et quantités
   - Détection des instructions spéciales
   - Résolution des références
   - Gestion des divisions de commande

2. Génération de reçu
   - Format structuré en français
   - Détails complets commande

3. Clarification
   - Questions pour informations manquantes

### 4.3 Module WhatsApp

**Bibliothèque**: whatsapp-web.js

---

## 5. Spécification Frontend

### 5.1 Pages

#### Login (/login)
- Formulaire email/password
- Message erreur

#### Dashboard Admin (/admin)
- Statistiques globales
- Gestion tables
- Gestion menu
- Gestion utilisateurs
- Configuration restaurant

#### Dashboard Waiter (/waiter)
- Tables actives
- Commandes en cours
- Statuts paiement

#### Kitchen View (/kitchen)
- File de préparation
- Mise à jour statut

#### Table Management (/admin/tables)
- Liste tables avec QR
- Création/modification

#### Menu Management (/admin/menu)
- Liste articles
- Catégories

#### User Management (/admin/users)
- Liste utilisateurs
- Création compte

### 5.2 Style

**Palette Couleurs**:
- Primary: #1E3A5F (Bleu marine)
- Secondary: #F4A261 (Orange)
- Success: #2A9D8F (Vert)
- Warning: #E9C46A (Jaune)
- Danger: #E76F51 (Rouge)
- Background: #F8F9FA

---

## 6. Messages WhatsApp (Français)

### Bienvenue
```
🍽️ Bienvenue au Restaurant {nom}!
Table {numero}

Envoyez votre commande en langage naturel.
Exemple: "2 burgers, 1 coca, sans oignons"
```

### Reçu
```
═══════════════════════════
    REÇU - Table {table}
═══════════════════════════
{articles}

───────────────────────────
TOTAL: {total} DH
Mode paiement: {paiement}
═══════════════════════════
```

---

## 7. Règles Métier

### 7.1 Statuts Commande
| Statut | Description |
|--------|-------------|
| pending | En attente confirmation |
| confirmed | Confirmée |
| preparing | En préparation |
| ready | Prête |
| delivered | Livrée |
| cancelled | Annulée |

---

## 8. Docker Configuration

### Services
1. postgres - Base de données
2. backend - API Node.js
3. frontend - Application React

### Variables Environnement
```
DB_HOST=postgres
DB_PORT=5432
DB_NAME=restaurant_ai
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=your-secret
OPENROUTER_API_KEY=sk-...
```
