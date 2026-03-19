const express = require('express');
const router = express.Router();
const { MenuItem, Restaurant } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');

// Get menu items
router.get('/', authenticate, async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const menuItems = await MenuItem.findAll({
      where: { restaurantId },
      order: [['category', 'ASC'], ['name', 'ASC']]
    });
    
    res.json(menuItems);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get categories
router.get('/categories', authenticate, async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const categories = await MenuItem.findAll({
      where: { restaurantId },
      attributes: ['category'],
      group: ['category']
    });
    
    res.json(categories.map(c => c.category).filter(Boolean));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single menu item
router.get('/:id', authenticate, async (req, res) => {
  try {
    const menuItem = await MenuItem.findByPk(req.params.id);
    
    if (!menuItem) {
      return res.status(404).json({ error: 'Article non trouvé' });
    }
    
    res.json(menuItem);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create menu item
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const menuItem = await MenuItem.create({
      ...req.body,
      restaurantId
    });
    
    res.status(201).json(menuItem);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update menu item
router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const menuItem = await MenuItem.findByPk(req.params.id);
    
    if (!menuItem) {
      return res.status(404).json({ error: 'Article non trouvé' });
    }
    
    await menuItem.update(req.body);
    res.json(menuItem);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle availability
router.put('/:id/availability', authenticate, requireRole('admin', 'waiter'), async (req, res) => {
  try {
    const menuItem = await MenuItem.findByPk(req.params.id);
    
    if (!menuItem) {
      return res.status(404).json({ error: 'Article non trouvé' });
    }
    
    await menuItem.update({ available: req.body.available });
    res.json(menuItem);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete menu item
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const menuItem = await MenuItem.findByPk(req.params.id);
    
    if (!menuItem) {
      return res.status(404).json({ error: 'Article non trouvé' });
    }
    
    await menuItem.destroy();
    res.json({ message: 'Article supprimé' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
