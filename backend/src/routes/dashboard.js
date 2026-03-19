const express = require('express');
const router = express.Router();
const { Order, Table, Session, MenuItem, User, Customer } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const { sequelize } = require('../models/database');

// Get dashboard stats
router.get('/stats', authenticate, async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    // Today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // Orders today
    const ordersToday = await Order.count({
      where: {
        createdAt: {
          [require('sequelize').Op.between]: [today, tomorrow]
        }
      }
    });
    
    // Revenue today
    const revenueResult = await Order.sum('total', {
      where: {
        createdAt: {
          [require('sequelize').Op.between]: [today, tomorrow]
        },
        paymentStatus: 'paid'
      }
    });
    
    // Active tables
    const activeSessions = await Session.count({
      where: { status: 'active' }
    });
    
    // Total tables
    const totalTables = await Table.count({
      where: { restaurantId, isActive: true }
    });
    
    // Orders in preparation
    const inPreparation = await Order.count({
      where: { status: 'preparing' }
    });
    
    // Pending payments
    const pendingPayments = await Order.count({
      where: { 
        paymentStatus: 'pending',
        paymentMethod: 'cash'
      }
    });
    
    res.json({
      ordersToday,
      revenueToday: revenueResult || 0,
      activeSessions,
      totalTables,
      inPreparation,
      pendingPayments
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get active tables
router.get('/active-tables', authenticate, async (req, res) => {
  try {
    const activeSessions = await Session.findAll({
      where: { status: 'active' },
      include: [
        { model: Table, as: 'table' },
        { model: Customer, as: 'customer' },
        { 
          model: Order, 
          as: 'orders',
          where: { status: { [require('sequelize').Op.notIn]: ['delivered', 'cancelled'] } },
          required: false
        }
      ]
    });
    
    res.json(activeSessions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get kitchen queue
router.get('/kitchen-queue', authenticate, async (req, res) => {
  try {
    const orders = await Order.findAll({
      where: {
        status: {
          [require('sequelize').Op.in]: ['confirmed', 'preparing', 'ready']
        }
      },
      include: [
        { model: Table, as: 'table' },
        { 
          model: OrderItem, 
          as: 'items',
          include: [{ model: MenuItem, as: 'menuItem' }]
        }
      ],
      order: [['createdAt', 'ASC']]
    });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get recent orders
router.get('/recent-orders', authenticate, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    const orders = await Order.findAll({
      include: [
        { model: Table, as: 'table' }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit)
    });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get order statistics by hour
router.get('/orders-by-hour', authenticate, async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const orders = await Order.findAll({
      attributes: [
        [sequelize.fn('date_trunc', 'hour', sequelize.col('orders.created_at')), 'hour'],
        [sequelize.fn('COUNT', sequelize.col('orders.id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('orders.total')), 'revenue']
      ],
      where: {
        createdAt: {
          [require('sequelize').Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        }
      },
      group: [sequelize.fn('date_trunc', 'hour', sequelize.col('orders.created_at'))],
      order: [[sequelize.fn('date_trunc', 'hour', sequelize.col('orders.created_at')), 'ASC']],
      raw: true
    });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
