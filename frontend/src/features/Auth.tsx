import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { api, type Profile } from '../lib/api'
import { Brand, Field, Failure } from '../ui'
import { Blueprint } from '../Blueprint'

const base = z.object({
  name: z.string().optional(),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.'),
})
const signup = base.extend({
  name: z.string().trim().min(1, 'Enter your full name.').max(120),
  password: z.string().min(12, 'Use at least 12 characters.')
    .refine(v => v.trim().length > 0, 'Enter a password.')
    .refine(v => new TextEncoder().encode(v).length <= 72, 'Use at most 72 UTF-8 bytes.'),
})

export function Auth({ creating, onLogin }: { creating: boolean; onLogin: (user: Profile) => void }) {
  const [visible, setVisible] = useState(false)
  const [failure, setFailure] = useState<Error>()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(creating ? signup : base),
  })
  const submit = handleSubmit(async values => {
    setFailure(undefined)
    let created = false
    try {
      if (creating) {
        await api('/auth/register', 'POST', values)
        created = true
      }
      await api('/auth/login', 'POST', new URLSearchParams({ email: values.email, password: values.password }))
      onLogin(await api<Profile>('/auth/me'))
    } catch (e) {
      setFailure(created ? new Error('Account created. Sign in to continue.') : e as Error)
    }
  })

  return <main className="auth">
    <aside className="hero">
      <Brand />
      <Blueprint />
      <div className="hero-copy">
        <div className="eyebrow"><span /> IT service desk</div>
        <h2>Equipment and support,<br/>in one place.</h2>
        <p>Find your devices, report issues and follow repairs from request to resolution.</p>
      </div>
    </aside>
    <div className="auth-side">
      <div className="auth-box">
        <div className="mobile-brand"><Brand /></div>
        <h1>{creating ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">{creating ? 'Register as an employee with your work email.' : 'Sign in to your AssetOps workspace.'}</p>
        <form onSubmit={submit} noValidate className="grid gap-5">
          {creating && <Field id="name" label="Full name" error={errors.name?.message}>
            <div className="control"><UserRound /><input id="name" autoComplete="name" placeholder="Your full name" {...register('name')} /></div>
          </Field>}
          <Field id="email" label="Work email" error={errors.email?.message}>
            <div className="control"><Mail /><input id="email" type="email" autoComplete="username" placeholder="you@company.com" {...register('email')} /></div>
          </Field>
          <Field id="password" label="Password" error={errors.password?.message} hint={creating ? 'Use at least 12 characters.' : undefined}>
            <div className="control"><LockKeyhole />
              <input id="password" type={visible ? 'text' : 'password'} placeholder={creating ? 'Create a password' : 'Enter your password'}
                autoComplete={creating ? 'new-password' : 'current-password'} {...register('password')} />
              <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </Field>
          {failure && <Failure error={failure} />}
          <button className="primary mt-1" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}<ArrowRight size={18}/>
          </button>
        </form>
        <p className="switch">{creating ? 'Already have an account?' : 'New to AssetOps?'}{' '}
          <Link to={creating ? '/login' : '/register'}>{creating ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </div>
    </div>
  </main>
}
