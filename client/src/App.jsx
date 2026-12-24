import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Loader from './components/Loader';
import ProtectedRoute from './components/ProtectedRoute';
import Shell from './components/Shell';
import { AdminProvider } from './context/AdminContext';
import { CardProvider } from './context/CardContext';
import { TransactionProvider } from './context/TransactionContext';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Cards = lazy(() => import('./pages/Cards'));
const Security = lazy(() => import('./pages/Security'));
const Profile = lazy(() => import('./pages/ProfilePage'));
const Admin = lazy(() => import('./pages/Admin'));

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <TransactionProvider>
          <CardProvider>
            <Suspense fallback={<Loader />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route element={<ProtectedRoute><Shell /></ProtectedRoute>}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/transactions" element={<Transactions />} />
                  <Route path="/cards" element={<Cards />} />
                  <Route path="/security" element={<Security />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/settings" element={<Navigate to="/profile" replace />} />
                  <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminProvider><Admin /></AdminProvider></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </CardProvider>
        </TransactionProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
