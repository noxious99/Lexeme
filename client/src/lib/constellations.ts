/* ============================================================
   The map of meaning.

   Every shared word sits in one constellation: the handful of words you
   might reach for to say roughly the same thing. That is also how the exam
   tests them. Sentence equivalence is a search for two neighbours, and most
   wrong answers are words from the constellation next door.

   Constellations come in pairs. The two sides of a pair are placed facing
   each other across the sky, so a word's opposite is always straight over
   the middle. `opposed` is false where a pair only shares the space and
   is not a true contrast; nothing is then said about opposites.

   These are neighbourhoods, not lists of synonyms, and the interface is
   careful to say so.
   ============================================================ */

type Side = { name: string; words: string }
type Pair = { opposed: boolean; sides: [Side, Side] }

const PAIRS: Pair[] = [
  {
    opposed: true,
    sides: [
      { name: 'Says too much', words: 'garrulous loquacious verbose voluble prolix digress' },
      { name: 'Says very little', words: 'laconic reticent taciturn succinct pithy tacit implicit' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Clear to see', words: 'lucid pellucid cogent incisive elucidate delineate eloquent patent conspicuous salient accentuate' },
      { name: 'Hard to make out', words: 'opaque abstruse arcane esoteric recondite inscrutable enigmatic nebulous obfuscate convoluted conundrum elusive ineffable amorphous' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Praise and honour', words: 'laudable approbation extol accolade venerate reverent deference eminent exemplary paragon' },
      { name: 'Running someone down', words: 'denigrate disparage deride malign vilify calumny impugn pejorative stigmatize relegate undermine ignominious' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Flattery and coaxing', words: 'obsequious fawning sycophant adulation cajole beguile euphemism' },
      { name: 'A dressing-down', words: 'castigate excoriate lambaste upbraid admonish harangue tirade diatribe invective vituperate vituperative polemical' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Soothing it', words: 'assuage mitigate ameliorate appease mollify placate propitiate conciliatory alleviate palliate panacea' },
      { name: 'Stirring it up', words: 'exacerbate foment goad galvanize antagonize catalyst elicit engender precipitate' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Does harm', words: 'deleterious pernicious insidious noxious virulent inimical impair adulterate egregious' },
      { name: 'Does no harm', words: 'innocuous benign salubrious pristine beneficent' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Open and honest', words: 'ingenuous artless guileless candor veracious probity impartial' },
      { name: 'Deceit', words: 'mendacious chicanery duplicity dissemble perfidious specious spurious fallacious belie furtive surreptitious abscond venal' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Will not budge', words: 'intransigent intractable recalcitrant obdurate obstinate implacable adamant refractory obstreperous fractious restive dogmatic' },
      { name: 'Easily bent', words: 'malleable tractable amenable acquiesce compliant concede condone' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Never changes', words: 'immutable irrevocable inveterate steadfast resolute tenacious inherent endemic extant' },
      { name: 'Always changing', words: 'capricious volatile mercurial fickle whimsical vacillate sporadic itinerant' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Grows and spreads', words: 'burgeon proliferate disseminate promulgate pervasive ubiquitous inundate' },
      { name: 'Fades away', words: 'abate wane flag attenuate curtail tenuous ephemeral transient evanescent precarious implode' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'More than enough', words: 'copious plethora prodigious superfluous gratuitous extraneous voracious' },
      { name: 'Goes without', words: 'dearth parsimony frugal abstemious ascetic austere abstain indigent desiccate' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Gives freely', words: 'munificent magnanimous largesse prodigal profligate forbearance' },
      { name: 'Wants it all', words: 'avarice covet appropriate supplant' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Full of fire', words: 'zealous fervent alacrity ebullient vehement vociferous strident visceral' },
      { name: 'Out of energy', words: 'enervate lassitude lethargic languid torpid soporific indolent feckless' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Just beginning', words: 'nascent inchoate fledgling harbinger auspicious precocious' },
      { name: 'Lying still', words: 'quiescent dormant latent inert abeyance dilatory' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Bold as brass', words: 'audacious intrepid brazen effrontery hubris imperious flagrant' },
      { name: 'Loses nerve', words: 'craven diffident trepidation demur contrite discomfit' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Takes great care', words: 'meticulous assiduous fastidious punctilious scrupulous exacting pedantic judicious prudent' },
      { name: 'Takes no care', words: 'cursory perfunctory inadvertent imprudent impetuous desultory' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Sharp mind', words: 'acumen sagacious prescient discern erudite adroit deft connoisseur extrapolate' },
      { name: 'Easily fooled', words: 'credulous gullible fatuous quixotic sanguine complacent' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Dull and stale', words: 'banal insipid hackneyed pedestrian prosaic mundane platitude derivative' },
      { name: 'Showy', words: 'grandiloquent bombastic florid ornate ostentatious hyperbole rhetoric pungent aesthetic' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Not taking it seriously', words: 'facetious levity flippant frivolous glib blithe' },
      { name: 'Gloom and complaint', words: 'morose lugubrious querulous umbrage nadir cynical' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Spoiling for a fight', words: 'bellicose pugnacious truculent contentious irascible' },
      { name: 'Unmoved', words: 'stolid impassive phlegmatic indifferent apathy callous aloof inured impervious nonchalant equanimity aplomb' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Good company', words: 'gregarious affable congenial urbane cosmopolitan decorum propriety' },
      { name: 'Bad blood', words: 'antipathy enmity aversion misanthrope acrimony rancorous asperity acerbic caustic sardonic boorish churlish' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Backing it up', words: 'bolster buttress corroborate vindicate exculpate exonerate aver burnish' },
      { name: 'Taking it back', words: 'recant repudiate abjure rescind eschew jettison gainsay refute' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Standing in the way', words: 'impede forestall preclude obviate proscribe deterrent' },
      { name: 'Making it work', words: 'facilitate efficacy viable expedient pragmatic empirical apprise didactic' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Does not belong', words: 'anomalous aberrant anachronism incongruous disparate discordant dissonance cacophony tangential' },
      { name: 'Fits together', words: 'commensurate germane analogous felicitous tantamount amalgamate coalesce aggregate compendium eclectic' },
    ],
  },
  {
    opposed: true,
    sides: [
      { name: 'Breaks the mould', words: 'flout iconoclast heresy heterodox subversive maverick idiosyncratic autonomous' },
      { name: 'A narrow view', words: 'insular parochial bucolic' },
    ],
  },
  {
    opposed: false,
    sides: [
      { name: 'Two ways to read it', words: 'equivocal ambiguous ambivalent equivocate prevaricate paradox dichotomy nuance dubious incredulous confound' },
      { name: 'Hard going', words: 'arduous onerous exigent problematic futile' },
    ],
  },
  {
    opposed: false,
    sides: [
      { name: 'Leanings', words: 'propensity penchant predilection emulate' },
      { name: 'Luck and fairness', words: 'fortuitous egalitarian' },
    ],
  },
]

export type Constellation = {
  id: number
  name: string
  words: string[]
  /** the constellation facing it, when the two really are a contrast */
  opposite: number | null
}

/** Sides of pair n are constellations 2n and 2n + 1. */
export const CONSTELLATIONS: Constellation[] = PAIRS.flatMap((pair, p) =>
  pair.sides.map((side, s) => ({
    id: p * 2 + s,
    name: side.name,
    words: side.words.split(' '),
    opposite: pair.opposed ? p * 2 + (1 - s) : null,
  })),
)

const HOME = new Map(CONSTELLATIONS.flatMap((c) => c.words.map((w) => [w, c.id] as const)))

/** Which constellation a word is in; null for words the learner added. */
export const constellationOf = (word: string): Constellation | null => {
  const id = HOME.get(word)
  return id === undefined ? null : CONSTELLATIONS[id]
}
