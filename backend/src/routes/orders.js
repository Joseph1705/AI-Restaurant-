const express = require('express');
const router = express.Router();
const { Order, OrderItem, MenuItem, Table, Session, Customer, StatusUpdate } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const sessionService = require('../services/sessionService');

// Get all orders
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, tableId, date } = req.query;
    const restaurantId = req.user.restaurantId;
    
    const where = {};
    
    if (status) {
      where.status = status;
    }
    
    if (tableId) {
      where.tableId = tableId;
    }
    
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.createdAt = {
        [require('sequelize').Op.between]: [startOfDay, endOfDay]
      };
    }
    
    const orders = await Order.findAll({
      where,
      include: [
        { model: Table, as: 'table' },
        { 
          model: OrderItem, 
          as: 'items',
          include: [{ model: MenuItem, as: 'menuItem' }]
        },
        { model: Customer, as: 'customer' }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single order
router.get('/:id', authenticate, async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [
        { model: Table, as: 'table' },
        { 
          model: OrderItem, 
          as: 'items',
          include: [{ model: MenuItem, as: 'menuItem' }]
        },
        { model: Customer, as: 'customer' },
        { model: StatusUpdate, as: 'statusUpdates' }
      ]
    });
    
    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create order (from WhatsApp)
router.post('/', async (req, res) => {
  try {
    const { sessionId, items } = req.body;
    
    const session = await Session.findByPk(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session non trouvée' });
    }
    
    const order = await sessionService.createOrderFromAI(session, items);
    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update order status
router.put('/:id/status', authenticate, async (req, res) => {
  try {
    const { status } = req.body;
    const orderId = req.params.id;
    
    const order = await sessionService.updateOrderStatus(orderId, status);
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Set payment method
router.put('/:id/payment', authenticate, async (req, res) => {
  try {
    const { paymentMethod } = req.body;
    const orderId = req.params.id;
    
    const order = await Order.findByPk(orderId);
    
    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }
    
    await order.update({
      paymentMethod,
      paymentStatus: 'pending'
    });
    
    // Confirm order if payment method is cash
    if (paymentMethod === 'cash') {
      await sessionService.confirmOrder(orderId, paymentMethod);
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate receipt
router.get('/:id/receipt', authenticate, async (req, res) => {
  try {
    const receipt = await sessionService.generateReceipt(req.params.id);
    res.json({ receipt });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get orders by table
router.get('/table/:tableId', authenticate, async (req, res) => {
  try {
    const orders = await Order.findAll({
      where: { tableId: req.params.tableId },
      include: [
        { 
          model: OrderItem, 
          as: 'items',
          include: [{ model: MenuItem, as: 'menuItem' }]
        }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
