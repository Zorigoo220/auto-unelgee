import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    supabase.from('profiles').select('*').eq('id', session.user.id).single()
      .then(({ data }) => setProfile(data || { id: session.user.id, role: 'pending' }))
  }, [session])

  const role = profile?.active === false ? 'pending' : profile?.role
  const can = {
    createCase: ['admin', 'uploader'].includes(role),
    appraise: ['admin', 'appraiser'].includes(role),
    admin: role === 'admin',
    upload: ['admin', 'uploader', 'appraiser'].includes(role),
  }

  return (
    <AuthCtx.Provider value={{ session, profile, role, can, signOut: () => supabase.auth.signOut() }}>
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
