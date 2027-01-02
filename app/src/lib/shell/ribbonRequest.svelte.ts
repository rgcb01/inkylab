/**
 * Pedido de pestaña de la cinta: un comando que acaba de crear su objeto
 * (Insertar › Molécula, ADR-0114) pide ver su pestaña contextual. Las
 * contextuales nunca se activan solas; esta es la excepción, porque el
 * usuario pidió justo eso. AppShell lo atiende en cuanto la pestaña existe.
 */
export const ribbonRequest = $state<{ tab: string | null }>({ tab: null });
