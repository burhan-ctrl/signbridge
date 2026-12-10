import { createContext, useContext } from 'react'
import type { Tables, TablesUpdate } from '../lib/database.types'

export type Profile = Tables<'profiles'>

export type ProfileState = {
  profile: Profile | null
  loading: boolean
  error: string | null
  update: (patch: TablesUpdate<'profiles'>) => Promise<string | null>
}

export const ProfileContext = createContext<ProfileState | null>(null)

export function useProfile(): ProfileState {
  const value = useContext(ProfileContext)
  if (!value) throw new Error('useProfile must be used inside <ProfileProvider>')
  return value
}
