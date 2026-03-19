const axios = require('axios');
const { PaymentRequest, Order } = require('../models');

class ShwaryPayment {
  constructor() {
    this.baseUrl = process.env.SHWARY_API_URL || 'https://api.shwary.com';
    this.merchantId = process.env.SHWARY_MERCHANT_ID;
    this.apiKey = process.env.SHWARY_API_KEY;
  }

  async createPaymentRequest(orderId, amount, customerPhone) {
    try {
      const order = await Order.findByPk(orderId);
      if (!order) {
        throw new Error('Commande non trouvée');
      }

      // Create payment request record
      const paymentRequest = await PaymentRequest.create({
        orderId,
        amount,
        method: 'mobile_money',
        status: 'pending'
      });

      // In production, this would call Shwary's API
      // For now, simulate the payment flow
      const mockReference = `SHW${Date.now()}${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      
      await paymentRequest.update({
        status: 'initiated',
        shwaryReference: mockReference
      });

      // Return payment URL/message for customer
      return {
        success: true,
        reference: mockReference,
        amount,
        message: `Lien de paiement envoyé au ${customerPhone}`,
        paymentUrl: `${this.baseUrl}/pay/${mockReference}`
      };
    } catch (error) {
      console.error('Erreur création paiement:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async handleWebhook(payload) {
    try {
      const { reference, status, amount } = payload;
      
      const paymentRequest = await PaymentRequest.findOne({
        where: { shwaryReference: reference },
        include: [{ model: Order, as: 'order' }]
      });
      
      if (!paymentRequest) {
        console.log('Payment request not found:', reference);
        return { success: false, error: 'Payment request not found' };
      }

      const orderStatus = status === 'success' ? 'paid' : 'failed';
      
      await paymentRequest.update({
        status: status === 'success' ? 'completed' : 'failed',
        completedAt: status === 'success' ? new Date() : null
      });

      await paymentRequest.order.update({
        paymentStatus: orderStatus,
        status: status === 'success' ? 'confirmed' : 'pending'
      });

      // Notify customer
      if (status === 'success' && paymentRequest.order.sessionId) {
        const session = await require('../models').Session.findByPk(paymentRequest.order.sessionId);
        if (session) {
          const whatsappClient = require('../whatsapp/client');
          await whatsappClient.sendMessage(
            session.phone,
            `✅ Paiement de ${amount} DH confirmé! Votre commande est en cours de préparation.`
          );
        }
      }

      return { success: true, orderId: paymentRequest.orderId, status: orderStatus };
    } catch (error) {
      console.error('Erreur webhook paiement:', error);
      return { success: false, error: error.message };
    }
  }

  async checkPaymentStatus(paymentRequestId) {
    try {
      const paymentRequest = await PaymentRequest.findByPk(paymentRequestId);
      
      if (!paymentRequest) {
        return { success: false, error: 'Payment request not found' };
      }

      return {
        success: true,
        status: paymentRequest.status,
        amount: paymentRequest.amount,
        reference: paymentRequest.shwaryReference
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Simulate payment for testing
  async simulatePayment(paymentRequestId) {
    const paymentRequest = await PaymentRequest.findByPk(paymentRequestId, {
      include: [{ model: Order, as: 'order' }]
    });

    if (!paymentRequest) {
      return { success: false, error: 'Payment request not found' };
    }

    await paymentRequest.update({
      status: 'completed',
      completedAt: new Date()
    });

    await paymentRequest.order.update({
      paymentStatus: 'paid',
      status: 'confirmed'
    });

    return { success: true };
  }
}

module.exports = new ShwaryPayment();
