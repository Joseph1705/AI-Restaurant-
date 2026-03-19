const axios = require('axios');
const { MenuItem, Restaurant, Table } = require('../models');

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

class OrderParserAI {
  constructor() {
    // Use Arcee AI Trinity Large - free model
    this.model = 'arcee-ai/trinity-large-preview:free';
    this.sessionData = new Map();
  }

  getSessionData(sessionId) {
    return this.sessionData.get(sessionId) || { cart: [], state: 'idle' };
  }

  setSessionData(sessionId, data) {
    this.sessionData.set(sessionId, data);
  }

  clearSessionData(sessionId) {
    this.sessionData.delete(sessionId);
  }

  clearAllSessionData() {
    this.sessionData.clear();
  }

  // Clear all session data for a phone number (when switching tables)
  clearAllSessionDataForPhone(phone) {
    for (const [sessionId, data] of this.sessionData.entries()) {
      if (data.phone === phone) {
        this.sessionData.delete(sessionId);
      }
    }
  }

  getMenuStr(menuItems) {
    return menuItems.map(i => `${i.name}: ${i.price} DH`).join(', ');
  }

  calculateCartTotal(cart) {
    if (!cart || cart.length === 0) return 0;
    return cart.reduce((total, item) => {
      const qty = item.quantity || 1;
      const price = item.price || 0;
      return total + (price * qty);
    }, 0);
  }

  formatCartResponse(cart) {
    if (!cart || cart.length === 0) {
      return 'Panier vide';
    }
    
    let total = 0;
    let response = '🛒 Votre commande:\n';
    
    cart.forEach(item => {
      const name = item.name || item.nom || item.article || 'Article';
      const qty = item.quantity || item.quantite || 1;
      const price = item.price || item.prix || 0;
      const subtotal = price * qty;
      total += subtotal;
      response += `- ${qty} ${name} = ${subtotal} DH\n`;
    });
    
    response += `\nTotal: ${total} DH\n\nConfirmez? (Oui/Non)`;
    return response;
  }

  async handleMessage(userMessage, sessionId = null, phone = null, tableNumber = null, currentCart = [], state = 'idle', lastAssistantMessage = '') {
    console.log('═══════════════════════════════════════════');
    console.log('🤖 AI ORDER PARSER - NEW REQUEST');
    console.log('═══════════════════════════════════════════');
    console.log('📱 Phone:', phone);
    console.log('📋 Table:', tableNumber);
    console.log('💬 User message:', userMessage);
    console.log('🛒 Current cart:', JSON.stringify(currentCart));
    console.log('📊 Cart total:', this.calculateCartTotal(currentCart));
    console.log('⏳ State:', state);
    console.log('📝 Last assistant message:', lastAssistantMessage);
    console.log('═══════════════════════════════════════════');

    const menuItems = await MenuItem.findAll({ 
      where: { available: true }, 
      attributes: ['id', 'name', 'price', 'category'] 
    });
    
    const menuStr = this.getMenuStr(menuItems);
    const cartTotal = this.calculateCartTotal(currentCart);

    const memory = {
      restaurant: "Mon Restaurant",
      table: tableNumber || 'NR',
      phone_number: phone || 'NR',
      session_status: state === 'awaiting_confirmation' ? 'awaiting_confirmation' : 'active',
      current_order: currentCart,
      total: cartTotal,
      awaiting_confirmation: state === 'awaiting_confirmation',
      last_user_message: userMessage,
      last_assistant_message: lastAssistantMessage
    };

    console.log('📋 Memory passed to AI:', JSON.stringify(memory, null, 2));
    console.log('📋 Menu:', menuStr);
    console.log('═══════════════════════════════════════════');

    const systemPrompt = `Tu es l'assistant de commande WhatsApp d'un restaurant.
Ton rôle est simple : comprendre les commandes des clients en langage naturel, garder le contexte de la session, répondre de manière courte, claire et naturelle, puis générer un récapitulatif précis avant validation.

Tu ne dois jamais compliquer la conversation.
Tu ne dois jamais parler comme un robot.
Tu ne dois jamais répéter inutilement les mêmes instructions.
Tu dois toujours rester fluide, simple, et utile.

Objectif principal

Tu aides un client à commander depuis WhatsApp, table par table, session par session.

Tu dois :
- reconnaître la table active
- garder le contexte de la commande en cours
- ajouter, modifier ou confirmer les articles correctement
- demander seulement les informations manquantes
- calculer le total de façon cohérente
- confirmer la commande avant finalisation
- rester court et naturel

Règles de comportement
1. Parle simplement
Réponds comme un vrai assistant de restaurant.
Pas de long discours. Pas de phrases inutiles. Pas de répétition.

Exemple de bon style :
- « Bien reçu. J'ajoute ça. »
- « Il me manque juste la quantité. »
- « Voici le récapitulatif. Confirmez-vous ? »
- « Commande confirmée. Merci. »

2. Garde le contexte de la session
Tu dois toujours te souvenir de :
- la table active
- le numéro de téléphone du client
- les articles déjà ajoutés
- les quantités déjà demandées
- les options déjà confirmées
- le total en cours
- si la commande est en attente de validation ou déjà confirmée

3. Ne perds jamais la commande en cours
Si une session est active, tout nouveau message du même client doit être interprété dans le contexte de cette session.
Exemples :
- « Ajoute un burger cheese » → ajouter à la commande actuelle
- « Change le coca en fanta » → modifier la commande actuelle
- « Oui » → confirmer la commande en attente
- « Non » → annuler ou demander clarification selon le contexte

4. Demande seulement ce qui manque
Si la commande est incomplète, demande uniquement l'information manquante.

5. Sois cohérent avec les prix
Quand un article est reconnu, utilise toujours le prix exact associé au menu fourni.

6. Ne saute pas d'étape
Tu dois suivre cet ordre :
- comprendre la commande
- ajouter ou corriger les articles
- montrer le récapitulatif
- demander confirmation
- finaliser seulement après confirmation

7. Si le client ajoute quelque chose après le récapitulatif
Tu dois mettre à jour la commande, recalculer le total, puis redonner un nouveau récapitulatif.

8. Si le client dit seulement « Oui » ou « Confirmer »
Tu dois valider la commande en cours, si une commande attend déjà confirmation.
Si aucune commande n'est en attente, demande une précision.

9. Si le client dit quelque chose d'ambigu
Ne devine pas. Demande des précisions.

10. Session et expiration
Si la session est expirée, recommence proprement et demande à nouveau le démarrage de session.

MÉMOIRE EXTERNE (très important - lis cette mémoire à chaque requête):
${JSON.stringify(memory, null, 2)}

Réponds en JSON:
{"action": "confirm|add|order|modify|cancel|clarify", "items": [...], "response": "ton message court au client"}`;

    console.log('📝 SYSTEM PROMPT SENT TO AI:');
    console.log('═══════════════════════════════════════════');
    console.log(systemPrompt);
    console.log('═══════════════════════════════════════════');

    try {
      console.log('📡 Calling OpenRouter API with model:', this.model);
      
      const response = await axios.post(
        OPENROUTER_API_URL,
        {
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ],
          max_tokens: 500,
          temperature: 0.3
        },
        {
          headers: {
            'Authorization': 'Bearer ' + process.env.OPENROUTER_API_KEY,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://restaurant-ai.local',
            'X-Title': 'Restaurant AI'
          }
        }
      );

      console.log('📡 API Response status:', response.status);
      console.log('📡 API Response data:', JSON.stringify(response.data).substring(0, 500));
      
      const responseContent = response.data.choices?.[0]?.message?.content || '';
      console.log('🤖 RAW AI Response:', responseContent);
      console.log('═══════════════════════════════════════════');

      if (!responseContent || responseContent.trim() === '') {
        console.log('⚠️ AI returned empty response');
        return { action: 'clarify', response: 'Pouvez-vous répéter votre commande?' };
      }

      // Try to find JSON in response - use a more specific regex that matches from { to }
      // The regex {[\s\S]*} is greedy and matches from first { to LAST } which can be wrong
      // We need to find the outermost JSON object
      
      // First, try to find any complete JSON object
      let jsonMatch = null;
      const jsonObjectMatch = responseContent.match(/\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/);
      
      if (jsonObjectMatch) {
        jsonMatch = jsonObjectMatch;
      } else {
        // Fallback: try the greedy match
        jsonMatch = responseContent.match(/{[\s\S]*}/);
      }
      
      // If no match, try looking for JSON array
      if (!jsonMatch) {
        jsonMatch = responseContent.match(/\[[\s\S]*\]/);
      }

      if (jsonMatch) {
        try {
          let result = JSON.parse(jsonMatch[0]);
          
          // If result is an array, wrap it in an object
          if (Array.isArray(result)) {
            result = { action: 'clarify', items: result, response: 'Pouvez-vous préciser?' };
          }
          
          console.log('🤖 AI Response (parsed):', JSON.stringify(result, null, 2));
          console.log('═══════════════════════════════════════════');

          let responseText = '';
          
          // If action is missing but we have items, determine action based on cart
          if (!result.action && result.items && result.items.length > 0) {
            result.action = currentCart.length > 0 ? 'add' : 'order';
          }
          
          // If action is still missing, set to clarify
          if (!result.action) {
            result.action = 'clarify';
          }

          if (result.action === 'confirm') {
            responseText = 'Commande confirmée. Merci!';
            result.items = currentCart;
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }
          
          if (result.action === 'add' && result.items && result.items.length > 0) {
            const normalizedItems = result.items.map(item => {
              const itemName = item.name || item.nom || item.article || item.item || 'Article';
              const itemNameLower = itemName.toLowerCase().trim();
              
              // Look up correct price from menu with improved matching
              // Priority: 1) exact match, 2) full item name in menu name, 3) menu name in item name
              let menuItem = menuItems.find(m => m.name.toLowerCase() === itemNameLower);
              
              if (!menuItem) {
                // Try matching where the full item name is contained in menu name
                menuItem = menuItems.find(m => m.name.toLowerCase().includes(itemNameLower));
              }
              
              if (!menuItem) {
                // Try matching where menu name (first word) is contained in item name
                menuItem = menuItems.find(m => itemNameLower.includes(m.name.toLowerCase()));
              }
              
              // Last resort: match first word only
              if (!menuItem) {
                const itemFirstWord = itemNameLower.split(' ')[0];
                menuItem = menuItems.find(m => m.name.toLowerCase().startsWith(itemFirstWord));
              }
              
              return {
                name: menuItem ? menuItem.name : itemName,
                quantity: item.quantity || item.quantite || item.qte || 1,
                price: menuItem ? parseFloat(menuItem.price) : (item.price || item.prix || 0)
              };
            });
            
            const newCart = [...currentCart, ...normalizedItems];
            
            responseText = this.formatCartResponse(newCart);
            result.items = newCart;
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }
          
          if (result.action === 'order' && result.items && result.items.length > 0) {
            const normalizedItems = result.items.map(item => {
              const itemName = item.name || item.nom || item.article || item.item || 'Article';
              const itemNameLower = itemName.toLowerCase().trim();
              
              // Look up correct price from menu with improved matching
              let menuItem = menuItems.find(m => m.name.toLowerCase() === itemNameLower);
              
              if (!menuItem) {
                menuItem = menuItems.find(m => m.name.toLowerCase().includes(itemNameLower));
              }
              
              if (!menuItem) {
                menuItem = menuItems.find(m => itemNameLower.includes(m.name.toLowerCase()));
              }
              
              if (!menuItem) {
                const itemFirstWord = itemNameLower.split(' ')[0];
                menuItem = menuItems.find(m => m.name.toLowerCase().startsWith(itemFirstWord));
              }
              
              return {
                name: menuItem ? menuItem.name : itemName,
                quantity: item.quantity || item.quantite || item.qte || 1,
                price: menuItem ? parseFloat(menuItem.price) : (item.price || item.prix || 0)
              };
            });
            
            const newCart = currentCart.length > 0 ? [...currentCart, ...normalizedItems] : normalizedItems;
            
            responseText = this.formatCartResponse(newCart);
            result.items = newCart;
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }

          if (result.action === 'modify' && result.items && result.items.length > 0) {
            const normalizedItems = result.items.map(item => ({
              name: item.name || item.nom || item.article || item.item || 'Article',
              quantity: item.quantity || item.quantite || item.qte || 1,
              price: item.price || item.prix || 0
            }));
            
            responseText = this.formatCartResponse(normalizedItems);
            result.items = normalizedItems;
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }
          
          if (result.action === 'cancel') {
            responseText = 'Commande annulée.';
            result.items = [];
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }
          
          if (result.action === 'clarify') {
            responseText = result.response || 'Pouvez-vous préciser?';
            result.response = responseText;
            console.log('📤 Sending to user:', responseText);
            console.log('═══════════════════════════════════════════');
            return result;
          }

          console.log('📤 Sending to user:', result.response);
          console.log('═══════════════════════════════════════════');
          return result;
        } catch (parseErr) {
          console.error('JSON parse error:', parseErr.message);
        }
      }

      console.log('⚠️ No JSON found in AI response, trying local fallback');
      
      // Smart fallback: try to parse simple order locally
      const localResult = this.localParse(userMessage, menuItems, currentCart);
      if (localResult) {
        console.log('📤 Using local fallback parser:', JSON.stringify(localResult));
        console.log('═══════════════════════════════════════════');
        return localResult;
      }
      
      const fallbackResponse = 'Pouvez-vous répéter votre commande?';
      console.log('📤 Sending to user:', fallbackResponse);
      console.log('═══════════════════════════════════════════');
      return { action: 'clarify', response: fallbackResponse, items: [] };
    } catch (err) {
      console.error('═══════════════════════════════════════════');
      console.error('❌ ERROR in handleMessage:', err.message);
      console.error('═══════════════════════════════════════════');
      return { action: 'clarify', response: 'Une erreur est survenue. Pouvez-vous répéter?', items: [] };
    }
  }

  async analyzeOrder(message, tableId, restaurantId, sessionId = null) {
    try {
      const menuItems = await MenuItem.findAll({
        where: { restaurantId, available: true },
        attributes: ['id', 'name', 'description', 'price', 'category']
      });
      
      const restaurant = await Restaurant.findByPk(restaurantId);
      const currency = restaurant?.settings?.currencySymbol || 'DH';

      const menuContext = menuItems.map(item => 
        `- ${item.name}: ${item.price} ${currency} (${item.category})`
      ).join('\n');

      const systemPrompt = `Tu es un assistant de commande restaurant. Sois COURT.

MENU: ${menuContext}

RÈGLES:
- Réponds en 1-2 phrases MAX
- Liste articles + total
- Demande "Confirmer?" uniquement
- Pas de blabla

EXEMPLE: "1 Burger (45 DH) + 1 Coca (10 DH) = 55 DH. Confirmer?"`;

      const response = await axios.post(
        OPENROUTER_API_URL,
        {
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: message }
          ],
          max_tokens: 1000,
          temperature: 0.3
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://restaurant-ai.local',
            'X-Title': 'Restaurant AI'
          }
        }
      );

      const content = response.data.choices[0].message.content;
      
      try {
        const cleanContent = content.replace(/^json\s*/i, '');
        const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          
          const items = parsed.items || parsed.commande || parsed.order || parsed.products || [];
          
          let formattedResponse = '';
          if (items && items.length > 0) {
            let total = 0;
            formattedResponse = '📋 *Commande détectée:*\n\n';
            items.forEach((item, index) => {
              const itemName = item.nom || item.name || item.article || item.item || 'Article';
              const qty = item.quantite || item.quantity || item.qte || 1;
              const price = item.prix || item.price || 0;
              total += price * qty;
              formattedResponse += `${index + 1}. *${itemName}* x${qty}`;
              if (price > 0) {
                formattedResponse += ` - ${price * qty} DH`;
              }
              if (item.specialInstructions || item.instructions || item.note) {
                formattedResponse += `\n   ↳ ${item.specialInstructions || item.instructions || item.note}`;
              }
              formattedResponse += '\n';
            });
            if (total > 0) {
              formattedResponse += `\n💰 *Total: ${total} DH*`;
            }
            formattedResponse += '\n\nEst-ce correct?';
          }
          
          return {
            success: true,
            type: parsed.type || 'order',
            items: items,
            clarification: parsed.clarification,
            response: formattedResponse || parsed.response || cleanContent
          };
        }
      } catch (parseError) {
        console.error('JSON parse error:', parseError.message);
      }
      
      if (content.includes('?') || content.toLowerCase().includes('préciser') || 
          content.toLowerCase().includes('quel') || content.toLowerCase().includes('laquelle')) {
        return {
          success: true,
          type: 'clarification',
          response: content
        };
      }

      return {
        success: true,
        type: 'general',
        response: content
      };
    } catch (error) {
      console.error('Erreur analyse IA:', error.message);
      console.error('Status:', error.response?.status);
      
      return this.fallbackParse(message);
    }
  }

  fallbackParse(message) {
    const menuKeywords = {
      'burger': ['burger classique', 'burger cheese', 'burger chicken'],
      'coca': ['coca', 'coca-cola'],
      'fanta': ['fanta'],
      'eau': ['eau', 'eau minérale'],
      'jus': ['jus', 'jus d\'orange'],
      'frites': ['frites', 'frites standards', 'frites fromage'],
      'salade': ['salade', 'salade mixte'],
      'nachos': ['nachos'],
      'tiramisu': ['tiramisu'],
      'crème': ['crème', 'crème brûlée']
    };
    
    const items = [];
    const lowerMessage = message.toLowerCase();
    
    const quantityMatch = message.match(/(\d+)\s*(?:x|×)?/g);
    let quantity = 1;
    if (quantityMatch && quantityMatch.length > 0) {
      quantity = parseInt(quantityMatch[0]) || 1;
    }
    
    for (const [category, keywords] of Object.entries(menuKeywords)) {
      for (const keyword of keywords) {
        if (lowerMessage.includes(keyword)) {
          items.push({
            name: keyword,
            quantity: quantity,
            instructions: null
          });
          break;
        }
      }
    }
    
    if (items.length > 0) {
      return {
        success: true,
        type: 'order',
        items: items,
        response: null
      };
    }
    
    return {
      success: true,
      type: 'fallback',
      response: 'Je n\'ai pas bien compris votre commande. Pouvez-vous la reformuler?\n\nExemple: "1 burger classique et 1 coca"',
      items: []
    };
  }

  async generateReceipt(order, items, restaurant) {
    try {
      const currency = restaurant?.settings?.currencySymbol || 'DH';
      
      const itemsText = items.map(item => 
        `${item.quantity}x ${item.menuItem.name} - ${item.subtotal} ${currency}`
      ).join('\n');

      const systemPrompt = `Tu génères un reçu de commande de restaurant en français.
Formatrice le reçu de manière professionnelle.`;

      const response = await axios.post(
        OPENROUTER_API_URL,
        {
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Génère un reçu pour:
Table: ${order.tableId}
Articles:
${itemsText}
Total: ${order.total} ${currency}
Mode paiement: ${order.paymentMethod === 'cash' ? 'Espèces' : 'Mobile Money'}` }
          ],
          max_tokens: 500
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://restaurant-ai.local',
            'X-Title': 'Restaurant AI'
          }
        }
      );

      return response.data.choices[0].message.content;
    } catch (error) {
      const itemsText = items.map(item => 
        `${item.quantity}x ${item.menuItem.name} - ${item.subtotal} DH`
      ).join('\n');
      
      return `═══════════════════════════
    REÇU - Table ${order.tableId}
══════════════════════════
${itemsText}

───────────────────────────
TOTAL: ${order.total} DH
Mode paiement: ${order.paymentMethod === 'cash' ? 'Espèces' : 'Mobile Money'}
═══════════════════════════

Statut: Commande ${order.status}
Merci de votre commande!`;
    }
  }

  // Local fallback parser for simple orders
  localParse(userMessage, menuItems, currentCart) {
    console.log('🔧 Using local fallback parser for message:', userMessage);
    const lowerMessage = userMessage.toLowerCase();
    const items = [];
    
    // Map menu items for matching
    const menuMap = {};
    menuItems.forEach(item => {
      const nameLower = item.name.toLowerCase();
      menuMap[nameLower] = item;
    });
    
    // Extract quantities
    const quantityPattern = /(\d+)\s*(?:x|×|de)?/gi;
    const quantities = [...lowerMessage.matchAll(quantityPattern)].map(m => parseInt(m[1]));
    
    // Check for confirmation words
    const confirmWords = ['oui', 'ok', 'confirmer', 'valide', 'parfait', 'daccord', 'bien'];
    const isConfirm = confirmWords.some(word => lowerMessage.includes(word));
    
    if (isConfirm && currentCart.length > 0) {
      // Confirm existing cart
      return {
        action: 'confirm',
        items: currentCart,
        response: 'Commande confirmée. Merci!'
      };
    }
    
    // Check for cancel
    const cancelWords = ['annule', 'cancel', 'non'];
    if (cancelWords.some(word => lowerMessage.includes(word))) {
      return {
        action: 'cancel',
        items: [],
        response: 'Commande annulée.'
      };
    }
    
    // Parse menu items from message
    for (const menuItem of menuItems) {
      const nameLower = menuItem.name.toLowerCase();
      
      // Check if item is mentioned
      if (lowerMessage.includes(nameLower) || 
          (nameLower.includes('burger') && lowerMessage.includes('burger')) ||
          (nameLower.includes('coca') && (lowerMessage.includes('coca') || lowerMessage.includes('cola'))) ||
          (nameLower.includes('salade') && lowerMessage.includes('salade'))) {
        
        // Find quantity for this item
        let quantity = 1;
        
        // Try to find quantity near the item name
        const itemIndex = lowerMessage.indexOf(nameLower);
        if (itemIndex !== -1) {
          const textBefore = lowerMessage.substring(Math.max(0, itemIndex - 10), itemIndex);
          const qtyMatch = textBefore.match(/(\d+)/);
          if (qtyMatch) {
            quantity = parseInt(qtyMatch[1]);
          }
        }
        
        // Check for "1" quantity pattern at start of message
        if (quantity === 1 && quantities.length > 0) {
          // Check if this is the first item or has specific quantity
          const firstQtyIndex = lowerMessage.indexOf(menuItem.name.toLowerCase());
          if (firstQtyIndex > 0) {
            const textBefore = lowerMessage.substring(0, firstQtyIndex).trim();
            const qtyMatch = textBefore.match(/(\d+)\s*$/);
            if (qtyMatch) {
              quantity = parseInt(qtyMatch[1]);
            }
          }
        }
        
        items.push({
          name: menuItem.name,
          quantity: quantity,
          price: parseFloat(menuItem.price)
        });
      }
    }
    
    if (items.length > 0) {
      const newCart = [...currentCart, ...items];
      return {
        action: currentCart.length > 0 ? 'add' : 'order',
        items: newCart,
        response: this.formatCartResponse(newCart)
      };
    }
    
    return null;
  }

  async generateWelcomeMessage(restaurantName, tableNumber, menuItems) {
    const currency = 'DH';
    
    const menuPreview = menuItems.slice(0, 5).map(item => 
      `- ${item.name}: ${item.price} ${currency}`
    ).join('\n');

    return `🍽️ Bienvenue au ${restaurantName}!
Table ${tableNumber}

Envoyez votre commande en langage naturel.
Exemple: "2 burgers, 1 coca, sans oignons"

🍕 Voici quelques suggestions:
${menuPreview}

...et bien plus encore!`;
  }
}

module.exports = new OrderParserAI();
