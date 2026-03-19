import { useState, useEffect } from 'react';
import { ShoppingBag, DollarSign, Users, ChefHat } from 'lucide-react';
import api from '../services/api';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, ordersRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/recent-orders?limit=5')
      ]);
      setStats(statsRes.data);
      setRecentOrders(ordersRes.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'En attente',
      confirmed: 'Confirmée',
      preparing: 'En préparation',
      ready: 'Prête',
      delivered: 'Livrée',
      cancelled: 'Annulée'
    };
    return <span className={`badge badge-${status}`}>{badges[status] || status}</span>;
  };

  const getPaymentBadge = (status) => {
    return <span className={`badge badge-${status}`}>{status === 'paid' ? 'Payé' : 'En attente'}</span>;
  };

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard Administrateur</h1>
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
          <div className="stat-icon success">
            <DollarSign size={24} />
          </div>
          <div className="stat-info">
            <h4>{stats?.revenueToday?.toFixed(2) || 0} DH</h4>
            <p>Revenus aujourd'hui</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon warning">
            <Users size={24} />
          </div>
          <div className="stat-info">
            <h4>{stats?.activeSessions || 0} / {stats?.totalTables || 0}</h4>
            <p>Tables actives</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon danger">
            <ChefHat size={24} />
          </div>
          <div className="stat-info">
            <h4>{stats?.inPreparation || 0}</h4>
            <p>En préparation</p>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Commandes récentes</h3>
          </div>
          
          {recentOrders.length === 0 ? (
            <div className="empty-state">
              <ShoppingBag size={48} />
              <p>Aucune commande</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Table</th>
                    <th>Total</th>
                    <th>Statut</th>
                    <th>Paiement</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>#{order.id.slice(-6)}</td>
                      <td>Table {order.table?.number || '-'}</td>
                      <td>{order.total} DH</td>
                      <td>{getStatusBadge(order.status)}</td>
                      <td>{getPaymentBadge(order.paymentStatus)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Paiements en attente</h3>
          </div>
          
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-light)' }}>
            {stats?.pendingPayments || 0} paiement(s) en attente
          </div>
        </div>
      </div>
    </div>
  );
}
