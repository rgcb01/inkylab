/**
 * Edición del alumno o del profesor (ADR-0088). En la del alumno las
 * soluciones de los problemas (`problemSolution`) no salen: ni en la hoja,
 * ni al imprimir, ni al exportar. Lo que se ve es lo que se imprime, así
 * que la paginación sigue a la edición. Es un ajuste de la vista, no del
 * archivo: se recuerda en este equipo.
 */
export type Edition = "student" | "teacher";

const KEY = "engnb.edition";

function stored(): Edition {
  try {
    return localStorage.getItem(KEY) === "teacher" ? "teacher" : "student";
  } catch {
    return "student";
  }
}

let current = $state<Edition>(stored());
const listeners = new Set<() => void>();

function apply() {
  if (typeof document !== "undefined") document.documentElement.dataset.edition = current;
}
apply();

export const edition = {
  get value(): Edition {
    return current;
  },
  get showSolutions(): boolean {
    return current === "teacher";
  },
  set(next: Edition) {
    if (next === current) return;
    current = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* sin almacenamiento: dura la sesión */
    }
    apply();
    for (const l of listeners) l();
  },
  /** Para repaginar cuando cambia. Devuelve cómo dejar de escuchar. */
  onChange(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
