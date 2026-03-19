require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files for QR codes
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/whatsapp-qr.png', express.static(path.join(__dirname, '../whatsapp-qr.png')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/restaurants', require('./routes/restaurants'));
app.use('/api/tables', require('./routes/tables'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/webhook/whatsapp', require('./routes/webhook'));
app.use('/api/users', require('./routes/users'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// WhatsApp QR code endpoint
app.get('/api/whatsapp/qr', async (req, res) => {
  try {
    const whatsappClient = require('./whatsapp/client');
    const qrDataUrl = await whatsappClient.getQR();
    
    if (!qrDataUrl) {
      return res.status(404).json({ 
        error: 'QR code not available',
        message: 'WhatsApp client is still initializing. Please wait a moment and refresh.' 
      });
    }
    
    res.json({ qr: qrDataUrl });
  } catch (error) {
    console.error('Error getting QR:', error);
    res.status(500).json({ error: error.message });
  }
});

// WhatsApp status endpoint
app.get('/api/whatsapp/status', (req, res) => {
  const whatsappClient = require('./whatsapp/client');
  const status = whatsappClient.getStatus();
  res.json(status);
});

// WhatsApp QR code HTML page
app.get('/whatsapp', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>WhatsApp QR Code</title>
      <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
        .container { background: white; padding: 40px; border-radius: 10px; display: inline-block; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #333; }
        img { border: 2px solid #ddd; border-radius: 10px; }
        .status { margin-top: 20px; padding: 10px; border-radius: 5px; }
        .ready { background: #d4edda; color: #155724; }
        .not-ready { background: #fff3cd; color: #856404; }
        .refresh { margin-top: 20px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>📱 WhatsApp Connection</h1>
        <div id="status" class="status not-ready">Checking status...</div>
        <div id="qr-container">
          <img id="qr" src="/whatsapp-qr.png" alt="WhatsApp QR Code" width="300" />
        </div>
        <p class="refresh">Scan this QR code with your WhatsApp to connect</p>
        <p><a href="/whatsapp">Refresh</a></p>
      </div>
      <script>
        fetch('/api/whatsapp/status')
          .then(r => r.json())
          .then(data => {
            const statusEl = document.getElementById('status');
            if (data.ready) {
              statusEl.className = 'status ready';
              statusEl.textContent = '✅ Connected and ready!';
              document.getElementById('qr-container').style.display = 'none';
            } else if (data.qrAvailable) {
              statusEl.className = 'status not-ready';
              statusEl.textContent = '⏳ Waiting for scan...';
            } else {
              statusEl.className = 'status not-ready';
              statusEl.textContent = '🔄 Initializing...';
            }
          });
      </script>
    </body>
    </html>
  `);
});

// Test QR code generation
app.get('/api/test-qr', async (req, res) => {
  try {
    const QRCode = require('qrcode');
    const testUrl = 'https://wa.me/1234567890?text=Bonjour';
    const qrCode = await QRCode.toDataURL(testUrl, { width: 200 });
    res.json({ success: true, qrCode });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Erreur serveur',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 3001;

// Seed database with initial data if empty
const seedDatabase = async () => {
  const { Restaurant, Table, User, MenuItem } = require('./models');
  const bcrypt = require('bcryptjs');
  
  try {
    // Check if data already exists
    const existingRestaurant = await Restaurant.findOne();
    if (existingRestaurant) {
      console.log('✓ Données déjà présentes en base');
      return;
    }
    
    console.log('🔄 Création des données initiales...');
    
    // Create default restaurant
    const restaurant = await Restaurant.create({
      name: 'Mon Restaurant',
      phone: '+212612345678',
      address: '123 Rue Principale, Casablanca',
      settings: {
        currency: 'MAD',
        currencySymbol: 'DH',
        timeoutMinutes: 30
      }
    });
    
    // Create default admin user
    const adminPassword = await bcrypt.hash('admin123', 10);
    await User.create({
      restaurantId: restaurant.id,
      email: 'admin@restaurant.com',
      passwordHash: adminPassword,
      name: 'Administrateur',
      role: 'admin'
    });
    console.log('✓ Utilisateur admin créé (admin@restaurant.com / admin123)');
    
    // Create sample tables
    const tables = [
      { number: 1, capacity: 2, restaurantId: restaurant.id },
      { number: 2, capacity: 4, restaurantId: restaurant.id },
      { number: 3, capacity: 4, restaurantId: restaurant.id },
      { number: 4, capacity: 6, restaurantId: restaurant.id },
      { number: 5, capacity: 8, restaurantId: restaurant.id },
      { number: 6, capacity: 2, restaurantId: restaurant.id },
      { number: 7, capacity: 4, restaurantId: restaurant.id },
      { number: 8, capacity: 6, restaurantId: restaurant.id }
    ];
    
    for (const table of tables) {
      await Table.create(table);
    }
    console.log('✓ Tables créées');
    
    // Create sample menu items
    const menuItems = [
      { name: 'Burger Classique', description: 'Pain, steak, fromage, salade, tomate', price: 45.00, category: 'Burgers', restaurantId: restaurant.id },
      { name: 'Burger Cheese', description: 'Pain, steak, double fromage, bacon', price: 55.00, category: 'Burgers', restaurantId: restaurant.id },
      { name: 'Burger Chicken', description: 'Poulet grillé, sauce mayo', price: 40.00, category: 'Burgers', restaurantId: restaurant.id },
      { name: 'Frites Standards', description: 'Frites croustillantes', price: 15.00, category: 'Accompagnements', restaurantId: restaurant.id },
      { name: 'Frites Fromage', description: 'Frites avec sauce fromage', price: 20.00, category: 'Accompagnements', restaurantId: restaurant.id },
      { name: 'Coca-Cola', description: 'Boisson gazeuse 33cl', price: 10.00, category: 'Boissons', restaurantId: restaurant.id },
      { name: 'Fanta', description: 'Boisson gazeuse 33cl', price: 10.00, category: 'Boissons', restaurantId: restaurant.id },
      { name: 'Eau Minérale', description: 'Eau 50cl', price: 8.00, category: 'Boissons', restaurantId: restaurant.id },
      { name: 'Jus d\'Orange', description: 'Jus frais', price: 18.00, category: 'Boissons', restaurantId: restaurant.id },
      { name: 'Salade Mixte', description: 'Légumes frais', price: 25.00, category: 'Entrées', restaurantId: restaurant.id },
      { name: 'Nachos', description: 'Chips de maïs avec sauce', price: 22.00, category: 'Entrées', restaurantId: restaurant.id },
      { name: 'Tiramisu', description: 'Dessert italien', price: 25.00, category: 'Desserts', restaurantId: restaurant.id },
      { name: 'Crème Brûlée', description: 'Crème caramelisée', price: 20.00, category: 'Desserts', restaurantId: restaurant.id }
    ];
    
    for (const item of menuItems) {
      await MenuItem.create(item);
    }
    console.log('✓ Menu créé');
    
    console.log('✅ Données initiales créées avec succès!');
  } catch (error) {
    console.error('⚠ Erreur lors de la création des données:', error.message);
  }
};

const startServer = async () => {
  try {
    // Sync database (creates tables if they don't exist)
    const { sequelize } = require('./models');
    await sequelize.sync({ alter: true });
    console.log('✓ Base de données synchronisée');
    
    // Seed initial data
    await seedDatabase();
  } catch (error) {
    console.error('⚠ Erreur sync base de données:', error.message);
  }
  
  app.listen(PORT, () => {
    console.log(`Serveur démarré sur le port ${PORT}`);
    
    // Initialize WhatsApp connection
    require('./whatsapp/client').initialize();
    
    // Start session cleanup cron job
    require('./services/sessionService').startCleanupJob();
  });
};

startServer();

module.exports = app;
