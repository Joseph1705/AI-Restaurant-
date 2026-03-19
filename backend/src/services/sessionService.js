const { Session, Customer, Table, Order, OrderItem, MenuItem, Restaurant, StatusUpdate } = require('../models');
const cron = require('node-cron');

// Lazy load to avoid circular dependency
let whatsappClient = null;
let orderParser = null;

const getWhatsappClient = () => {
  if (!whatsappClient) {
    whatsappClient = require('../whatsapp/client');
  }
  return whatsappClient;
};

const getOrderParser = () => {
  if (!orderParser) {
    orderParser = require('../ai/orderParser');
  }
  return orderParser;
};

class SessionService {
  async getOrCreateCustomer(phone) {
    let customer = await Customer.findOne({ where: { phone } });
    
    if (!customer) {
      customer = await Customer.create({ phone });
    }
    
    return customer;
  }

  async createSession(table, customer) {
    // Deactivate any existing session for this phone
    await Session.update(
      { status: 'completed', endedAt: new Date() },
      { where: { phone: customer.phone, status: 'active' } }
    );
    
    const session = await Session.create({
      tableId: table.id,
      customerId: customer.id,
      phone: customer.phone,
      status: 'active'
    });
    
    return session;
  }

  async getActiveSession(phone) {
    return Session.findOne({
      where: { phone, status: 'active' },
      include: [
        { model: Table, as: 'table', include: [{ model: Restaurant, as: 'restaurant' }] },
        { model: Customer, as: 'customer' }
      ]
    });
  }

  async updateSessionActivity(sessionId) {
    await Session.update(
      { lastActivity: new Date() },
      { where: { id: sessionId } }
    );
  }

  async endSession(sessionId, reason = 'completed') {
    await Session.update(
      { 
        status: reason === 'expired' ? 'expired' : 'completed',
        endedAt: new Date()
      },
      { where: { id: sessionId } }
    );
  }

  async createOrderFromAI(session, items) {
    const table = await Table.findByPk(session.tableId);
    const restaurant = await Restaurant.findByPk(table.restaurantId);
    
    // Create order
    const order = await Order.create({
      sessionId: session.id,
      tableId: session.tableId,
      customerId: session.customerId,
      status: 'pending',
      paymentMethod: 'cash',
      paymentStatus: 'pending'
    });
    
    let total = 0;
    
    // Create order items
    for (const item of items) {
      const menuItem = await MenuItem.findOne({
        where: { 
          restaurantId: table.restaurantId,
          name: { [require('sequelize').Op.iLike]: `%${item.name}%` }
        }
      });
      
      if (menuItem) {
        const quantity = item.quantity || 1;
        const subtotal = parseFloat(menuItem.price) * quantity;
        total += subtotal;
        
        await OrderItem.create({
          orderId: order.id,
          menuItemId: menuItem.id,
          quantity,
          unitPrice: menuItem.price,
          subtotal,
          specialInstructions: item.instructions || null
        });
      }
    }
    
    // Update order total
    await order.update({ total });
    
    // Create status update
    await StatusUpdate.create({
      orderId: order.id,
      status: 'pending',
      message: 'Commande créée, en attente de confirmation paiement',
      sentAt: new Date()
    });
    
    // Emit to connected clients
    if (global.io) {
      global.io.emit('order:created', { orderId: order.id, tableId: session.tableId });
    }
    
    return order;
  }

  async confirmOrder(orderId, paymentMethod) {
    const order = await Order.findByPk(orderId);
    
    if (order) {
      await order.update({
        status: 'confirmed',
        paymentMethod,
        paymentStatus: paymentMethod === 'cash' ? 'pending' : 'pending'
      });
      
      await StatusUpdate.create({
        orderId: order.id,
        status: 'confirmed',
        message: `Commande confirmée. Paiement: ${paymentMethod === 'cash' ? 'Espèces' : 'Mobile Money'}`,
        sentAt: new Date()
      });
      
      // Notify via WhatsApp
      const session = await Session.findByPk(order.sessionId);
      if (session) {
        const waClient = getWhatsappClient();
        await waClient.sendOrderStatus(session.phone, order.id, 'confirmed', 'Votre commande est confirmée.');
      }
      
      // Emit update
      if (global.io) {
        global.io.emit('order:updated', { orderId: order.id, status: 'confirmed' });
      }
    }
    
    return order;
  }

  async updateOrderStatus(orderId, newStatus) {
    const order = await Order.findByPk(orderId);
    
    if (order) {
      await order.update({ status: newStatus });
      
      const statusMessages = {
        confirmed: 'Commande confirmée',
        preparing: 'En préparation',
        ready: 'Prête',
        delivered: 'Livrée',
        cancelled: 'Annulée'
      };
      
      await StatusUpdate.create({
        orderId: order.id,
        status: newStatus,
        message: statusMessages[newStatus] || newStatus,
        sentAt: new Date()
      });
      
      // Get session to notify customer
      const session = await Session.findByPk(order.sessionId);
      if (session) {
        const waClient = getWhatsappClient();
        await waClient.sendOrderStatus(session.phone, order.id, newStatus);
      }
      
      // Emit update
      if (global.io) {
        global.io.emit('order:updated', { orderId: order.id, status: newStatus });
      }
    }
    
    return order;
  }

  async generateReceipt(orderId) {
    const order = await Order.findByPk(orderId, {
      include: [
        { 
          model: OrderItem, 
          as: 'items', 
          include: [{ model: MenuItem, as: 'menuItem' }] 
        },
        { model: Table, as: 'table' }
      ]
    });
    
    const restaurant = await Restaurant.findByPk(order.table.restaurantId);
    
    const parser = getOrderParser();
    const receipt = await parser.generateReceipt(order, order.items, restaurant);
    
    // Save receipt
    await require('../models').Receipt.create({
      orderId: order.id,
      content: { receipt },
      sentAt: new Date(),
      customerPhone: order.session?.phone
    });
    
    return receipt;
  }

  startCleanupJob() {
    // Run every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      try {
        // Skip if Session model table doesn't exist
        try {
          await Session.findOne({ where: { id: '00000000-0000-0000-0000-000000000000' } });
        } catch (e) {
          // Table doesn't exist yet, skip cleanup
          return;
        }
        
        const timeoutMinutes = 30;
        const cutoffTime = new Date(Date.now() - timeoutMinutes * 60 * 1000);
        
        // Find and expire old sessions
        const expiredSessions = await Session.findAll({
          where: {
            status: 'active',
            lastActivity: { [require('sequelize').Op.lt]: cutoffTime }
          }
        });
        
        for (const session of expiredSessions) {
          await this.endSession(session.id, 'expired');
          
          // Notify customer
          const waClient = getWhatsappClient();
          await waClient.sendMessage(
            session.phone, 
            '⏰ Votre session a expiré due à l\'inactivité. Scannez à nouveau le QR code pour commander.'
          );
        }
        
        if (expiredSessions.length > 0) {
          console.log(`🧹 ${expiredSessions.length} sessions expirées nettoyées`);
        }
      } catch (error) {
        console.error('Erreur nettoyage sessions:', error);
      }
    });
    
    console.log('🔄 Tâche de nettoyage des sessions démarrée');
  }
}

module.exports = new SessionService();
