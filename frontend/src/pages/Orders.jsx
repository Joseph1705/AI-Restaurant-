import { useState, useEffect } from 'react';
import { Filter, Download } from 'lucide-react';
import api from '../services/api';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchOrders();
  }, [filter]);

  const fetchOrders = async () => {
    try {
      const params = filter !== 'all' ? { status: filter } : {};
      const response = await api.get('/orders', { params });
      setOrders(response.data);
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

  const generateReceipt = async (orderId) => {
    try {
      const response = await api.get(`/orders/${orderId}/receipt`);
      alert(response.data.receipt);
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const statusOptions = [
    { value: 'all', label: 'Tous' },
    { value: 'pending', label: 'En attente' },
    { value: 'confirmed', label: 'Confirmée' },
    { value: 'preparing', label: 'En préparation' },
    { value: 'ready', label: 'Prête' },
    { value: 'delivered', label: 'Livrée' },
    { value: 'cancelled', label: 'Annulée' }
  ];

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Commandes</h1>
      </div>

      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <Filter size={18} />
          <select
            className="form-select"
            style={{ width: '200px' }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card">
        {orders.length === 0 ? (
          <div className="empty-state">
            <p>Aucune commande trouvée</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Table</th>
                  <th>Articles</th>
                  <th>Total</th>
                  <th>Paiement</th>
                  <th>Statut</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>#{order.id.slice(-6)}</td>
                    <td>Table {order.table?.number || '-'}</td>
                    <td>
                      {order.items?.map((item, i) => (
                        <div key={i} style={{ fontSize: '13px' }}>
                          {item.quantity}x {item.menuItem?.name}
                        </div>
                      ))}
                    </td>
                    <td>{order.total} DH</td>
                    <td>
                      <div>{getPaymentBadge(order.paymentStatus)}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-light)' }}>
                        {order.paymentMethod === 'cash' ? 'Espèces' : 'Mobile Money'}
                      </div>
                    </td>
                    <td>{getStatusBadge(order.status)}</td>
                    <td>
                      {new Date(order.createdAt).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td>
                      <button 
                        className="btn btn-sm btn-outline"
                        onClick={() => generateReceipt(order.id)}
                        title="Générer reçu"
                      >
                        <Download size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
