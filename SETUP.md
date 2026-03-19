# Restaurant IA - Guide de Configuration

## Aperçu du Projet

Système de commande restaurant via WhatsApp:
- **Backend**: API Node.js (Docker)
- **Frontend**: Application React (npm)
- **Base de données**: PostgreSQL (Docker)

---

## Installation Rapide

### Étape 1: Installer node_modules localement (UNE SEULE FOIS)

```bash
cd backend
npm install
cd ..
```

Cela prend ~1-2 minutes localement (beaucoup plus rapide que dans Docker).

### Étape 2: Démarrer avec Docker

```bash
docker-compose up --build -d
```

Docker réutilise le node_modules local - plus besoin d'attendre npm install dans le conteneur!

### Étape 3: Frontend

```bash
cd frontend
npm install
npm run build
npm start
```

---

## Accès

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3001 |

**Identifiants:** admin@restaurant.com / admin123

---

## Commandes Utiles

```bash
# Démarrer
docker-compose up -d

# Arrêter
docker-compose down

# Logs
docker-compose logs -f backend
```

---

## Notes

- Le node_modules local est copié dans Docker (plus rapide)
- La première fois: npm install (~1-2 min localement)
- fois suivantes: docker-compose up --build est rapide

---

