const express = require('express');
const router = express.Router();
const { PaymentRequest, Order, Session } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const shwaryPayment = require('../payments/shwary');

// Create payment request
router.post('/create-request', authenticate, async (req, res) => {
  try {
    const { orderId, amount } = req.body;
    
    const order = await Order.findByPk(orderId, {
      include: [{ model: Session, as: 'session' }]
    });
    
    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }
    
    const customerPhone = order.session?.phone;
    
    const result = await shwaryPayment.createPaymentRequest(orderId, amount, customerPhone);
    
    if (result.success) {
      await order.update({ paymentMethod: 'mobile_money' });
    }
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhook for Shwary payment notifications
router.post('/webhook', async (req, res) => {
  try {
    const result = await shwaryPayment.handleWebhook(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment status
router.get('/:orderId', authenticate, async (req, res) => {
  try {
    const paymentRequest = await PaymentRequest.findOne({
      where: { orderId: req.params.orderId },
      order: [['createdAt', 'DESC']]
    });
    
    if (!paymentRequest) {
      return res.json({ status: 'none' });
    }
    
    res.json({
      status: paymentRequest.status,
      amount: paymentRequest.amount,
      reference: paymentRequest.shwaryReference,
      createdAt: paymentRequest.createdAt,
      completedAt: paymentRequest.completedAt
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Simulate payment (for testing)
router.post('/simulate', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { paymentRequestId } = req.body;
    
    const result = await shwaryPayment.simulatePayment(paymentRequestId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
