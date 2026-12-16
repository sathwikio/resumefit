import Workspace from '@/components/Workspace'
import { hasSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function Home({ searchParams }: {
  searchParams: Promise<{ auth?: string }>
}) {
  const signedIn = await hasSession()
  const invalidPassword = (await searchParams).auth === 'invalid'
  return (
    <>
      <header className="site-header">
        <div className="site-width flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="brand-mark"><span /><span /><span /></span>
            <span className="text-lg font-bold tracking-tight">ResumeFit</span>
          </div>
          <span className="text-xs font-medium text-slate-600">Personal resume review</span>
        </div>
      </header>
      {signedIn ? <Workspace /> : (
        <main className="site-width py-16 sm:py-24">
          <div className="panel mx-auto max-w-md p-7 sm:p-9">
            <h1 className="text-3xl font-semibold tracking-tight">Sign in to ResumeFit</h1>
            <p className="mt-2 text-sm text-slate-600">Enter your password to access your evaluation workspace.</p>
            {process.env.APP_PASSWORD ? (
              <form action="/api/session" method="post" className="mt-7 grid gap-3">
                <label htmlFor="password" className="text-sm font-semibold">Password</label>
                <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
                {invalidPassword && <p role="alert" className="error">The password is incorrect.</p>}
                <button type="submit" className="primary mt-2">Sign in</button>
              </form>
            ) : (
              <p role="status" className="mt-6 text-sm text-slate-600">Set APP_PASSWORD on the server to enable sign-in.</p>
            )}
          </div>
        </main>
      )}
    </>
  )
}
