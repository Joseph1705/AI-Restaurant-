import { useState, useEffect } from 'react';
import { ChefHat, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../services/api';

export default function KitchenDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 15000); // Refresh every 15s
    return () => clearInterval(interval);
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await api.get('/dashboard/kitchen-queue');
      setOrders(response.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: newStatus });
      fetchOrders();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'En attente',
      confirmed: 'Confirmée',
      preparing: 'En préparation',
      ready: 'Prête',
      delivered: 'Livrée'
    };
    return <span className={`badge badge-${status}`}>{badges[status] || status}</span>;
  };

  const groupedOrders = orders.reduce((acc, order) => {
    const status = order.status;
    if (!acc[status]) acc[status] = [];
    acc[status].push(order);
    return acc;
  }, {});

  const statusOrder = ['confirmed', 'preparing', 'ready'];

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard Cuisine</h1>
      </div>

      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-icon warning">
            <AlertCircle size={24} />
          </div>
          <div className="stat-info">
            <h4>{groupedOrders['confirmed']?.length || 0}</h4>
            <p>À préparer</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon primary">
            <ChefHat size={24} />
          </div>
          <div className="stat-info">
            <h4>{groupedOrders['preparing']?.length || 0}</h4>
            <p>En cours</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon success">
            <CheckCircle size={24} />
          </div>
          <div className="stat-info">
            <h4>{groupedOrders['ready']?.length || 0}</h4>
            <p>Prêtes</p>
          </div>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <ChefHat size={64} />
            <p>Aucune commande à préparer</p>
          </div>
        </div>
      ) : (
        <div className="grid-3">
          {statusOrder.map((status) => (
            <div key={status} className="card">
              <div className="card-header">
                <h3>
                  {status === 'confirmed' && '📋 À préparer'}
                  {status === 'preparing' && '👨‍🍳 En préparation'}
                  {status === 'ready' && '🍽️ Prêtes'}
                </h3>
              </div>

              {(!groupedOrders[status] || groupedOrders[status].length === 0) ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-light)' }}>
                  Aucune commande
                </div>
              ) : (
                <div>
                  {groupedOrders[status].map((order) => (
                    <div key={order.id} className="order-card" style={{ marginBottom: '12px' }}>
                      <div className="order-header">
                        <span className="order-id">#{order.id.slice(-6)}</span>
                        <span className="order-table">Table {order.table?.number}</span>
                      </div>

                      <div style={{ marginBottom: '8px' }}>
                        {order.items?.map((item, index) => (
                          <div key={index} style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between',
                            padding: '4px 0',
                            fontSize: '13px'
                          }}>
                            <span>{item.quantity}x {item.menuItem?.name}</span>
                            {item.specialInstructions && (
                              <span style={{ color: 'var(--warning)' }}>
                                ({item.specialInstructions})
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      {order.notes && (
                        <div style={{ 
                          padding: '8px', 
                          background: '#FFF3CD', 
                          borderRadius: '4px',
                          fontSize: '12px',
                          marginBottom: '8px'
                        }}>
                          📝 {order.notes}
                        </div>
                      )}

                      <div style={{ 
                        display: 'flex', 
                        gap: '8px', 
                        marginTop: '12px',
                        fontSize: '12px',
                        color: 'var(--text-light)'
                      }}>
                        <Clock size={14} />
                        {new Date(order.createdAt).toLocaleTimeString('fr-FR', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </div>

                      <div style={{ marginTop: '12px' }}>
                        {status === 'confirmed' && (
                          <button 
                            className="btn btn-primary btn-sm" 
                            style={{ width: '100%' }}
                            onClick={() => handleStatusChange(order.id, 'preparing')}
                          >
                            Commencer la préparation
                          </button>
                        )}
                        {status === 'preparing' && (
                          <button 
                            className="btn btn-success btn-sm" 
                            style={{ width: '100%' }}
                            onClick={() => handleStatusChange(order.id, 'ready')}
                          >
                            Marquer comme prête
                          </button>
                        )}
                        {status === 'ready' && (
                          <div style={{ 
                            textAlign: 'center', 
                            color: 'var(--success)',
                            fontWeight: '500'
                          }}>
                            En attente de livraison
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
