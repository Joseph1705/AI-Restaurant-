import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  UtensilsCrossed, 
  ShoppingBag,
  ClipboardList,
  Settings,
  LogOut,
  ChefHat,
  Table
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const adminLinks = [
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/tables', icon: Table, label: 'Tables' },
    { to: '/menu', icon: UtensilsCrossed, label: 'Menu' },
    { to: '/users', icon: Users, label: 'Utilisateurs' },
    { to: '/orders', icon: ClipboardList, label: 'Commandes' },
  ];

  const waiterLinks = [
    { to: '/waiter', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/orders', icon: ClipboardList, label: 'Commandes' },
  ];

  const kitchenLinks = [
    { to: '/kitchen', icon: ChefHat, label: 'Cuisine' },
    { to: '/orders', icon: ClipboardList, label: 'Commandes' },
  ];

  const getLinks = () => {
    switch (user?.role) {
      case 'admin': return adminLinks;
      case 'waiter': return waiterLinks;
      case 'kitchen': return kitchenLinks;
      default: return [];
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1>Restaurant IA</h1>
        <p>{user?.name}</p>
      </div>

      <nav className="sidebar-nav">
        {getLinks().map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <link.icon size={20} />
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button onClick={handleLogout} className="nav-item" style={{ width: '100%', border: 'none', background: 'none' }}>
          <LogOut size={20} />
          <span>Déconnexion</span>
        </button>
      </div>
    </aside>
  );
}
