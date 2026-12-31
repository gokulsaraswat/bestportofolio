import { FullScreenState } from '@/components/site/full-screen-state'

export default function NotFound() {
  return (
    <FullScreenState
      kind="notfound"
      heading="Lost?"
      message="The page you're looking for doesn't exist or has been moved. Let's get you back on track."
    />
  )
}
