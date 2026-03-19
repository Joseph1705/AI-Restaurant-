import { useState, useEffect } from 'react';
import { ShoppingBag, DollarSign, Clock, CheckCircle } from 'lucide-react';
import api from '../services/api';

export default function WaiterDashboard() {
  const [stats, setStats] = useState(null);
  const [activeTables, setActiveTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, tablesRes, ordersRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/active-tables'),
        api.get('/orders?status=confirmed,preparing,ready')
      ]);
      setStats(statsRes.data);
      setActiveTables(tablesRes.data);
      setOrders(ordersRes.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentConfirm = async (orderId) => {
    try {
      await api.put(`/orders/${orderId}/payment`, { paymentMethod: 'cash' });
      fetchData();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleDelivery = async (orderId) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: 'delivered' });
      fetchData();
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

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard Serveur</h1>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary">
            <ShoppingBag size={24} />
          </div>
          <div className="stat-info">
            <h4>{stats?.ordersToday || 0}</h4>
            <p>Commandes aujourd'hui</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon warning">
            <DollarSign size={24} />
          </div>
          <div className="stat-info">
            <h4>{stats?.pendingPayments || 0}</h4>
            <p>Paiements en attente</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon success">
            <Clock size={24} />
          </div>
          <div className="stat-info">
            <h4>{activeTables.length}</h4>
            <p>Tables actives</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Commandes en cours</h3>
        </div>

        {orders.length === 0 ? (
          <div className="empty-state">
            <ShoppingBag size={48} />
            <p>Aucune commande en cours</p>
          </div>
        ) : (
          <div>
            {orders.map((order) => (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <div>
                    <span className="order-id">#{order.id.slice(-6)}</span>
                    <span className="order-table"> - Table {order.table?.number || '-'}</span>
                  </div>
                  {getStatusBadge(order.status)}
                </div>

                <div className="order-items">
                  {order.items?.map((item, index) => (
                    <div key={index} className="order-item">
                      <span>{item.quantity}x {item.menuItem?.name}</span>
                      <span>{item.subtotal} DH</span>
                    </div>
                  ))}
                </div>

                <div className="order-total">
                  <span>Total</span>
                  <span>{order.total} DH</span>
                </div>

                <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
                  {order.paymentStatus === 'pending' && order.paymentMethod === 'cash' && (
                    <button 
                      className="btn btn-success btn-sm"
                      onClick={() => handlePaymentConfirm(order.id)}
                    >
                      <CheckCircle size={16} /> Confirmer paiement
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button 
                      className="btn btn-primary btn-sm"
                      onClick={() => handleDelivery(order.id)}
                    >
                      <CheckCircle size={16} /> Marquer livré
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
