import { Link } from 'react-router-dom'
import { Icon } from './ui'

/** Logo thương hiệu. light=true cho nền tối. */
export default function Logo({ className = '', light = false, to = '/', suffix }) {
  return (
    <Link to={to} className={`flex items-center gap-2 ${className}`}>
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${light ? 'bg-white text-gray-900' : 'bg-gray-900 text-white'}`}>
        <Icon name="steps" className="text-xl" />
      </span>
      <span className={`font-display text-2xl font-bold uppercase tracking-[-0.05em] ${light ? 'text-white' : 'text-gray-900'}`}>
        Shoe<span className="text-brand-500">Store</span>
      </span>
      {suffix && <span className="rounded bg-brand-600 px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-white">{suffix}</span>}
    </Link>
  )
}
