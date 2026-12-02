import { getJson, postJson } from '../api/client'

export interface Business {
  id: string
  name: string
  status: 'active' | 'suspended'
  created_at: string
  owner_name: string | null
  owner_email: string | null
}

export interface BusinessInput {
  business_name: string
  owner_name: string
  owner_email: string
}

export const listBusinesses = () => getJson<Business[]>('/admin/businesses')
export const createBusiness = (data: BusinessInput) => postJson<Business>('/admin/businesses', data)
export const suspendBusiness = (id: string) => postJson<Business>(`/admin/businesses/${id}/suspend`)
export const reactivateBusiness = (id: string) =>
  postJson<Business>(`/admin/businesses/${id}/reactivate`)
