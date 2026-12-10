import { useParams } from 'react-router'
import { PagePlaceholder } from '../components/PagePlaceholder'

export function RoomPage() {
  const { code } = useParams()
  return (
    <PagePlaceholder title={code ? `Room ${code}` : 'New room'} phase="Phase 5">
      <p>
        Link two devices: one person's speech becomes captions and signing on the other screen, and
        the other person's signs come back as text and speech.
      </p>
      <p>Share a link to join as a guest. The avatar can pop out over Zoom, Meet or Teams.</p>
    </PagePlaceholder>
  )
}
