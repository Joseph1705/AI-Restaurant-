const express = require('express');
const router = express.Router();
const { Restaurant, Table, User, MenuItem } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');

// Get all restaurants
router.get('/', async (req, res) => {
  try {
    const restaurants = await Restaurant.findAll();
    res.json(restaurants);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single restaurant
router.get('/:id', async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id, {
      include: [
        { model: Table, as: 'tables' },
        { model: User, as: 'users' },
        { model: MenuItem, as: 'menuItems' }
      ]
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant non trouvé' });
    }
    
    res.json(restaurant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create restaurant (admin only)
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurant = await Restaurant.create(req.body);
    res.status(201).json(restaurant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update restaurant
router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant non trouvé' });
    }
    
    await restaurant.update(req.body);
    res.json(restaurant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
