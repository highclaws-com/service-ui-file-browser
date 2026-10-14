import SHA256 from 'crypto-js/sha256'
import { createAvatar } from '@dicebear/core'
import * as pixelArt from '@dicebear/pixel-art'

// Avatar props for an agent name, matching ui_console/src/components/agentAvatar.js:
// 'Researcher' -> { image: 'data:image/svg+xml;...' }, '' -> { icon: 'pi pi-microchip-ai' }.
export const avatarProps = (name) => {
  const normalized = name?.trim().toLowerCase()
  if (!normalized) return { icon: 'pi pi-microchip-ai' }
  return { image: createAvatar(pixelArt, { seed: SHA256(normalized).toString() }).toDataUri() }
}
