/* The device's own picture on the device page (owner, 14 Dec 2026: "find device images from their real website").
   First the maker's own product picture (Apple Support's identify-your-model pages, Google Store, Samsung, Lenovo
   PSREF), kept local only in public/devices/official because it is the maker's copyright and both remotes are public.
   Where that file is not on disk, or the maker has no page left for the model, a freely licensed Wikimedia Commons
   picture stands in, credited under it as its licence asks (public/devices/CREDITS.md). No picture at all (a browser,
   the OnePlus 12): the drawn device. */

import type { LiveDevice } from './devices-live-seed'

export interface DevicePhoto {
  src: string
  /** The maker's own product picture, from its site: local only (public/devices/official is git-ignored, because the
   *  pictures are the makers' copyright and both remotes are public). Shown first; the Commons picture is the
   *  fallback where that file is not on disk. */
  official?: string
  /** Where the official picture came from, for the hover. */
  officialFrom?: string
  /** A product render on transparency (sits on the tile) or a photograph (fills a rounded frame). */
  cut: boolean
  author: string
  license: string
  page: string
}

const C = 'https://commons.wikimedia.org/wiki/File:'

const PHOTOS: Record<string, DevicePhoto> = {
  'iPhone 13': { official: '/devices/official/iphone-13.png', officialFrom: 'Apple Support', src: '/devices/iphone-13.png', cut: true, author: 'Rafael Fernandez', license: 'CC BY-SA 4.0', page: `${C}IPhone_13_vector.svg` },
  'iPhone 14': { official: '/devices/official/iphone-14.png', officialFrom: 'Apple Support', src: '/devices/iphone-14.png', cut: true, author: 'Rafael Fernandez', license: 'CC BY-SA 4.0', page: `${C}IPhone_14_vector.svg` },
  'iPhone 15': { official: '/devices/official/iphone-15.png', officialFrom: 'Apple Support', src: '/devices/iphone-15.jpg', cut: false, author: 'ThePhotoGraphIc', license: 'CC BY-SA 4.0', page: `${C}Back_of_iPhone_15.jpg` },
  /* No clean free picture of the 15 Pro; the 14 Pro has the same front. */
  'iPhone 15 Pro': { official: '/devices/official/iphone-15-pro.png', officialFrom: 'Apple Support', src: '/devices/iphone-14-pro.png', cut: true, author: 'Rafael Fernandez', license: 'CC BY-SA 4.0', page: `${C}IPhone_14_Pro_vector.svg` },
  'Pixel 8': { official: '/devices/official/pixel-8.png', officialFrom: 'Google Store', src: '/devices/pixel-8.png', cut: true, author: 'Mliu92', license: 'CC BY-SA 4.0', page: `${C}Google_Pixel_8_back_(Obsidian).svg` },
  'Pixel 7a': { src: '/devices/pixel-7a.png', cut: true, author: 'JorgenQ', license: 'CC BY-SA 4.0', page: `${C}Pixel_7a_(2023).svg` },
  'Galaxy S23': { official: '/devices/official/galaxy-s23.png', officialFrom: 'Samsung', src: '/devices/galaxy-s23.jpg', cut: false, author: 'Hajoon0102', license: 'CC BY-SA 4.0', page: `${C}Back_of_the_Samsung_Galaxy_S23.jpg` },
  'Galaxy A54': { src: '/devices/galaxy-a54.jpg', cut: false, author: 'Hajoon0102', license: 'CC BY-SA 4.0', page: `${C}Back_of_the_Samsung_Galaxy_A54_5G.jpg` },
}

const BY_KIND: Partial<Record<LiveDevice['kind'], DevicePhoto>> = {
  laptop: { official: '/devices/official/thinkpad-x1-carbon.png', officialFrom: 'Lenovo PSREF', src: '/devices/thinkpad-x1-carbon.jpg', cut: false, author: 'Elroygoh', license: 'CC BY-SA 4.0', page: `${C}Lenovo_ThinkPad_X1_Carbon_Ultrabook.jpg` },
  desktop: { src: '/devices/optiplex.jpg', cut: false, author: 'TheDragonFire300', license: 'CC BY 4.0', page: `${C}Dell_OptiPlex_3060_SFF.jpg` },
  mac: { official: '/devices/official/macbook-pro-14.png', officialFrom: 'Apple Support', src: '/devices/macbook-pro-14.jpg', cut: false, author: 'Oops4321', license: 'CC BY-SA 4.0', page: `${C}A_2021_14-inch_Silver_MacBook_Pro_(cropped).jpg` },
}

/** The picture for this device: its phone model, else its kind of computer; none for a browser or an unknown phone. */
export function devicePhoto(d: LiveDevice): DevicePhoto | null {
  if (d.kind === 'phone') return PHOTOS[d.model ?? ''] ?? null
  return BY_KIND[d.kind] ?? null
}
