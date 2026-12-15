/* One Download menu for a page's files (owner, 14 Dec 2026: two bare icons were "no way near close to understand
   what this is for"; "add dropdown button for downloadable assets … colourful icons … PDF and CSV icons"). Built on
   the kit's MenuButton, so focus, arrows and Escape behave like every other menu. Rollout `downloadMenu`, Design only;
   the other lines keep their two icon buttons. */

import { forwardRef } from 'react'
import { Download, type LucideIcon, type LucideProps } from 'lucide-react'
import { MenuButton, type MenuItem } from '../kit'

/** A page with a coloured band carrying the format's name: the shape people know a file type by. */
function fileIcon(tag: string, tone: string): LucideIcon {
  /* 20px whatever the menu asks: at its 14px the band's letters can't be read. */
  const Icon = forwardRef<SVGSVGElement, LucideProps>((_props, ref) => (
    <svg ref={ref} width={20} height={20} viewBox="0 0 24 24" aria-hidden className={`bdl-file bdl-file--${tone}`}>
      <path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" className="bdl-file__page" />
      <path d="M14 2v5h5" className="bdl-file__fold" />
      <rect x="1.5" y="11" width="16" height="8" rx="1.5" className="bdl-file__band" />
      <text x="9.5" y="17.2" textAnchor="middle" className="bdl-file__tag">
        {tag}
      </text>
    </svg>
  ))
  Icon.displayName = `${tag}FileIcon`
  return Icon as unknown as LucideIcon
}

const PDF = fileIcon('PDF', 'pdf')
const CSV = fileIcon('CSV', 'csv')

export interface DownloadAsset {
  id: string
  label: string
  /** Under the label: what is in the file. */
  hint?: string
  kind: 'pdf' | 'csv' | 'file'
}

/** The Download button and its menu: each file named by what it holds, with its format's icon. */
export function DownloadMenu({ assets, onDownload }: { assets: DownloadAsset[]; onDownload: (id: string) => void }) {
  const items: MenuItem[] = assets.map((a, i) => ({
    id: a.id,
    label: a.label,
    hint: a.hint,
    icon: a.kind === 'pdf' ? PDF : a.kind === 'csv' ? CSV : Download,
    divide: i > 0 && a.kind === 'file' && assets[i - 1].kind !== 'file',
  }))
  return <MenuButton label="Download" icon={Download} items={items} onSelect={onDownload} />
}
