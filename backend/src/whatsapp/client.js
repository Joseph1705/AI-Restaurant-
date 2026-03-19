const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const { Restaurant, Table, MenuItem, Customer, Session } = require('../models');

let sessionService = null;
let orderParser = null;

const getSessionService = () => {
  if (!sessionService) {
    sessionService = require('../services/sessionService');
  }
  return sessionService;
};

const getOrderParser = () => {
  if (!orderParser) {
    orderParser = require('../ai/orderParser');
  }
  return orderParser;
};

let client = null;
let isReady = false;
let currentQR = null;

const initialize = () => {
  const sessionPath = process.env.WHATSAPP_SESSION_PATH || './whatsapp-session';
  
  const fs = require('fs');
  if (!fs.existsSync(sessionPath)) {
    fs.mkdirSync(sessionPath, { recursive: true });
  }
  
  const chromePath = process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium';
  
  client = new Client({
    authStrategy: new LocalAuth({
      dataPath: sessionPath,
      backup: false
    }),
    puppeteer: {
      headless: true,
      executablePath: chromePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-extensions',
        '--disable-sync',
        '--disable-translate',
        '--metrics-recording-only',
        '--mute-audio',
        '--no-first-run',
        '--safebrowsing-disable-auto-update',
        '--ignore-certificate-errors',
        '--ignore-ssl-errors',
        '--ignore-certificate-errors-spki-list',
        '--user-data-dir=/tmp/chromium-' + Date.now(),
        '--window-size=1920,1080',
        '--remote-debugging-port=9222'
      ]
    }
  });

  client.on('change_state', (state) => {
    console.log('📱 WhatsApp state changed:', state);
  });

  client.on('loading_screen', (percent, message) => {
    console.log(`📱 WhatsApp loading: ${percent}% - ${message}`);
  });

  client.on('auth_failure', (msg) => {
    console.error('❌ Échec authentification WhatsApp:', msg);
    if (global.io) {
      global.io.emit('whatsapp:auth_failure', msg);
    }
  });

  client.on('disconnected', (reason) => {
    console.log('❌ Client WhatsApp déconnecté:', reason);
    isReady = false;
    if (global.io) {
      global.io.emit('whatsapp:disconnected', reason);
    }
  });

  client.on('qr', async (qr) => {
    currentQR = qr;
    console.log('📱 QR Code WhatsApp généré. Scannez avec votre téléphone:');
    
    try {
      const qrImagePath = path.join(__dirname, '../../whatsapp-qr.png');
      await QRCode.toFile(qrImagePath, qr, {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });
      console.log(`✅ QR Code image saved to: ${qrImagePath}`);
      console.log(`📍 You can also view it at: http://localhost:3001/api/whatsapp/qr`);
    } catch (err) {
      console.error('Error generating QR image:', err);
    }
    
    console.log(qr);
    
    if (global.io) {
      const qrDataUrl = await QRCode.toDataURL(qr);
      global.io.emit('whatsapp:qr', qrDataUrl);
    }
  });

  client.on('ready', () => {
    console.log('✅ Client WhatsApp connecté et prêt!');
    isReady = true;
    if (global.io) {
      global.io.emit('whatsapp:ready');
    }
  });

  client.on('authenticated', () => {
    console.log('✅ Authentification WhatsApp réussie');
    if (global.io) {
      global.io.emit('whatsapp:authenticated');
    }
  });

  client.on('message', async (message) => {
    console.log('📩 MESSAGE RECEIVED:', message.from, message.body);
    try {
      await handleIncomingMessage(message);
    } catch (error) {
      console.error('Erreur traitement message:', error);
    }
  });

  client.on('incoming_call', (call) => {
    console.log('📞 Incoming call:', call);
  });

  console.log('🔄 Initialisation du client WhatsApp...');
  client.initialize();
};

const formatCartMessage = (cart) => {
  if (!cart || cart.length === 0) {
    return 'Votre panier est vide.';
  }

  let message = '🛒 Votre commande:\n';
  let total = 0;

  cart.forEach((item) => {
    const name = item.name || item.nom || item.article || 'Article';
    const qty = item.quantity || item.quantite || 1;
    const price = item.price || item.prix || 0;
    const itemTotal = price * qty;
    total += itemTotal;
    message += `- ${qty} ${name} = ${itemTotal} DH\n`;
  });

  message += `\nTotal: ${total} DH\n\nConfirmez? (Oui/Non)`;
  return message;
};

const handleIncomingMessage = async (message) => {
  const from = message.from;
  const body = message.body.trim();
  
  console.log('═══════════════════════════════════════════');
  console.log('📩 INCOMING MESSAGE');
  console.log('═══════════════════════════════════════════');
  console.log('From:', from);
  console.log('Body:', body);
  
  if (global.io) {
    global.io.emit('whatsapp:message', { from, body });
  }

  let customer = await Customer.findOne({ where: { phone: from } });
  if (!customer) {
    customer = await Customer.create({ phone: from });
  }
  
  const sessionSvc = getSessionService();
  let session = await sessionSvc.getActiveSession(from);
  
  console.log('Session:', session ? 'ACTIVE' : 'NONE');
  if (session) {
    console.log('Table:', session.table?.number);
    console.log('Session ID:', session.id);
  }
  console.log('═══════════════════════════════════════════');
  
  const isTableInit = body.toLowerCase().includes('bonjour') && body.toLowerCase().includes('table');
  const tableMatch = body.match(/table\s*(\d+)/i);
  const tableNumber = tableMatch ? parseInt(tableMatch[1]) : null;
  
  if (isTableInit && tableNumber) {
    // END any existing session for this phone BEFORE creating a new one
    // This ensures clean state even if old session wasn't properly closed
    const existingSessions = await Session.findAll({
      where: { phone: from, status: 'active' }
    });
    
    // Also clear ALL in-memory session data in the parser for a fresh start
    const parser = getOrderParser();
    parser.clearAllSessionData();
    
    for (const existingSession of existingSessions) {
      await sessionSvc.endSession(existingSession.id, 'replaced');
      console.log(`🗑️ Ended old session ${existingSession.id} for phone ${from}`);
    }
    
    const table = await Table.findOne({ 
      where: { number: tableNumber, isActive: true },
      include: [{ model: Restaurant, as: 'restaurant' }]
    });
    
    if (table) {
      session = await sessionSvc.createSession(table, customer);
      
      const menuItems = await MenuItem.findAll({
        where: { restaurantId: table.restaurantId, available: true },
        limit: 10
      });
      
      const welcomeMsg = await parser.generateWelcomeMessage(
        table.restaurant.name,
        table.number,
        menuItems
      );
      
      await sendMessage(from, welcomeMsg);
      parser.setSessionData(session.id, { cart: [], state: 'idle', lastMessage: welcomeMsg, phone: from });
      return;
    }
  }
  
  if (!session) {
    await sendMessage(from, "Envoyez 'Bonjour! Je suis prêt à commander à la table X.' pour commencer.");
    return;
  }
  
  await sessionSvc.updateSessionActivity(session.id);
  
  const parser = getOrderParser();
  const sessionData = parser.getSessionData(session.id);
  const currentCart = sessionData?.cart || [];
  const sessionState = sessionData?.state || 'idle';
  const lastAssistantMessage = sessionData?.lastMessage || '';
  
  // Use table from session, not from current message
  const activeTableNumber = session.table?.number || tableNumber;
  
  console.log('═══════════════════════════════════════════');
  console.log('🤖 SENDING TO AI PARSER');
  console.log('═══════════════════════════════════════════');
  console.log('Message:', body);
  console.log('Table (from session):', activeTableNumber);
  console.log('Cart:', JSON.stringify(currentCart));
  console.log('State:', sessionState);
  console.log('Last assistant msg:', lastAssistantMessage);
  console.log('═══════════════════════════════════════════');
  
  const result = await parser.handleMessage(
    body,
    session.id,
    from,
    activeTableNumber,
    currentCart,
    sessionState,
    lastAssistantMessage
  );
  
  console.log('═══════════════════════════════════════════');
  console.log('🤖 AI RESPONSE RECEIVED');
  console.log('═══════════════════════════════════════════');
  console.log('Action:', result.action);
  console.log('Items:', JSON.stringify(result.items));
  console.log('Response:', result.response);
  console.log('═══════════════════════════════════════════');
  
  if (!result) {
    await sendMessage(from, "Désolé, j'ai eu un problème. Pouvez-vous répéter?");
    return;
  }
  
  const action = result.action;
  let responseText = '';
  let updatedCart = currentCart;
  let newState = sessionState;
  
  if (action === 'cancel') {
    updatedCart = [];
    newState = 'idle';
    // Use AI's response if available
    responseText = result.response || '❌ Commande annulée.';
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'confirm') {
    const cart = result.items && result.items.length > 0 ? result.items : currentCart;
    
    if (!cart || cart.length === 0) {
      responseText = 'Votre panier est vide. Ajoutez des articles d\'abord.';
      parser.setSessionData(session.id, { cart: currentCart, state: sessionState, lastMessage: responseText });
      await sendMessage(from, responseText);
      return;
    }
    
    const order = await sessionSvc.createOrderFromAI(session, cart);
    updatedCart = [];
    newState = 'idle';
    responseText = '✅ Commande confirmée. Merci!';
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'add') {
    // The AI returns the COMPLETE updated cart in result.items
    // So we should use it directly, not merge again
    updatedCart = result.items || [];
    newState = 'ordering';
    responseText = formatCartMessage(updatedCart);
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'order') {
    // For 'order' action, merge with existing cart if any
    if (currentCart.length > 0) {
      updatedCart = [...currentCart, ...(result.items || [])];
    } else {
      updatedCart = result.items || [];
    }
    newState = 'ordering';
    responseText = formatCartMessage(updatedCart);
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'order') {
    // The AI returns the complete cart
    updatedCart = result.items || [];
    newState = 'ordering';
    responseText = formatCartMessage(updatedCart);
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'payment') {
    const cart = result.items && result.items.length > 0 ? result.items : currentCart;
    
    if (!cart || cart.length === 0) {
      responseText = 'Votre panier est vide.';
      parser.setSessionData(session.id, { cart: currentCart, state: sessionState, lastMessage: responseText });
      await sendMessage(from, responseText);
      return;
    }
    
    const order = await sessionSvc.createOrderFromAI(session, cart);
    updatedCart = [];
    newState = 'idle';
    
    let receipt = '✅ Paiement reçu!\n\n';
    receipt += '🧾 Reçu:\n';
    let total = 0;
    cart.forEach((item) => {
      const name = item.name || item.nom || item.article || 'Article';
      const qty = item.quantity || item.quantite || 1;
      const price = item.price || item.prix || 0;
      total += price * qty;
      receipt += `- ${qty}x ${name}: ${price * qty} DH\n`;
    });
    receipt += `\nTotal payé: ${total} DH\n`;
    receipt += `Mode: ${result.method === 'cash' ? 'Espèces' : 'Mobile Money'}`;
    
    responseText = receipt;
    parser.setSessionData(session.id, { cart: updatedCart, state: newState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (action === 'clarify') {
    // Use AI's response if available
    responseText = result.response || result.clarification || 'Pouvez-vous préciser?';
    parser.setSessionData(session.id, { cart: currentCart, state: sessionState, lastMessage: responseText });
    await sendMessage(from, responseText);
    return;
  }
  
  if (result.response) {
    responseText = result.response;
    parser.setSessionData(session.id, { cart: currentCart, state: sessionState, lastMessage: responseText });
    await sendMessage(from, responseText);
  } else if (result.clarification) {
    responseText = result.clarification;
    parser.setSessionData(session.id, { cart: currentCart, state: sessionState, lastMessage: responseText });
    await sendMessage(from, responseText);
  }
};

const sendMessage = async (to, content) => {
  if (!client || !isReady) {
    console.error('Client WhatsApp non prêt');
    return;
  }
  
  try {
    await client.sendMessage(to, content);
    console.log(`📤 Message envoyé à ${to}`);
  } catch (error) {
    console.error('Erreur envoi message:', error);
  }
};

const sendOrderStatus = async (phone, orderId, status, message) => {
  const statusMessages = {
    confirmed: '✅ Commande confirmée!',
    preparing: '👨‍🍳 Votre commande est en préparation',
    ready: '🍽️ Votre commande est prête! Le serveur arrive.',
    delivered: '✅ Commande livrée. Bon appétit!',
    cancelled: '❌ Commande annulée.'
  };
  
  const msg = `${statusMessages[status] || status}\n\nNuméro de commande: ${orderId}\n${message || ''}`;
  await sendMessage(phone, msg);
};

const sendReceipt = async (phone, receipt) => {
  await sendMessage(phone, receipt);
};

const getStatus = () => {
  return {
    ready: isReady,
    clientInitialized: client !== null,
    qrAvailable: currentQR !== null
  };
};

const getQR = async () => {
  if (!currentQR) {
    return null;
  }
  return await QRCode.toDataURL(currentQR);
};

module.exports = {
  initialize,
  sendMessage,
  sendOrderStatus,
  sendReceipt,
  getStatus,
  getQR
};
