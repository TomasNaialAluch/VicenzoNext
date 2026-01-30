"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, User as FirebaseUser } from "firebase/auth"
import { firebaseAuth, firebaseDb } from "@/lib/firebase/client"
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore"
import { Button } from "@/components/ui/button"
import { Mail, Lock, User, ArrowLeft, Store } from "lucide-react"

export default function UserPage() {
  const router = useRouter()
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Función helper para crear/verificar documento de usuario en Firestore
  const ensureUserDocument = async (user: FirebaseUser, additionalData?: { displayName?: string }) => {
    console.log("🔍 ensureUserDocument - Iniciando", {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      additionalData
    })

    const userDocRef = doc(firebaseDb, "users", user.uid)
    const userDocSnap = await getDoc(userDocRef)

    // Solo crear el documento si no existe
    if (!userDocSnap.exists()) {
      console.log("📝 Creando nuevo documento de usuario")
      const userData = {
        email: user.email || "",
        displayName: additionalData?.displayName || user.displayName || "",
        phone: user.phoneNumber || "",
        photoURL: user.photoURL || "",
        role: "",
        createdAt: serverTimestamp(),
        addresses: [],
      }
      console.log("📤 Datos a guardar:", userData)
      await setDoc(userDocRef, userData)
      console.log("✅ Documento creado exitosamente")
    } else {
      console.log("📋 Documento ya existe, verificando photoURL")
      const existingData = userDocSnap.data()
      console.log("📊 Datos existentes:", {
        tienePhotoURL: !!existingData.photoURL,
        photoURLExistente: existingData.photoURL,
        photoURLUsuario: user.photoURL
      })
      
      // Si el documento existe pero no tiene photoURL y el usuario sí lo tiene, actualizarlo
      if (!existingData.photoURL && user.photoURL) {
        console.log("🔄 Actualizando photoURL en documento existente")
        await setDoc(userDocRef, {
          ...existingData,
          photoURL: user.photoURL,
        }, { merge: true })
        console.log("✅ photoURL actualizado")
      } else {
        console.log("ℹ️ No se necesita actualizar photoURL")
      }
    }
  }

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(firebaseAuth, email, password)
        router.push("/store")
      } else {
        // Crear usuario en Authentication
        const userCredential = await createUserWithEmailAndPassword(firebaseAuth, email, password)
        const user = userCredential.user

        // Crear documento en Firestore usando la función helper
        await ensureUserDocument(user, { displayName: name })

        router.push("/store")
      }
    } catch (err: any) {
      setError(err.message || "Error al autenticar")
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setError("")
    setLoading(true)

    try {
      const provider = new GoogleAuthProvider()
      const userCredential = await signInWithPopup(firebaseAuth, provider)
      const user = userCredential.user

      // Crear documento en Firestore usando la función helper
      await ensureUserDocument(user)

      router.push("/store")
    } catch (err: any) {
      setError(err.message || "Error al autenticar con Google")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f5dc] flex items-center justify-center py-12 px-4 relative">
      {/* Botón flotante de volver a la tienda */}
      <Link 
        href="/store" 
        className="fixed top-6 left-6 z-50 group"
      >
        <Button className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-full px-6 py-3 font-[var(--font-playfair)] font-semibold flex items-center gap-2 group-hover:scale-105">
          <Store className="h-5 w-5 group-hover:animate-pulse" />
          <span>Ver Menú</span>
        </Button>
      </Link>

      <div className="w-full max-w-md">
        {/* Logo y título */}
        <div className="text-center mb-8">
          
          <div className="relative inline-block mb-4">
            <Image 
              src="/images/logo.jpg" 
              alt="Pasta Vicenzo" 
              width={80}
              height={80}
              className="rounded-full mx-auto"
            />
          </div>
          <h1 className="font-[var(--font-italianno)] text-4xl text-[#dc2626] mb-2">
            Pasta Vicenzo
          </h1>
          <p className="font-[var(--font-playfair)] text-sm text-gray-600">
            {isLogin ? "Inicia sesión en tu cuenta" : "Crea una cuenta nueva"}
          </p>
        </div>

        {/* Card de autenticación */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-8">
          {/* Tabs Login/Registro */}
          <div className="flex gap-2 mb-6 border-b border-gray-200">
            <button
              onClick={() => {
                setIsLogin(true)
                setError("")
              }}
              className={`flex-1 py-3 text-sm font-[var(--font-playfair)] transition-colors ${
                isLogin
                  ? "text-[#dc2626] border-b-2 border-[#dc2626] font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              onClick={() => {
                setIsLogin(false)
                setError("")
              }}
              className={`flex-1 py-3 text-sm font-[var(--font-playfair)] transition-colors ${
                !isLogin
                  ? "text-[#dc2626] border-b-2 border-[#dc2626] font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Registrarse
            </button>
          </div>

          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700 font-[var(--font-playfair)]">
              {error}
            </div>
          )}

          {/* Formulario Email/Password */}
          <form onSubmit={handleEmailAuth} className="space-y-4 mb-6">
            {!isLogin && (
              <div>
                <label className="block text-sm font-[var(--font-playfair)] text-gray-700 mb-2">
                  Nombre completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#dc2626] focus:border-transparent font-[var(--font-playfair)] text-gray-900"
                    placeholder="Tu nombre"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-[var(--font-playfair)] text-gray-700 mb-2">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#dc2626] focus:border-transparent font-[var(--font-playfair)] text-gray-900"
                  placeholder="tu@email.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-[var(--font-playfair)] text-gray-700 mb-2">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#dc2626] focus:border-transparent font-[var(--font-playfair)] text-gray-900"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#dc2626] hover:bg-[#dc2626]/90 text-white py-3 rounded-lg font-[var(--font-playfair)] font-semibold"
            >
              {loading ? "Cargando..." : isLogin ? "Iniciar Sesión" : "Crear Cuenta"}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500 font-[var(--font-playfair)]">O continúa con</span>
            </div>
          </div>

          {/* Google Sign In */}
          <Button
            onClick={handleGoogleSignIn}
            disabled={loading}
            variant="outline"
            className="w-full border-2 border-gray-300 hover:border-[#dc2626] hover:bg-gray-50 py-3 rounded-lg font-[var(--font-playfair)] text-gray-700 hover:text-gray-900"
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continuar con Google
          </Button>
        </div>

        {/* Footer */}
        <p className="text-center mt-6 text-sm text-gray-600 font-[var(--font-playfair)]">
          Al continuar, aceptas nuestros{" "}
          <Link href="#" className="text-[#dc2626] hover:underline">
            Términos de Servicio
          </Link>{" "}
          y{" "}
          <Link href="#" className="text-[#dc2626] hover:underline">
            Política de Privacidad
          </Link>
        </p>
      </div>
    </div>
  )
}

