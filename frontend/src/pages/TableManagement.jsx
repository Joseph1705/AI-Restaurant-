import { useState, useEffect } from 'react';
import { Plus, QrCode, Edit, Trash2, Download } from 'lucide-react';
import api from '../services/api';

export default function TableManagement() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [selectedQR, setSelectedQR] = useState(null);
  const [formData, setFormData] = useState({
    number: '',
    capacity: 4
  });

  useEffect(() => {
    fetchTables();
  }, []);

  const fetchTables = async () => {
    try {
      const response = await api.get('/tables');
      setTables(response.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingTable) {
        await api.put(`/tables/${editingTable.id}`, formData);
      } else {
        await api.post('/tables', formData);
      }
      fetchTables();
      closeModal();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette table?')) return;
    try {
      await api.delete(`/tables/${id}`);
      fetchTables();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleToggleActive = async (table) => {
    try {
      await api.put(`/tables/${table.id}`, { isActive: !table.isActive });
      fetchTables();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const showQR = async (table) => {
    try {
      const response = await api.get(`/tables/${table.id}/qr`);
      setSelectedQR(response.data);
      setShowQRModal(true);
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const openEditModal = (table) => {
    setEditingTable(table);
    setFormData({
      number: table.number,
      capacity: table.capacity
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingTable(null);
    setFormData({ number: '', capacity: 4 });
  };

  const downloadQR = (table) => {
    showQR(table);
  };

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Gestion des Tables</h1>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={18} /> Ajouter une table
          </button>
        </div>
      </div>

      <div className="tables-grid">
        {tables.map((table) => (
          <div key={table.id} className={`table-card ${table.isActive ? 'active' : ''}`}>
            <div className="table-card number">{table.number}</div>
            <div className="table-card status">
              {table.isActive ? '🟢 Active' : '🔴 Inactive'}
            </div>
            <div style={{ marginTop: '12px', display: 'flex', gap: '8px', justifyContent: 'center' }}>
              <button className="btn btn-sm btn-outline" onClick={() => showQR(table)}>
                <QrCode size={16} />
              </button>
              <button className="btn btn-sm btn-outline" onClick={() => openEditModal(table)}>
                <Edit size={16} />
              </button>
              <button className="btn btn-sm btn-outline" onClick={() => handleDelete(table.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingTable ? 'Modifier la table' : 'Nouvelle table'}</h2>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Numéro de table</label>
                <input
                  type="number"
                  className="form-input"
                  value={formData.number}
                  onChange={(e) => setFormData({ ...formData, number: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Capacité</label>
                <input
                  type="number"
                  className="form-input"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  required
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingTable ? 'Modifier' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showQRModal && selectedQR && (
        <div className="modal-overlay" onClick={() => setShowQRModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>QR Code - Table {selectedQR.tableNumber}</h2>
            </div>
            <div className="qr-display">
              <img src={selectedQR.qrCode} alt={`QR Table ${selectedQR.tableNumber}`} />
              <a 
                href={selectedQR.whatsappUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="qr-link"
              >
                Ouvrir WhatsApp
              </a>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setShowQRModal(false)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
