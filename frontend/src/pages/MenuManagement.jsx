import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import api from '../services/api';

export default function MenuManagement() {
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: ''
  });

  useEffect(() => {
    fetchMenu();
  }, []);

  const fetchMenu = async () => {
    try {
      const [menuRes, catRes] = await Promise.all([
        api.get('/menu'),
        api.get('/menu/categories')
      ]);
      setMenuItems(menuRes.data);
      setCategories(catRes.data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { ...formData, price: parseFloat(formData.price) };
      if (editingItem) {
        await api.put(`/menu/${editingItem.id}`, data);
      } else {
        await api.post('/menu', data);
      }
      fetchMenu();
      closeModal();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet article?')) return;
    try {
      await api.delete(`/menu/${id}`);
      fetchMenu();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const handleToggleAvailability = async (item) => {
    try {
      await api.put(`/menu/${item.id}/availability`, { available: !item.available });
      fetchMenu();
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || '',
      price: item.price,
      category: item.category || ''
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setFormData({ name: '', description: '', price: '', category: '' });
  };

  const groupedItems = menuItems.reduce((acc, item) => {
    const cat = item.category || 'Non catégorisé';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Gestion du Menu</h1>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={18} /> Ajouter un article
          </button>
        </div>
      </div>

      {Object.keys(groupedItems).map((category) => (
        <div key={category} className="card" style={{ marginBottom: '20px' }}>
          <div className="card-header">
            <h3>{category}</h3>
          </div>
          <div className="menu-grid">
            {groupedItems[category].map((item) => (
              <div key={item.id} className="menu-item-card">
                <div className="menu-item-image">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span>Pas d'image</span>
                  )}
                </div>
                <div className="menu-item-content">
                  <h4>{item.name}</h4>
                  <p>{item.description}</p>
                  <div className="menu-item-footer">
                    <span className="menu-item-price">{item.price} DH</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button 
                        className="btn btn-sm btn-outline"
                        onClick={() => handleToggleAvailability(item)}
                        title={item.available ? 'Rendre indisponible' : 'Rendre disponible'}
                      >
                        {item.available ? <ToggleRight size={18} color="var(--success)" /> : <ToggleLeft size={18} />}
                      </button>
                      <button className="btn btn-sm btn-outline" onClick={() => openEditModal(item)}>
                        <Edit size={16} />
                      </button>
                      <button className="btn btn-sm btn-outline" onClick={() => handleDelete(item.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingItem ? 'Modifier l\'article' : 'Nouvel article'}</h2>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Nom</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Prix (DH)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-input"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Catégorie</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  list="categories"
                />
                <datalist id="categories">
                  {categories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingItem ? 'Modifier' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
