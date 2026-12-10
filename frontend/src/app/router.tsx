import { AccountPage } from '../pages/AccountPage'
import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '../auth/RequireAuth'
import { AppLayout } from '../layout/AppLayout'
import { AdminPage } from '../pages/AdminPage'
import { CustomerDetailPage } from '../pages/CustomerDetailPage'
import { CustomersPage } from '../pages/CustomersPage'
import { EditDevicePage } from '../pages/EditDevicePage'
import { ExpenseDetailPage } from '../pages/ExpenseDetailPage'
import { ExpensesPage } from '../pages/ExpensesPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { HomePage } from '../pages/HomePage'
import { LoginPage } from '../pages/LoginPage'
import { NewDevicePage } from '../pages/NewDevicePage'
import { NewExpensePage } from '../pages/NewExpensePage'
import { NewSalePage } from '../pages/NewSalePage'
import { NewSupplierPage } from '../pages/NewSupplierPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PrivacyPage } from '../pages/PrivacyPage'
import { ProfitsPage } from '../pages/ProfitsPage'
import { SupplierDetailPage } from '../pages/SupplierDetailPage'
import { SuppliersPage } from '../pages/SuppliersPage'
import { SaleDetailPage } from '../pages/SaleDetailPage'
import { SalesPage } from '../pages/SalesPage'
import { SetPasswordPage } from '../pages/SetPasswordPage'
import { StockPage } from '../pages/StockPage'

export const router = createBrowserRouter([
  // Públicas: no hay ruta de registro, las cuentas se crean desde el panel de admin.
  { path: 'ingresar', element: <LoginPage /> },
  { path: 'recuperar', element: <ForgotPasswordPage /> },
  { path: 'definir-clave', element: <SetPasswordPage /> },
  { path: 'privacidad', element: <PrivacyPage /> },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'stock/nuevo', element: <NewDevicePage /> },
      { path: 'stock/:id', element: <EditDevicePage /> },
      { path: 'ventas', element: <SalesPage /> },
      { path: 'ventas/nueva', element: <NewSalePage /> },
      { path: 'ventas/:id', element: <SaleDetailPage /> },
      { path: 'gastos', element: <ExpensesPage /> },
      { path: 'gastos/nuevo', element: <NewExpensePage /> },
      { path: 'gastos/:id', element: <ExpenseDetailPage /> },
      { path: 'ganancias', element: <ProfitsPage /> },
      { path: 'clientes', element: <CustomersPage /> },
      { path: 'clientes/:id', element: <CustomerDetailPage /> },
      { path: 'proveedores', element: <SuppliersPage /> },
      { path: 'proveedores/nuevo', element: <NewSupplierPage /> },
      { path: 'proveedores/:id', element: <SupplierDetailPage /> },
      { path: 'mi-cuenta', element: <AccountPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
