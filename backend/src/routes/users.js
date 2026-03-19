const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { User, Restaurant } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');

// Get all users
router.get('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const users = await User.findAll({
      where: { restaurantId },
      attributes: { exclude: ['passwordHash'] },
      order: [['createdAt', 'DESC']]
    });
    
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create user
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    const { email, password, name, role } = req.body;
    
    // Check if email exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email déjà utilisé' });
    }
    
    const passwordHash = await bcrypt.hash(password, 10);
    
    const user = await User.create({
      restaurantId,
      email,
      passwordHash,
      name,
      role: role || 'waiter'
    });
    
    res.status(201).json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update user
router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    const { name, role, isActive, password } = req.body;
    
    await user.update({
      name: name || user.name,
      role: role || user.role,
      isActive: isActive !== undefined ? isActive : user.isActive,
      passwordHash: password ? await bcrypt.hash(password, 10) : user.passwordHash
    });
    
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle user active status
router.put('/:id/toggle', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    // Prevent disabling self
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Vous ne pouvez pas désactiver votre propre compte' });
    }
    
    await user.update({ isActive: !user.isActive });
    
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete user
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    // Prevent deleting self
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte' });
    }
    
    await user.destroy();
    res.json({ message: 'Utilisateur supprimé' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
