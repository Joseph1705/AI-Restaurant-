const { sequelize } = require('./database');
const { Restaurant, Table, User, MenuItem } = require('./index');
const bcrypt = require('bcryptjs');

const initDatabase = async () => {
  try {
    console.log('🔄 Synchronisation de la base de données...');
    
    // Sync all models (creates tables)
    await sequelize.sync({ force: true });
    console.log('✓ Tables créées avec succès');
    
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
    console.log('✓ Restaurant par défaut créé');
    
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
    console.log('✓ Tables示例créées');
    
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
    console.log('✓ Menu示例créé');
    
    console.log('\n✅ Base de données initialisée avec succès!');
    console.log('\nIdentifiants de connexion:');
    console.log('  Email: admin@restaurant.com');
    console.log('  Mot de passe: admin123');
    
    process.exit(0);
  } catch (error) {
    console.error('✗ Erreur lors de l\'initialisation:', error);
    process.exit(1);
  }
};

initDatabase();
