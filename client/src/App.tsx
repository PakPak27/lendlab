import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { homePathFor, useAuth } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import ForbiddenPage from './pages/ForbiddenPage';
import LoginPage from './pages/LoginPage';
import CatalogPage from './pages/CatalogPage';
import CustodianRequestsPage from './pages/CustodianRequestsPage';
import CustodianLoansPage from './pages/CustodianLoansPage';
import InventoryPage from './pages/InventoryPage';
import ItemHistoryPage from './pages/ItemHistoryPage';
import MyBorrowingPage from './pages/MyBorrowingPage';
import ReportsPage from './pages/ReportsPage';
import RequestPage from './pages/RequestPage';
import ReleaseFooter from './components/ReleaseFooter';

// Role-aware navigation (F-02): borrowers see Catalog and My Borrowing, custodians see Requests.
function NavLinks({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useAuth();
  if (!user) return null;
  const links =
    user.role === 'CUSTODIAN'
      ? [
          { to: '/custodian/requests', label: 'Requests' },
          { to: '/custodian/loans', label: 'Loans' }, // F-07
          { to: '/custodian/inventory', label: 'Inventory' }, // F-10
          { to: '/custodian/reports', label: 'Reports' }, // F-12
        ]
      : [
          { to: '/catalog', label: 'Catalog' },
          { to: '/my', label: 'My Borrowing' },
        ];
  return (
    <ul className="navbar-nav me-auto">
      {links.map((l) => (
        <li className="nav-item" key={l.to}>
          <NavLink className="nav-link" to={l.to} onClick={onNavigate}>
            {l.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

// SYS-03 (NFR-08): below 768 px the links, the user name and Sign out fold into a Menu button.
function Header() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return (
    <nav className="navbar navbar-expand-md app-navbar" data-bs-theme="dark">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to={user ? homePathFor(user.role) : '/login'}>
          <span className="brand-mark" aria-hidden="true">
            L
          </span>
          LendLab
        </Link>
        {user && (
          <button
            type="button"
            className="navbar-toggler"
            aria-controls="main-nav"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="navbar-toggler-icon" />
          </button>
        )}
        <div id="main-nav" className={`collapse navbar-collapse${open ? ' show' : ''}`}>
          <NavLinks onNavigate={() => setOpen(false)} />
          {user && (
            <div className="d-flex flex-wrap align-items-center gap-2 text-white py-2 py-md-0">
              <span className="user-name">{user.name}</span>
              <span className="badge text-bg-light">{user.role === 'CUSTODIAN' ? 'Custodian' : 'Borrower'}</span>
              <button type="button" className="btn btn-outline-light btn-sm" onClick={() => void signOut()}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <>
      <Header />
      <main className="container py-4 app-main">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={loading ? null : <Navigate to={user ? homePathFor(user.role) : '/login'} replace />}
          />
          <Route
            path="/catalog"
            element={
              <ProtectedRoute roles={['BORROWER', 'CUSTODIAN']}>
                <CatalogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/catalog/:id/request"
            element={
              <ProtectedRoute roles={['BORROWER']}>
                <RequestPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my"
            element={
              <ProtectedRoute roles={['BORROWER']}>
                <MyBorrowingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/custodian/requests"
            element={
              <ProtectedRoute roles={['CUSTODIAN']}>
                <CustodianRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/custodian/loans"
            element={
              <ProtectedRoute roles={['CUSTODIAN']}>
                <CustodianLoansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/custodian/inventory"
            element={
              <ProtectedRoute roles={['CUSTODIAN']}>
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/custodian/items/:id/history"
            element={
              <ProtectedRoute roles={['CUSTODIAN']}>
                <ItemHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/custodian/reports"
            element={
              <ProtectedRoute roles={['CUSTODIAN']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/forbidden" element={<ProtectedRoute><ForbiddenPage /></ProtectedRoute>} />
          <Route
            path="*"
            element={
              <div className="text-center py-5">
                <h1 className="h3">Page not found</h1>
                <Link to="/">Go to the home page</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <ReleaseFooter />
    </>
  );
}
