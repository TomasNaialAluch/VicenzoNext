"use client"

import { useAuth } from "@/contexts/AuthContext"
import { useModal } from "@/contexts/ModalContext"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { doc, getDoc, updateDoc, collection, query, where, orderBy, getDocs } from "firebase/firestore"
import { firebaseDb } from "@/lib/firebase/client"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, User, Mail, Phone, MapPin, LogOut, Edit, Shield, Home, Plus, Trash2, Store, Package, Calendar, Clock, ChevronDown, ChevronUp, ExternalLink, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface UserAddress {
  id: string
  name: string
  street: string
  city: string
  zipCode?: string
  isDefault: boolean
  notes?: string
}

interface UserData {
  type?: string
  zipCode?: string
  createdAt?: any
  displayName?: string
  email?: string
  phone?: string
  photoURL?: string
  role?: string
  addresses?: UserAddress[]
}

interface OrderItem {
  productId: string
  productName: string
  variantId?: string
  variantLabel?: string
  quantity: number
  price: number
  subtotal: number
}

interface Order {
  id: string
  orderNumber: string
  items: OrderItem[]
  subtotal: number
  total: number
  address: UserAddress | null
  phone: string
  deliveryDate: string
  deliveryTime: string
  status: string
  createdAt: any
  updatedAt: any
}

export default function UserProfilePage() {
  const { user, logout, loading: authLoading } = useAuth()
  const { showModal } = useModal()
  const router = useRouter()
  const [userData, setUserData] = useState<UserData | null>(null)
  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersExpanded, setOrdersExpanded] = useState(false)
  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [addAddressOpen, setAddAddressOpen] = useState(false)
  const [editAddressOpen, setEditAddressOpen] = useState<string | null>(null)
  
  // Form states
  const [formData, setFormData] = useState({
    displayName: "",
    phone: "",
    zipCode: "",
    type: "home",
  })
  
  const [addressForm, setAddressForm] = useState<UserAddress>({
    id: "",
    name: "",
    street: "",
    city: "",
    zipCode: "",
    isDefault: false,
    notes: "",
  })

  const loadUserData = async () => {
    if (!user) {
      return
    }

    try {
      console.log("🔍 loadUserData - Cargando datos del usuario", {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL
      })

      const userDocRef = doc(firebaseDb, "users", user.uid)
      const userDocSnap = await getDoc(userDocRef)
      
      if (userDocSnap.exists()) {
        const data = userDocSnap.data() as UserData
        console.log("📋 Datos del documento en Firestore:", {
          email: data.email,
          displayName: data.displayName,
          photoURL: data.photoURL,
          tienePhotoURL: !!data.photoURL
        })
        setUserData(data)
        setFormData({
          displayName: data.displayName || user.displayName || "",
          phone: data.phone || user.phoneNumber || "",
          zipCode: data.zipCode || "",
          type: data.type || "home",
        })
      } else {
        console.log("⚠️ No existe documento en Firestore, usando datos de Auth")
        // Si no existe el documento, inicializar con datos de Auth
        setFormData({
          displayName: user.displayName || "",
          phone: user.phoneNumber || "",
          zipCode: "",
          type: "home",
        })
      }
    } catch (error) {
      console.error("❌ Error cargando datos del usuario:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Esperar a que termine la carga de autenticación
    if (authLoading) {
      return
    }

    // Si no hay usuario después de cargar, redirigir
    if (!user) {
      router.push("/user")
      return
    }

    // Cargar datos del usuario
    loadUserData()
    
    // Cargar pedidos del usuario
    loadUserOrders()
  }, [user, authLoading, router])

  const loadUserOrders = async () => {
    if (!user) {
      setOrdersLoading(false)
      return
    }

    try {
      const ordersRef = collection(firebaseDb, "orders")
      const ordersQuery = query(
        ordersRef,
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      )
      const ordersSnapshot = await getDocs(ordersQuery)

      const ordersData: Order[] = []
      ordersSnapshot.forEach((doc) => {
        const data = doc.data()
        ordersData.push({
          id: doc.id,
          orderNumber: data.orderNumber || "",
          items: (data.items || []).map((item: any) => ({
            productId: item.productId || "",
            productName: item.productName || "",
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            quantity: item.quantity || 0,
            price: item.price || 0,
            subtotal: item.subtotal || (item.price || 0) * (item.quantity || 0),
          })),
          subtotal: data.subtotal || 0,
          total: data.total || data.subtotal || 0,
          address: data.address || null,
          phone: data.phone || "",
          deliveryDate: data.deliveryDate || "",
          deliveryTime: data.deliveryTime || "",
          status: data.status || "pending",
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        })
      })
      setOrders(ordersData)
    } catch (error) {
      console.error("Error cargando pedidos:", error)
    } finally {
      setOrdersLoading(false)
    }
  }

  // Mostrar loading mientras se verifica la autenticación
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#f5f5dc] flex items-center justify-center">
        <div className="text-center">
          <p className="font-[var(--font-playfair)] text-gray-600">Cargando...</p>
        </div>
      </div>
    )
  }

  // Si no hay usuario después de cargar, no renderizar (ya se redirige en useEffect)
  if (!user) {
    return null
  }

  const handleLogout = async () => {
    await logout()
    router.push("/store")
  }

  const handleSaveProfile = async () => {
    if (!user) return

    try {
      const userDocRef = doc(firebaseDb, "users", user.uid)
      await updateDoc(userDocRef, {
        displayName: formData.displayName,
        phone: formData.phone,
        zipCode: formData.zipCode,
        type: formData.type,
      })
      
      await loadUserData()
      setEditProfileOpen(false)
    } catch (error) {
      console.error("Error guardando perfil:", error)
    }
  }

  const handleAddAddress = async () => {
    if (!user) return

    try {
      const newAddress: UserAddress = {
        ...addressForm,
        id: Date.now().toString(),
      }

      const currentAddresses = userData?.addresses || []
      
      // Si es la primera dirección o se marca como default, marcar como default
      if (newAddress.isDefault || currentAddresses.length === 0) {
        newAddress.isDefault = true
        // Desmarcar otras direcciones como default
        currentAddresses.forEach(addr => {
          addr.isDefault = false
        })
      }

      const userDocRef = doc(firebaseDb, "users", user.uid)
      await updateDoc(userDocRef, {
        addresses: [...currentAddresses, newAddress],
      })
      
      await loadUserData()
      setAddAddressOpen(false)
      setAddressForm({
        id: "",
        name: "",
        street: "",
        city: "",
        zipCode: "",
        isDefault: false,
        notes: "",
      })
    } catch (error) {
      console.error("Error agregando dirección:", error)
    }
  }

  const handleEditAddress = async () => {
    if (!user || !editAddressOpen) return

    try {
      const currentAddresses = userData?.addresses || []
      const updatedAddresses = currentAddresses.map(addr => {
        if (addr.id === editAddressOpen) {
          return addressForm
        }
        // Si se marca como default, desmarcar otras
        if (addressForm.isDefault && addr.id !== editAddressOpen) {
          return { ...addr, isDefault: false }
        }
        return addr
      })

      const userDocRef = doc(firebaseDb, "users", user.uid)
      await updateDoc(userDocRef, {
        addresses: updatedAddresses,
      })
      
      await loadUserData()
      setEditAddressOpen(null)
      setAddressForm({
        id: "",
        name: "",
        street: "",
        city: "",
        zipCode: "",
        isDefault: false,
        notes: "",
      })
    } catch (error) {
      console.error("Error editando dirección:", error)
    }
  }

  const handleDeleteAddress = async (addressId: string) => {
    if (!user) return
    
    const confirmed = await showModal({
      title: "Eliminar Dirección",
      description: "¿Estás seguro de eliminar esta dirección? Esta acción no se puede deshacer.",
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      variant: "destructive",
    })

    if (!confirmed) return

    try {
      const currentAddresses = userData?.addresses || []
      const filteredAddresses = currentAddresses.filter(addr => addr.id !== addressId)
      
      // Si se eliminó la dirección default y quedan direcciones, marcar la primera como default
      if (filteredAddresses.length > 0 && !filteredAddresses.some(addr => addr.isDefault)) {
        filteredAddresses[0].isDefault = true
      }

      const userDocRef = doc(firebaseDb, "users", user.uid)
      await updateDoc(userDocRef, {
        addresses: filteredAddresses,
      })
      
      await loadUserData()
    } catch (error) {
      console.error("Error eliminando dirección:", error)
    }
  }

  const openEditAddress = (address: UserAddress) => {
    setAddressForm(address)
    setEditAddressOpen(address.id)
  }

  const displayName = userData?.displayName || user.displayName || "Usuario"
  const email = userData?.email || user.email || ""
  const phone = userData?.phone || user.phoneNumber || ""
  const photoURL = userData?.photoURL || user.photoURL || ""
  const addresses = userData?.addresses || []

  console.log("🖼️ PhotoURL calculado para mostrar:", {
    photoURLFinal: photoURL,
    userDataPhotoURL: userData?.photoURL,
    userPhotoURL: user?.photoURL,
    tieneUserData: !!userData,
    tienePhotoURL: !!photoURL
  })

  return (
    <div className="min-h-screen bg-[#f5f5dc]">
      {/* Botón flotante de volver a la tienda */}
      <Link 
        href="/store" 
        className="fixed top-6 left-6 z-50 group"
      >
        <Button className="bg-white hover:bg-gray-50 text-[#dc2626] border-2 border-[#dc2626] shadow-lg hover:shadow-xl transition-all duration-300 rounded-full px-6 py-3 font-[var(--font-playfair)] font-semibold flex items-center gap-2 group-hover:scale-105">
          <Store className="h-5 w-5 group-hover:animate-pulse" />
          <span>Ver Menú</span>
        </Button>
      </Link>

      {/* Header */}
      <header className="bg-[#dc2626] text-white py-8 md:py-10">
        <div className="container mx-auto px-4">
          <div className="text-center">
            <h1 className="font-[var(--font-italianno)] text-4xl md:text-5xl mb-2">
              Mi Perfil
            </h1>
            <p className="font-[var(--font-playfair)] text-sm text-white/85">
              Gestiona tu información personal
            </p>
          </div>
        </div>
      </header>

      {/* Contenido */}
      <main className="container mx-auto px-4 py-8 md:py-12">
        <div className="max-w-2xl mx-auto">
          {/* Card de perfil */}
          <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6 md:p-8 mb-6">
            {/* Foto y nombre */}
            <div className="text-center mb-8 pb-8 border-b border-gray-200">
              <div className="relative inline-block mb-4">
                {photoURL ? (
                  <img
                    src={photoURL}
                    alt={displayName}
                    width={120}
                    height={120}
                    className="rounded-full mx-auto border-4 border-[#dc2626] w-[120px] h-[120px] object-cover"
                    onError={(e) => {
                      console.error("❌ Error cargando imagen:", photoURL)
                      e.currentTarget.style.display = 'none'
                    }}
                    onLoad={() => {
                      console.log("✅ Imagen cargada exitosamente:", photoURL)
                    }}
                  />
                ) : (
                  <div className="w-30 h-30 rounded-full bg-[#dc2626] flex items-center justify-center mx-auto border-4 border-[#dc2626]">
                    <span className="text-white text-4xl font-[var(--font-playfair)] font-bold">
                      {displayName[0].toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
              <h2 className="font-[var(--font-playfair)] text-2xl md:text-3xl font-semibold text-[#dc2626] mb-2">
                {displayName}
              </h2>
              {userData?.role && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#dc2626]/10 rounded-full mb-2">
                  <Shield className="h-3 w-3 text-[#dc2626]" />
                  <span className="font-[var(--font-playfair)] text-xs text-[#dc2626] uppercase">
                    {userData.role}
                  </span>
                </div>
              )}
              {email && (
                <p className="font-[var(--font-playfair)] text-sm text-gray-600">
                  {email}
                </p>
              )}
            </div>

            {/* Información del usuario */}
            {loading ? (
              <div className="text-center py-8">
                <p className="font-[var(--font-playfair)] text-gray-600">Cargando información...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                  <Mail className="h-5 w-5 text-[#dc2626] mt-0.5" />
                  <div className="flex-1">
                    <p className="font-[var(--font-playfair)] text-xs text-gray-500 uppercase tracking-wide mb-1">
                      Email
                    </p>
                    <p className="font-[var(--font-playfair)] text-base text-gray-900">
                      {email || "No proporcionado"}
                    </p>
                  </div>
                </div>

                {phone && (
                  <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                    <Phone className="h-5 w-5 text-[#dc2626] mt-0.5" />
                    <div className="flex-1">
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 uppercase tracking-wide mb-1">
                        Teléfono
                      </p>
                      <p className="font-[var(--font-playfair)] text-base text-gray-900">
                        {phone}
                      </p>
                    </div>
                  </div>
                )}

                {userData?.zipCode && (
                  <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                    <MapPin className="h-5 w-5 text-[#dc2626] mt-0.5" />
                    <div className="flex-1">
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 uppercase tracking-wide mb-1">
                        Código Postal
                      </p>
                      <p className="font-[var(--font-playfair)] text-base text-gray-900">
                        {userData.zipCode}
                      </p>
                    </div>
                  </div>
                )}

                {userData?.type && (
                  <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                    <Home className="h-5 w-5 text-[#dc2626] mt-0.5" />
                    <div className="flex-1">
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 uppercase tracking-wide mb-1">
                        Tipo
                      </p>
                      <p className="font-[var(--font-playfair)] text-base text-gray-900 capitalize">
                        {userData.type}
                      </p>
                    </div>
                  </div>
                )}

                {userData?.createdAt && (
                  <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                    <User className="h-5 w-5 text-[#dc2626] mt-0.5" />
                    <div className="flex-1">
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 uppercase tracking-wide mb-1">
                        Miembro desde
                      </p>
                      <p className="font-[var(--font-playfair)] text-base text-gray-900">
                        {userData.createdAt.toDate ? 
                          userData.createdAt.toDate().toLocaleDateString('es-AR', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          }) :
                          new Date(userData.createdAt).toLocaleDateString('es-AR', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })
                        }
                      </p>
                    </div>
                  </div>
                )}

                {/* Direcciones */}
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-[var(--font-playfair)] text-lg font-semibold text-[#dc2626]">
                      Direcciones
                    </h3>
                    <Button
                      onClick={() => setAddAddressOpen(true)}
                      size="sm"
                      className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Agregar
                    </Button>
                  </div>
                  {addresses.length > 0 ? (
                    <div className="space-y-3">
                      {addresses.map((address) => (
                        <div
                          key={address.id}
                          className={`p-4 rounded-lg border-2 ${
                            address.isDefault
                              ? 'border-[#dc2626] bg-red-50'
                              : 'border-gray-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2 flex-1">
                              <MapPin className="h-4 w-4 text-[#dc2626]" />
                              <p className="font-[var(--font-playfair)] font-semibold text-gray-900">
                                {address.name}
                              </p>
                              {address.isDefault && (
                                <span className="px-2 py-0.5 bg-[#dc2626] text-white text-xs rounded font-[var(--font-playfair)]">
                                  Principal
                                </span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                onClick={() => openEditAddress(address)}
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                onClick={() => handleDeleteAddress(address.id)}
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <p className="font-[var(--font-playfair)] text-sm text-gray-700 mb-1">
                            {address.street}
                          </p>
                          <p className="font-[var(--font-playfair)] text-sm text-gray-600">
                            {address.city}{address.zipCode ? `, ${address.zipCode}` : ''}
                          </p>
                          {address.notes && (
                            <p className="font-[var(--font-playfair)] text-xs text-gray-500 italic mt-2">
                              {address.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                      <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                      <p className="font-[var(--font-playfair)] text-gray-500 mb-4">
                        No tienes direcciones guardadas
                      </p>
                      <Button
                        onClick={() => setAddAddressOpen(true)}
                        className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Agregar primera dirección
                      </Button>
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* Historial de Pedidos */}
          <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6 md:p-8 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-[var(--font-playfair)] text-xl font-semibold text-[#dc2626]">
                Historial de Pedidos
              </h3>
              <div className="flex items-center gap-2">
                {orders.length > 3 && (
                  <Link href="/orders">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#dc2626] hover:bg-[#dc2626]/10 font-[var(--font-playfair)]"
                    >
                      Ver Todos
                      <ExternalLink className="h-4 w-4 ml-1" />
                    </Button>
                  </Link>
                )}
                {orders.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setOrdersExpanded(!ordersExpanded)}
                    className="text-[#dc2626] hover:bg-[#dc2626]/10 font-[var(--font-playfair)]"
                  >
                    {ordersExpanded ? (
                      <>
                        <ChevronUp className="h-4 w-4 mr-1" />
                        Ocultar
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4 mr-1" />
                        Ver ({orders.length})
                      </>
                    )}
                  </Button>
                )}
                <Package className="h-5 w-5 text-[#dc2626]" />
              </div>
            </div>
            
            {ordersLoading ? (
              <div className="text-center py-8">
                <p className="font-[var(--font-playfair)] text-gray-600">Cargando pedidos...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-8">
                <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="font-[var(--font-playfair)] text-gray-600">
                  No tienes pedidos realizados aún
                </p>
                <Link href="/store" className="inline-block mt-4">
                  <Button className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]">
                    Ver Menú
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                {ordersExpanded ? (
                  <div className="space-y-4">
                    {orders.slice(0, 3).map((order) => (
                      <div
                        key={order.id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <Package className="h-4 w-4 text-[#dc2626]" />
                              <p className="font-[var(--font-playfair)] font-semibold text-gray-900">
                                Pedido #{order.orderNumber}
                              </p>
                            </div>
                            {order.createdAt && (
                              <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {order.createdAt.toDate 
                                  ? order.createdAt.toDate().toLocaleDateString('es-AR', {
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                  : new Date(order.createdAt).toLocaleDateString('es-AR', {
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                }
                              </p>
                            )}
                          </div>
                          <span className={`px-3 py-1 rounded-full text-xs font-[var(--font-playfair)] font-semibold ${
                            order.status === 'pending' 
                              ? 'bg-yellow-100 text-yellow-800'
                              : order.status === 'completed'
                              ? 'bg-green-100 text-green-800'
                              : order.status === 'cancelled'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {order.status === 'pending' ? 'Pendiente' 
                              : order.status === 'completed' ? 'Completado'
                              : order.status === 'cancelled' ? 'Cancelado'
                              : order.status}
                          </span>
                        </div>

                        <div className="mb-3">
                          <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                            Productos:
                          </p>
                          <div className="space-y-1">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between text-sm font-[var(--font-playfair)] text-gray-600">
                                <span>
                                  {item.quantity || 0}x {item.productName || 'Producto'}
                                  {item.variantLabel && ` (${item.variantLabel})`}
                                </span>
                                <span className="font-semibold">${(item.subtotal || 0).toLocaleString('es-AR')}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {order.deliveryDate && order.deliveryTime && (
                          <div className="mb-3 pt-3 border-t border-gray-100">
                            <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1 mb-1">
                              <Clock className="h-3 w-3" />
                              Entrega: {order.deliveryDate} - {order.deliveryTime}
                            </p>
                            {order.address && (
                              <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {order.address.street}, {order.address.city}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                          <p className="font-[var(--font-playfair)] text-sm text-gray-600">Total:</p>
                          <p className="font-[var(--font-playfair)] text-lg font-bold text-[#dc2626]">
                            ${(order.total || 0).toLocaleString('es-AR')}
                          </p>
                        </div>
                      </div>
                    ))}
                    {orders.length > 3 && (
                      <div className="text-center pt-4 border-t border-gray-200">
                        <Link href="/orders">
                          <Button
                            variant="outline"
                            className="border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626]/10 font-[var(--font-playfair)]"
                          >
                            Ver todos los pedidos ({orders.length})
                            <ExternalLink className="h-4 w-4 ml-2" />
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                    <p className="font-[var(--font-playfair)] text-gray-600 mb-2">
                      Tienes {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
                    </p>
                    <p className="font-[var(--font-playfair)] text-sm text-gray-500 mb-4">
                      {orders.length > 0 && orders[0].orderNumber && `Último pedido: #${orders[0].orderNumber}`}
                    </p>
                    <div className="flex gap-2 justify-center">
                      <Button
                        onClick={() => setOrdersExpanded(true)}
                        variant="outline"
                        className="border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626]/10 font-[var(--font-playfair)]"
                      >
                        Ver últimos 3 pedidos
                      </Button>
                      {orders.length > 3 && (
                        <Link href="/orders">
                          <Button
                            className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
                          >
                            Ver Todos
                            <ExternalLink className="h-4 w-4 ml-2" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Acciones */}
          <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6 md:p-8">
            <h3 className="font-[var(--font-playfair)] text-xl font-semibold text-[#dc2626] mb-4">
              Acciones
            </h3>
            <div className="space-y-3">
              <Button
                onClick={() => setEditProfileOpen(true)}
                variant="outline"
                className="w-full justify-start border-gray-300 hover:bg-gray-50"
              >
                <Edit className="mr-2 h-4 w-4" />
                Editar Perfil
              </Button>
              {userData?.role === "admin" && (
                <Link href="/admin" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626]/10"
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    Panel de Administración
                  </Button>
                </Link>
              )}
              <Button
                onClick={handleLogout}
                variant="outline"
                className="w-full justify-start border-red-300 text-red-600 hover:bg-red-50"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Cerrar Sesión
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[#dc2626] text-white py-6 mt-12">
        <div className="container mx-auto px-4 text-center">
          <p className="font-[var(--font-italianno)] text-2xl mb-1">Pasta Vicenzo</p>
          <p className="font-[var(--font-playfair)] text-xs text-white/80">
            &copy; {new Date().getFullYear()} Todos los derechos reservados
          </p>
        </div>
      </footer>

      {/* Dialog Editar Perfil */}
      <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">Editar Perfil</DialogTitle>
            <DialogDescription className="font-[var(--font-playfair)] text-gray-600">
              Actualiza tu información personal
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="displayName" className="font-[var(--font-playfair)]">Nombre completo</Label>
              <Input
                id="displayName"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                className="font-[var(--font-playfair)]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="font-[var(--font-playfair)]">Teléfono</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="font-[var(--font-playfair)]"
                placeholder="+54 911 1234-5678"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="zipCode" className="font-[var(--font-playfair)]">Código Postal</Label>
              <Input
                id="zipCode"
                value={formData.zipCode}
                onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                className="font-[var(--font-playfair)]"
                placeholder="1426"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="type" className="font-[var(--font-playfair)]">Tipo</Label>
              <select
                id="type"
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 font-[var(--font-playfair)]"
              >
                <option value="home">Casa</option>
                <option value="work">Trabajo</option>
                <option value="other">Otro</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditProfileOpen(false)}
              className="font-[var(--font-playfair)]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveProfile}
              className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
            >
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Agregar Dirección */}
      <Dialog open={addAddressOpen} onOpenChange={setAddAddressOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">Agregar Dirección</DialogTitle>
            <DialogDescription className="font-[var(--font-playfair)] text-gray-600">
              Agrega una nueva dirección de entrega
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="addressName" className="font-[var(--font-playfair)]">Nombre de la dirección</Label>
              <Input
                id="addressName"
                value={addressForm.name}
                onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })}
                className="font-[var(--font-playfair)]"
                placeholder="Ej: Casa, Trabajo"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="street" className="font-[var(--font-playfair)]">Calle y número</Label>
              <Input
                id="street"
                value={addressForm.street}
                onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                className="font-[var(--font-playfair)]"
                placeholder="Ej: Av. Corrientes 1234"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city" className="font-[var(--font-playfair)]">Ciudad</Label>
                <Input
                  id="city"
                  value={addressForm.city}
                  onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                  className="font-[var(--font-playfair)]"
                  placeholder="Ej: CABA"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="addressZipCode" className="font-[var(--font-playfair)]">Código Postal</Label>
                <Input
                  id="addressZipCode"
                  value={addressForm.zipCode}
                  onChange={(e) => setAddressForm({ ...addressForm, zipCode: e.target.value })}
                  className="font-[var(--font-playfair)]"
                  placeholder="1426"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes" className="font-[var(--font-playfair)]">Notas (opcional)</Label>
              <Textarea
                id="notes"
                value={addressForm.notes}
                onChange={(e) => setAddressForm({ ...addressForm, notes: e.target.value })}
                className="font-[var(--font-playfair)]"
                placeholder="Ej: Timbre 3B, depto 5"
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="isDefault"
                checked={addressForm.isDefault}
                onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300"
              />
              <Label htmlFor="isDefault" className="font-[var(--font-playfair)] cursor-pointer">
                Marcar como dirección principal
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAddAddressOpen(false)
                setAddressForm({
                  id: "",
                  name: "",
                  street: "",
                  city: "",
                  zipCode: "",
                  isDefault: false,
                  notes: "",
                })
              }}
              className="font-[var(--font-playfair)]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleAddAddress}
              className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
            >
              Agregar Dirección
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Editar Dirección */}
      <Dialog open={editAddressOpen !== null} onOpenChange={(open) => !open && setEditAddressOpen(null)}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">Editar Dirección</DialogTitle>
            <DialogDescription className="font-[var(--font-playfair)] text-gray-600">
              Modifica los datos de esta dirección
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editAddressName" className="font-[var(--font-playfair)]">Nombre de la dirección</Label>
              <Input
                id="editAddressName"
                value={addressForm.name}
                onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })}
                className="font-[var(--font-playfair)]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editStreet" className="font-[var(--font-playfair)]">Calle y número</Label>
              <Input
                id="editStreet"
                value={addressForm.street}
                onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                className="font-[var(--font-playfair)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="editCity" className="font-[var(--font-playfair)]">Ciudad</Label>
                <Input
                  id="editCity"
                  value={addressForm.city}
                  onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                  className="font-[var(--font-playfair)]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editAddressZipCode" className="font-[var(--font-playfair)]">Código Postal</Label>
                <Input
                  id="editAddressZipCode"
                  value={addressForm.zipCode}
                  onChange={(e) => setAddressForm({ ...addressForm, zipCode: e.target.value })}
                  className="font-[var(--font-playfair)]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="editNotes" className="font-[var(--font-playfair)]">Notas (opcional)</Label>
              <Textarea
                id="editNotes"
                value={addressForm.notes}
                onChange={(e) => setAddressForm({ ...addressForm, notes: e.target.value })}
                className="font-[var(--font-playfair)]"
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="editIsDefault"
                checked={addressForm.isDefault}
                onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300"
              />
              <Label htmlFor="editIsDefault" className="font-[var(--font-playfair)] cursor-pointer">
                Marcar como dirección principal
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditAddressOpen(null)
                setAddressForm({
                  id: "",
                  name: "",
                  street: "",
                  city: "",
                  zipCode: "",
                  isDefault: false,
                  notes: "",
                })
              }}
              className="font-[var(--font-playfair)]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleEditAddress}
              className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
            >
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

