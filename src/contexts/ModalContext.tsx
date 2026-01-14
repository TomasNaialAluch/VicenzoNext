"use client"

import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { setModalContext } from "@/lib/modal"

interface ModalOptions {
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  onConfirm?: () => void
  onCancel?: () => void
  variant?: "default" | "destructive"
}

interface ModalContextType {
  showModal: (options: ModalOptions) => Promise<boolean>
}

const ModalContext = createContext<ModalContextType | undefined>(undefined)

export function ModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [modalOptions, setModalOptions] = useState<ModalOptions | null>(null)
  const [resolvePromise, setResolvePromise] = useState<((value: boolean) => void) | null>(null)

  const showModal = useCallback((options: ModalOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setModalOptions(options)
      setResolvePromise(() => resolve)
      setOpen(true)
    })
  }, [])

  // Registrar el contexto globalmente para reemplazar window.confirm y window.alert
  useEffect(() => {
    setModalContext({ showModal })
  }, [showModal])

  const handleConfirm = () => {
    if (modalOptions?.onConfirm) {
      modalOptions.onConfirm()
    }
    if (resolvePromise) {
      resolvePromise(true)
    }
    setOpen(false)
    setModalOptions(null)
    setResolvePromise(null)
  }

  const handleCancel = () => {
    if (modalOptions?.onCancel) {
      modalOptions.onCancel()
    }
    if (resolvePromise) {
      resolvePromise(false)
    }
    setOpen(false)
    setModalOptions(null)
    setResolvePromise(null)
  }

  return (
    <ModalContext.Provider value={{ showModal }}>
      {children}
      <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && handleCancel()}>
        <AlertDialogContent className="sm:max-w-[425px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">
              {modalOptions?.title || "Confirmar"}
            </AlertDialogTitle>
            <AlertDialogDescription className="font-[var(--font-playfair)] text-gray-600">
              {modalOptions?.description || ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {modalOptions?.cancelText !== undefined && (
              <AlertDialogCancel onClick={handleCancel} className="font-[var(--font-playfair)]">
                {modalOptions.cancelText}
              </AlertDialogCancel>
            )}
            <AlertDialogAction
              onClick={handleConfirm}
              className={
                modalOptions?.variant === "destructive"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-[#dc2626] hover:bg-[#dc2626]/90"
              }
            >
              {modalOptions?.confirmText || "Aceptar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ModalContext.Provider>
  )
}

export function useModal() {
  const context = useContext(ModalContext)
  if (context === undefined) {
    throw new Error("useModal debe usarse dentro de ModalProvider")
  }
  return context
}

