/**
 * Helper para mostrar modales personalizados en lugar de los del navegador
 * Este archivo debe ser importado al inicio de la aplicación para reemplazar
 * window.confirm y window.alert
 */

let modalContext: { showModal: (options: any) => Promise<boolean> } | null = null

export function setModalContext(context: { showModal: (options: any) => Promise<boolean> }) {
  modalContext = context
}

export async function customConfirm(
  message: string,
  title: string = "Confirmar",
  confirmText: string = "Confirmar",
  cancelText: string = "Cancelar"
): Promise<boolean> {
  if (!modalContext) {
    // Fallback al confirm del navegador si no hay contexto
    return window.confirm(message)
  }

  return modalContext.showModal({
    title,
    description: message,
    confirmText,
    cancelText,
  })
}

export async function customAlert(
  message: string,
  title: string = "Aviso"
): Promise<void> {
  if (!modalContext) {
    // Fallback al alert del navegador si no hay contexto
    window.alert(message)
    return
  }

  await modalContext.showModal({
    title,
    description: message,
    confirmText: "Aceptar",
    cancelText: undefined,
  })
}




