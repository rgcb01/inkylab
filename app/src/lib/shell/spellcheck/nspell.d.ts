// Tipos mínimos de nspell 2.1 (MIT), solo lo que usa el revisor
// ortográfico (spell.worker.ts). Comprobados contra lib/index.js del
// paquete: `nspell(aff, dic)`, `correct`, `suggest`, `add`.
declare module "nspell" {
  interface NSpell {
    correct(word: string): boolean;
    suggest(word: string): string[];
    add(word: string, model?: string): NSpell;
  }
  function nspell(aff: string, dic?: string): NSpell;
  export default nspell;
}
