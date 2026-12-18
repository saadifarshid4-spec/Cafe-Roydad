import type { ReactNode, SVGProps } from 'react'

const paths: Record<string, ReactNode> = {
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  cup: <><path d="M5 8h13v6a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5V8Z" /><path d="M18 10h1a2.5 2.5 0 0 1 0 5h-1M8 3v2m4-2v2m4-2v2M4 21h16" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  table: <><path d="M3 5h18v6H3zM5 11v9m14-9v9M3 20h18" /></>,
  receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z" /><path d="M8 8h8m-8 4h8m-8 4h5" /></>,
  file: <><path d="M6 3h8l5 5v13H6z" /><path d="M14 3v6h5M9 13h7m-7 4h7" /></>,
  box: <><path d="m12 3 9 5v9l-9 5-9-5V8l9-5Z" /><path d="m3.5 8.5 8.5 5 8.5-5M12 13.5V22m-4-16 9 5" /></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18m-6 5h.01M7 5V3h11" /></>,
  chart: <><path d="M4 19V5m0 14h17M8 15l4-4 3 2 5-6" /><path d="M17 7h3v3" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8m2 3a4 4 0 0 1 4 4v2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  money: <><path d="M3 7h18v12H3zM7 7V5h13M12 10v6m2-4a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
  dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 20h16" /></>,
  coffee: <><path d="M7 9h10v5a5 5 0 0 1-10 0V9Zm10 2h1a2 2 0 0 1 0 4h-1M9 3v3m4-3v3m4-3v3M5 21h14" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
}

interface IconProps extends SVGProps<SVGSVGElement> {
  name: string
  size?: number
}

export default function Icon({ name, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name] ?? paths.grid}
    </svg>
  )
}
