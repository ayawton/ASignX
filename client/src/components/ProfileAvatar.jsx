import { Bird, Cat, Compass, Hand, Heart, Rocket, Sprout, Star } from 'lucide-react'
import { normalizeAvatar, PRESET_AVATARS } from '../data/profile'

const icons = { wave: Hand, love: Heart, owl: Bird, fox: Cat, star: Star, rocket: Rocket, sprout: Sprout, compass: Compass }
export function AvatarGlyph({ avatarId, size = 40 }) {
    const Icon = icons[normalizeAvatar(avatarId)]
    return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />
}
export default function ProfileAvatar({ avatar, size = 24 }) {
    const id = normalizeAvatar(avatar)
    const tone = PRESET_AVATARS.find(preset => preset.id === id)?.tone || 'blue'
    return <span className={`leaderboard-avatar tone-${tone}`}><AvatarGlyph avatarId={id} size={size} /></span>
}
