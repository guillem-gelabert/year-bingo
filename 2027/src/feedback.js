// Each square has its own wording for each kind of feedback, including on reload.
const phrases = {
  double: [
    'això són dues coses', 'dues dins una?', 'aquí hi ha dues apostes',
    'això fa doblet', 'una casella, dues jugades', 'i si només en passa una?',
    'dues de cop?', 'totes dues han de passar?', 'això són dues caselles, no?',
  ],
  meaning: [
    'Durà lió. Què hi compta?', 'Què vols dir, exactament?', 'Això com ho puntuarem?',
    'On posam la retxa?', 'Què donam per bo?', 'Quan diràs «l’he encertada»?',
    'Què ha de passar, en concret?', 'Què quedaria defora?', 'I què valdria per un sí?',
  ],
  measure: [
    'Quant és prou?', 'Amb què ho compares?', 'Quina xifra compta?',
    'Com ho mesuram?', 'A partir de quant?', 'On poses el llistó?',
    'Quina és la marca?', 'Quin mínim demanes?', 'Quin número et faria guanyar?',
  ],
  evidence: [
    'Com ho sabrem?', 'Qui ho podrà confirmar?', 'On ho comprovam?',
    'Quina pista tendrem?', 'Qui en donarà fe?', 'Quina prova compta?',
    'A qui ho demanam?', 'D’on trauràs la prova?', 'Què ens ho demostrarà?',
  ],
  high: [
    'vas sobre segur', 'poc t’hi jugues', 'aquesta sembla feta',
    'quina aposta més prudent', 'aquesta fa bon fer', 'jugues amb avantatge',
    'una de ben probable', 'poca sorpresa, aquí', 'aquesta fa cara de sí',
  ],
  low: [
    'jugues fort tu eh', 't’hi atreveixes, eh?', 'si l’encertes, té mèrit',
    'aquesta sí que és fina', 'això seria gros', 'aquí t’hi banyes',
    'quina aposta més valenta', 'aquesta va contra pronòstic', 'si passa, me’n recordaré',
  ],
};
export const wordingCategories = ['double', 'meaning', 'measure', 'evidence'];

export function boardFeedback(square, category, likelihood) {
  return {
    wordingHint: category ? phrases[category][square - 1] : null,
    probabilityHint: phrases[likelihood]?.[square - 1] ?? null,
    likelihood,
  };
}
