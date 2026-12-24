const icons = {
  star: 'M12 2 15 8.2 22 9.3 17 14.2 18.2 21 12 17.8 5.8 21 7 14.2 2 9.3 9 8.2Z',
  home: 'M2 11 12 2 22 11H20V21H15V14H9V21H4V11Z',
  play: 'M6 3 21 12 6 21Z',
  pause: 'M6 5H9V19H6ZM15 5H18V19H15Z',
  lock: 'M5 10H19V21H5Z M8 10V7A4 4 0 1 1 16 7V10H14V7A2 2 0 0 0 10 7V10Z',
  crown: 'M2 6 8 10 12 3 16 10 22 6 19 18H5ZM6 21H18',
  shuffle: 'M3 6H6Q8 6 12 12T18 18H21M18 15L21 18 18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21M18 3L21 6 18 9',
  bulb: 'M9 16C9 13 5 13 5 8.5A7 7 0 0 1 19 8.5C19 13 15 13 15 16ZM10 19H14M11 22H13',
  time: 'M21 13A9 9 0 1 1 3 13A9 9 0 1 1 21 13M10 1H14M12 8V13L15 15',
  close: 'M5 5 19 19M5 19 19 5',
}
export function Icon({ name }) {
  const solid = !['time', 'shuffle', 'close'].includes(name)
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={'adv-icon adv-' + name}
    stroke="currentColor" strokeWidth={solid ? 1.7 : 2.6} fill={solid ? 'currentColor' : 'none'}
    strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>
}

export function Stars({ count }) {
  return <span className="adv-stars" aria-label={count + ' sao'}>
    {[1,2,3].map(n => <span className={n > count ? 'dim' : ''} key={n}><Icon name="star" /></span>)}
  </span>
}

export function Face({ face }) {
  return <span aria-hidden="true" className="adv-face" data-face={face}
    style={{ backgroundPosition: (face % 6) * 20 + '% ' + Math.floor(face / 6) * 20 + '%' }} />
}
