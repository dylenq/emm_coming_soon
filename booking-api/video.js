// Video call links for online sessions: per-booking Jitsi rooms (default) or Google Meet (VIDEO_PROVIDER=meet).
import { randomBytes } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// 20 base32 chars = 100 bits from the CSPRNG: the room name is the only access secret, so it must be unguessable.
export function jitsiLink(base = 'https://meet.jit.si') {
  const bytes = randomBytes(20);
  let room = '';
  for (const b of bytes) room += B32[b & 31];
  return base.replace(/\/+$/, '') + '/EMM-' + room;
}

export const videoProvider = (env = process.env) => (env.VIDEO_PROVIDER === 'meet' ? 'meet' : 'jitsi');
