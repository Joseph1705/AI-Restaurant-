# Restaurant IA - Système de Commande WhatsApp

Système de commande restaurant intelligent permettant aux clients de commander via WhatsApp en scannant un QR code sur leur table.

## Fonctionnalités

- 📱 **Commande WhatsApp** - Scannez un QR code pour commencer à commander
- 🤖 **IA Intelligente** - Comprend le langage naturel pour parser les commandes
- 🧾 **Génération de Reçus** - Reçus automatiques en français
- 💳 **Paiements** - Support cash et mobile money (Shwary)
- 👨‍🍳 **Dashboard Cuisine** - Gestion des commandes en préparation
- 🍽️ **Dashboard Serveur** - Suivi des commandes et paiements
- ⚙️ **Dashboard Admin** - Gestion des tables, menu et utilisateurs

## Structure du Projet

```
AI-Restaurant-/
├── backend/          # API Node.js
│   ├── src/
│   │   ├── controllers/
│   │   ├── models/    # Modèles Sequelize
│   │   ├── routes/   # Routes API
│   │   ├── ai/       # Module IA (OpenRouter)
│   │   ├── whatsapp/ # Module WhatsApp
│   │   └── payments/ # Module paiements
│   └── package.json
├── frontend/          # Application React
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── contexts/
│   │   └── services/
│   └── package.json
└── docker-compose.yml
```

## Prérequis

- Node.js 18+
- Docker et Docker Compose
- PostgreSQL (ou container Docker)
- Clé API OpenRouter (pour l'IA)

## Installation Locale

### 1. Cloner le projet

```bash
cd AI-Restaurant-
```

### 2. Configuration Backend

```bash
cd backend
cp .env.example .env
# Modifier le fichier .env avec vos paramètres
```

Variables importantes dans `.env`:
- `OPENROUTER_API_KEY` - Obtenez une clé sur https://openrouter.ai/
- `JWT_SECRET` - Secret pour les tokens JWT
- `WHATSAPP_NUMBER` - Numéro WhatsApp du restaurant

### 3. Installation des dépendances

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Initialiser la base de données

```bash
# Assurez-vous que PostgreSQL est démarré
cd backend
npm run db:init
```

Cela créera toutes les tables et ajoutera des données示例.

**Identifiants par défaut:**
- Email: admin@restaurant.com
- Mot de passe: admin123

### 5. Démarrer les services

```bash
# Backend (terminal 1)
cd backend
npm run dev

# Frontend (terminal 2)
cd frontend
npm run dev
```

## Configuration Docker

### Variables d'environnement

Créez un fichier `.env` à la racine:

```env
JWT_SECRET=votre-secret-jwt
OPENROUTER_API_KEY=votre-cle-openrouter
```

### Démarrer avec Docker Compose

```bash
docker-compose up --build
```

Services disponibles:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- PostgreSQL: localhost:5432

## Configuration WhatsApp

Au premier démarrage, le backend génère un code QR WhatsApp:
1. Scannez le QR avec votre téléphone WhatsApp
2. Le client sera connecté et prêt à recevoir des commandes

## Utilisation

### Pour les Clients

1. Scanner le QR code sur la table
2. Envoyer le message de commande
3.Commander en langage naturel ("2 burgers, 1 coca")
4. Confirmer le paiement (cash ou mobile)
5. Recevoir les mises à jour de statut

### Pour les Administrateurs

1. Se connecter sur http://localhost:5173
2. Gérer les tables, menu et utilisateurs
3. Voir les statistiques

### Pour les Serveurs

1. Voir les tables actives
2. Confirmer les paiements cash
3. Marquer les commandes livrées

### Pour la Cuisine

1. Voir les commandes à préparer
2. Mettre à jour le statut
3.Notifier quand prêt

## API Endpoints

### Authentification
- `POST /api/auth/login` - Connexion
- `GET /api/auth/me` - Profil utilisateur

### Tables
- `GET /api/tables` - Liste des tables
- `POST /api/tables` - Créer une table
- `GET /api/tables/:id/qr` - Obtenir QR code

### Menu
- `GET /api/menu` - Liste du menu
- `POST /api/menu` - Ajouter un article
- `PUT /api/menu/:id/availability` - Disponibilité

### Commandes
- `GET /api/orders` - Liste commandes
- `PUT /api/orders/:id/status` - Statut commande
- `GET /api/orders/:id/receipt` - Générer reçu

### Dashboard
- `GET /api/dashboard/stats` - Statistiques
- `GET /api/dashboard/kitchen-queue` - File cuisine
- `GET /api/dashboard/active-tables` - Tables actives

## Technologies

- **Frontend**: React + Vite
- **Backend**: Node.js + Express
- **Base de données**: PostgreSQL + Sequelize
- **WhatsApp**: whatsapp-web.js
- **IA**: OpenRouter (DeepSeek)
- **Paiements**: Shwary (Mobile Money)
- **Conteneurs**: Docker + Docker Compose

## Licence

MIT
