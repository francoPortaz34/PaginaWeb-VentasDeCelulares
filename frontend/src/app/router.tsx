import { createBrowserRouter } from 'react-router'
import { AppLayout } from '../layout/AppLayout'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SectionPage } from '../pages/SectionPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'stock', element: <SectionPage title="Stock" /> },
      { path: 'ventas', element: <SectionPage title="Ventas" /> },
      { path: 'ganancias', element: <SectionPage title="Ganancias" /> },
      { path: 'clientes', element: <SectionPage title="Clientes" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
