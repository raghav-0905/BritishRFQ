import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import AuctionList from './pages/AuctionList';
import CreateRFQ from './pages/CreateRFQ';
import AuctionDetail from './pages/AuctionDetail';

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-navy-900">
          <Navbar />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/auctions" element={<ProtectedRoute><AuctionList /></ProtectedRoute>} />
            <Route path="/auctions/new" element={<ProtectedRoute requiredRole="buyer"><CreateRFQ /></ProtectedRoute>} />
            <Route path="/auctions/:id" element={<ProtectedRoute><AuctionDetail /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}
