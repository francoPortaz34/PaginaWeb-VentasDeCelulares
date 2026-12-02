import { createBrowserRouter } from 'react-router'
import { AppLayout } from '../layout/AppLayout'
import { CustomerDetailPage } from '../pages/CustomerDetailPage'
import { CustomersPage } from '../pages/CustomersPage'
import { EditDevicePage } from '../pages/EditDevicePage'
import { HomePage } from '../pages/HomePage'
import { NewDevicePage } from '../pages/NewDevicePage'
import { NewSalePage } from '../pages/NewSalePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { ProfitsPage } from '../pages/ProfitsPage'
import { SaleDetailPage } from '../pages/SaleDetailPage'
import { SalesPage } from '../pages/SalesPage'
import { StockPage } from '../pages/StockPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'stock/nuevo', element: <NewDevicePage /> },
      { path: 'stock/:id', element: <EditDevicePage /> },
      { path: 'ventas', element: <SalesPage /> },
      { path: 'ventas/nueva', element: <NewSalePage /> },
      { path: 'ventas/:id', element: <SaleDetailPage /> },
      { path: 'ganancias', element: <ProfitsPage /> },
      { path: 'clientes', element: <CustomersPage /> },
      { path: 'clientes/:id', element: <CustomerDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
