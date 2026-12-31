import { FullScreenState } from '@/components/site/full-screen-state'

export default function AdminAccessDenied() {
  return (
    <FullScreenState
      kind="error"
      heading="Restricted area"
      message="You don't have permission to open this yet. Sign in with the email Gokul added for you, or head back home."
      secondaryHref="/admin"
      secondaryLabel="Sign in"
    />
  )
}
