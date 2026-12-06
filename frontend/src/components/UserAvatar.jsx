import { useState } from 'react'

function UserAvatar({ userId, children }) {
  const [failed, setFailed] = useState(false)

  if (!userId || failed) {
    return children
  }

  return (
    <img
      src={`/api/auth/profile/picture/${userId}`}
      alt=""
      onError={() => setFailed(true)}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: 'inherit',
        display: 'block'
      }}
    />
  )
}

export default UserAvatar