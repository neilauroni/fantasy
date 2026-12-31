import { CometIcon, MaskIcon, PlusIcon, ShieldIcon, UpIcon, WheelIcon } from './icons';
import type { PowerAction } from './powers';

export default function ActionIcon({ action, size = 20 }: { action: PowerAction; size?: number }) {
  if (action.detail.blocked && action.power === 'attack') return <ShieldIcon size={size} />;
  const Icon = {
    point: PlusIcon, attack: CometIcon, coaster: ShieldIcon, wheel: WheelIcon, heist: MaskIcon, comeback: UpIcon,
  }[action.power];
  return <Icon size={size} />;
}
