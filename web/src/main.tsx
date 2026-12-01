import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import ThemeToggle, { initTheme } from './ThemeToggle';
initTheme();
import Shell from './Shell';
import Login from './pages/Login';
import Pos from './pages/Pos';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import Purchases from './pages/Purchases';
import Reports from './pages/Reports';
import { session } from './api';

const Guard = ({ children }: { children: React.ReactElement }) => session() ? children : <Navigate to="/login" replace />;
createRoot(document.getElementById('root')!).render(
  <><ThemeToggle /><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<Guard><Shell /></Guard>}>
      <Route path="/" element={<Navigate to="/pos" replace />} />
      <Route path="/pos" element={<Pos />} /><Route path="/inventory" element={<Inventory />} />
      <Route path="/customers" element={<Customers />} /><Route path="/purchases" element={<Purchases />} /><Route path="/reports" element={<Reports />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter></>
);
