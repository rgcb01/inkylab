/**
 * Pedido de "llevar el foco a un campo del inspector" desde un comando
 * (p. ej. Insertar › Encabezado): el inspector se muestra, abre la sección
 * del campo y lo enfoca. `n` cambia en cada pedido para que repetir el
 * mismo campo vuelva a funcionar.
 */
let request = $state<{ fieldId: string; n: number } | null>(null);

export const inspectorRequest = {
  get current() {
    return request;
  },
  focus(fieldId: string) {
    request = { fieldId, n: (request?.n ?? 0) + 1 };
  },
};
