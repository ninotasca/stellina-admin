export type ColorStandard = {
  id: string
  name: string
  primary: string
  context: string
  darkPrimary: string
  darkContext: string
  surface: 'paper' | 'stone' | 'warm' | 'cool'
  status: 'dot' | 'exception' | 'queue' | 'rail' | 'chip' | 'exception-chip'
  iconOnlyHotelAndAir?: boolean
  note?: 'sage' | 'text' | 'quiet-empty'
  frame?: 'gold' | 'charcoal'
  chart?: 'ledger'
  rule: string
  pro: string
  con: string
}

const quietTeal = {
  id: 'quiet-teal', name: 'Quiet Teal', primary: '#30535E', context: '#485D66', darkPrimary: '#A0C3CA', darkContext: '#B8C9CF',
  surface: 'paper', status: 'dot',
  rule: 'Keep canvas and cards neutral. Use deep Stellina teal for the main action, muted slate for outlined comments, and small labeled stage dots.',
  pro: 'Strong action hierarchy and the least disruption to the current app.',
  con: 'Brand character comes mainly from the action color and existing shell.',
} satisfies ColorStandard

export const colorStandards = [
  quietTeal,
  {
    ...quietTeal,
    id: 'quiet-teal-exception-chips', name: 'Quiet Teal · Exception Chips',
    status: 'exception-chip', note: 'quiet-empty', iconOnlyHotelAndAir: true,
    rule: 'Use soft chips for Needs Invoice, Awaiting Payment, and Needs Attention. Use gray Hotel and Air icons in Search Bookings and a quiet comment icon when there are no comments.',
    pro: 'Makes work that needs follow-up easy to spot while keeping queues and lists calm.',
    con: 'Hotel and Air rely on icon recognition at a glance. Hover over either icon for its label.',
  },
  {
    id: 'slate-and-sage', name: 'Slate & Sage', primary: '#3F5A61', context: '#3F5E50', darkPrimary: '#A9C5C9', darkContext: '#B4CFBE',
    surface: 'stone', status: 'dot', note: 'sage',
    rule: 'Use slate-teal for actions, warm gray surfaces, and a faint sage fill only when a comment thread has entries.',
    pro: 'Brings the brand board into the workspace and makes populated threads easy to spot.',
    con: 'Sage can suggest success, so it needs to stay inside clearly labeled comment controls.',
  },
  {
    id: 'graphite-desk', name: 'Graphite Desk', primary: '#302E32', context: '#4D5E65', darkPrimary: '#E0DDE1', darkContext: '#B7C6CB',
    surface: 'paper', status: 'dot', note: 'text',
    rule: 'Give the main action a graphite fill and use underlined, near-monochrome record links. Make comments a quiet icon-and-text control.',
    pro: 'A crisp hierarchy for dense tables, with status and chart colors easier to pick out.',
    con: 'The quiet treatment makes comments and the Stellina teal less prominent.',
  },
  {
    id: 'warm-stone', name: 'Warm Stone', primary: '#36535C', context: '#605640', darkPrimary: '#AEC8CF', darkContext: '#D6C6A4',
    surface: 'warm', status: 'dot', frame: 'gold',
    rule: 'Pair warm-white panels with a teal action and stone-colored comments. Use muted gold as a small decorative header detail.',
    pro: 'Feels closer to the hospitality brand while keeping workflows clear.',
    con: 'Gold needs a strict boundary so it never gets confused with overdue or warning cues.',
  },
  {
    id: 'exception-only', name: 'Exception Only', primary: '#30535E', context: '#545959', darkPrimary: '#A0C3CA', darkContext: '#C1CBC8',
    surface: 'paper', status: 'exception',
    rule: 'Render routine statuses as neutral text. Use a colored marker only for a concrete task or exception, such as Needs Invoice or Overdue.',
    pro: 'The quietest dense list and the strongest visual distinction for work needing intervention.',
    con: 'Routine stages are slower to recognize if the operator relies on their familiar colors.',
  },
  {
    id: 'action-queue', name: 'Action Queue', primary: '#30535E', context: '#465C63', darkPrimary: '#A0C3CA', darkContext: '#B8C9CF',
    surface: 'stone', status: 'queue',
    rule: 'Use labeled dots elsewhere, and give Home a narrow warm marker against invoice work that needs a next action. Keep queue panels white.',
    pro: 'Makes the first actionable item easy to find on the page Raffy opens first.',
    con: 'Needs a consistent rule for when a queue really needs attention, or the emphasis loses meaning.',
  },
  {
    id: 'status-rail', name: 'Status Rail', primary: '#395B63', context: '#435A62', darkPrimary: '#A9CBD0', darkContext: '#B8CCD1',
    surface: 'cool', status: 'rail',
    rule: 'Use a short colored edge on the compact status label. Keep the rest of the table row, vendor card, or summary neutral.',
    pro: 'A repeatable reading cue across lists and details without painted rows.',
    con: 'Several rails near one another can still feel busy, especially in a dense list.',
  },
  {
    id: 'blueprint-ledger', name: 'Blueprint Ledger', primary: '#314758', context: '#475A54', darkPrimary: '#B5CADF', darkContext: '#B9CBC1',
    surface: 'cool', status: 'dot', chart: 'ledger',
    rule: 'Use ink-blue actions and a green-gray contextual tier. On the chart, separate Paid forest green from Booked teal while keeping the stage order.',
    pro: 'The clearest financial comparison when adjacent Paid and Booked segments look too similar.',
    con: 'Cooler than the brand board, and existing chart readers would need to learn the revised colors.',
  },
  {
    id: 'soft-status-chips', name: 'Soft Status Chips', primary: '#304B56', context: '#4C6169', darkPrimary: '#AAC8D1', darkContext: '#BED0D6',
    surface: 'paper', status: 'chip',
    rule: 'Use a slight wash inside a single small, labeled status chip. Keep all table rows, summaries, and type labels on neutral surfaces.',
    pro: 'Status is easier to spot at the top of a booking or in a short work queue.',
    con: 'Even subtle chips add up across long lists or when multiple states are shown per record.',
  },
  {
    id: 'charcoal-frame', name: 'Charcoal Frame', primary: '#355B60', context: '#516162', darkPrimary: '#A5CBCE', darkContext: '#C2D1CF',
    surface: 'stone', status: 'dot', frame: 'charcoal',
    rule: 'Confine charcoal to the header frame. Keep the workspace neutral with a deep teal main action and outlined comments.',
    pro: 'Makes the brand more recognizable without bringing strong color into working rows and cards.',
    con: 'A stronger frame can pull attention toward the shell, particularly on a smaller display.',
  },
] satisfies ColorStandard[]
