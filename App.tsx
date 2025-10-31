import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './contexts/ToastContext';
import ToastContainer from './components/ToastContainer';
import DashboardLayout from './components/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import AnalyticsPage from './pages/AnalyticsPage';
// Warehouse
import OnhandPage from './pages/warehouse/OnhandPage';
import OnhandDetailPage from './pages/warehouse/OnhandDetailModal'; // Renamed import for clarity
import InventoryCountPage from './pages/warehouse/InventoryCountPage';
import InventoryCountDetailPage from './pages/warehouse/InventoryCountDetailPage';
import GoodsReceiptPage from './pages/warehouse/GoodsReceiptPage';
import GoodsReceiptDetailPage from './pages/warehouse/GoodsReceiptDetailPage';
import GoodsIssuePage from './pages/warehouse/GoodsIssuePage';
import GoodsIssueDetailPage from './pages/warehouse/GoodsIssueDetailPage';
import GoodsTransferPage from './pages/warehouse/GoodsTransferPage';
import GoodsTransferDetailPage from './pages/warehouse/GoodsTransferDetailPage';
import PutawayPage from './pages/warehouse/PutawayPage';
// Goods
import GoodsTypesPage from './pages/goods/GoodsTypesPage';
import GoodsModelsPage from './pages/goods/GoodsModelsPage';
// Master Data
import UomPage from './pages/master/UomPage';
import PartnersPage from './pages/master/PartnersPage';
import OrganizationsPage from './pages/master/OrganizationsPage';
import BranchesPage from './pages/master/BranchesPage';
import WarehousesPage from './pages/master/WarehousesPage';
import LocationsPage from './pages/master/LocationsPage';
// Bottom Nav
import ReportsPage from './pages/ReportsPage';
import AdminPage from './pages/AdminPage';
import AuthenticationPage from './pages/AuthenticationPage';
import IntegrationProxyPage from './pages/IntegrationProxyPage';
// New Admin Page
import DatabaseSchemaPage from './pages/admin/DatabaseSchemaPage';
import DataSeederPage from './pages/admin/DataSeederPage';


const App: React.FC = () => {
  return (
    <ToastProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            
            {/* Warehouse Routes */}
            <Route path="warehouse/onhand" element={<OnhandPage />} />
            <Route path="warehouse/onhand/:model_code/:wh_code" element={<OnhandDetailPage />} />
            <Route path="warehouse/inventory-count" element={<InventoryCountPage />} />
            <Route path="warehouse/inventory-count/:id" element={<InventoryCountDetailPage />} />
            <Route path="warehouse/goods-receipt" element={<GoodsReceiptPage />} />
            <Route path="warehouse/goods-receipt/:id" element={<GoodsReceiptDetailPage />} />
            <Route path="warehouse/goods-issue" element={<GoodsIssuePage />} />
            <Route path="warehouse/goods-issue/:id" element={<GoodsIssueDetailPage />} />
            <Route path="warehouse/goods-transfer" element={<GoodsTransferPage />} />
            <Route path="warehouse/goods-transfer/:id" element={<GoodsTransferDetailPage />} />
            <Route path="warehouse/putaway" element={<PutawayPage />} />

            {/* Goods Routes */}
            <Route path="goods/goods-types" element={<GoodsTypesPage />} />
            <Route path="goods/goods-models" element={<GoodsModelsPage />} />

            {/* Master Data Routes */}
            <Route path="master/uom" element={<UomPage />} />
            <Route path="master/partners" element={<PartnersPage />} />
            <Route path="master/organizations" element={<OrganizationsPage />} />
            <Route path="master/branches" element={<BranchesPage />} />
            <Route path="master/warehouses" element={<WarehousesPage />} />
            <Route path="master/locations" element={<LocationsPage />} />
            
            {/* Admin Routes */}
            <Route path="admin" element={<AdminPage />} />
            <Route path="admin/database-schema" element={<DatabaseSchemaPage />} />
            <Route path="admin/data-seeder" element={<DataSeederPage />} />

            {/* Bottom Nav Routes */}
            <Route path="reports" element={<ReportsPage />} />
            <Route path="authentication" element={<AuthenticationPage />} />
            <Route path="integration-proxy" element={<IntegrationProxyPage />} />
          </Route>
        </Routes>
      </HashRouter>
      <ToastContainer />
    </ToastProvider>
  );
};

export default App;