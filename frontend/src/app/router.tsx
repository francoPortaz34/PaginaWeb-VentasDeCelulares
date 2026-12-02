import { createBrowserRouter } from 'react-router'
import { AppLayout } from '../layout/AppLayout'
import { EditDevicePage } from '../pages/EditDevicePage'
import { HomePage } from '../pages/HomePage'
import { NewDevicePage } from '../pages/NewDevicePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SectionPage } from '../pages/SectionPage'
import { StockPage } from '../pages/StockPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'stock/nuevo', element: <NewDevicePage /> },
      { path: 'stock/:id', element: <EditDevicePage /> },
      { path: 'ventas', element: <SectionPage title="Ventas" /> },
      { path: 'ganancias', element: <SectionPage title="Ganancias" /> },
      { path: 'clientes', element: <SectionPage title="Clientes" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
