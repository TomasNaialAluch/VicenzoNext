"use client"

import { useAuth } from "@/contexts/AuthContext"
import { useModal } from "@/contexts/ModalContext"
import { useState, useEffect } from "react"
import { collection, getDocs, query, orderBy, doc, getDoc, updateDoc, addDoc, serverTimestamp } from "firebase/firestore"
import { firebaseDb } from "@/lib/firebase/client"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Plus, Minus, Trash2, Store, ShoppingCart, MapPin, Calendar, Clock, Phone, Edit, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface ProductVariant {
  id: string
  label: string
  price: number
}

interface Product {
  id: string
  name: string
  description: string
  price: number
  image: string
  category: string
  variants?: ProductVariant[]
}

interface CartItem {
  productId: string
  quantity: number
  variantId?: string
}

interface UserAddress {
  id: string
  name: string
  street: string
  city: string
  zipCode?: string
  isDefault: boolean
  notes?: string
}

export default function CartPage() {
  const { user } = useAuth()
  const { showModal } = useModal()
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(true)
  const [addresses, setAddresses] = useState<UserAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string>("")
  const [deliveryDate, setDeliveryDate] = useState<string>("")
  const [deliveryTime, setDeliveryTime] = useState<string>("")
  const [userPhone, setUserPhone] = useState<string>("")
  const [isEditingPhone, setIsEditingPhone] = useState(false)
  const [tempPhone, setTempPhone] = useState<string>("")
  const [isProcessing, setIsProcessing] = useState(false)

  // Cargar productos
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const productsRef = collection(firebaseDb, "products")
        const productsQuery = query(productsRef, orderBy("name"))
        const productsSnapshot = await getDocs(productsQuery)

        const productsData: Product[] = []
        productsSnapshot.forEach((doc) => {
          const data = doc.data()
          if (data.isActive !== false) {
            productsData.push({
              id: doc.id,
              name: data.name || "",
              description: data.description || "",
              price: typeof data.price === 'number' ? data.price : parseFloat(data.price) || 0,
              image: data.image || "/placeholder.jpg",
              category: data.category || "",
              variants: data.variants || [],
            })
          }
        })
        setProducts(productsData)
      } catch (error) {
        console.error("Error cargando productos:", error)
      } finally {
        setLoading(false)
      }
    }

    loadProducts()
  }, [])

  // Cargar items del carrito desde localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedCart = localStorage.getItem('cart')
      if (savedCart) {
        try {
          setCartItems(JSON.parse(savedCart))
        } catch (error) {
          console.error("Error cargando carrito:", error)
        }
      }
    }
  }, [])

  // Cargar direcciones y teléfono del usuario
  useEffect(() => {
    const loadUserData = async () => {
      if (!user) return

      try {
        const userDocRef = doc(firebaseDb, "users", user.uid)
        const userDocSnap = await getDoc(userDocRef)
        
        if (userDocSnap.exists()) {
          const userData = userDocSnap.data()
          const userAddresses = userData.addresses || []
          setAddresses(userAddresses)
          
          // Cargar teléfono
          const phone = userData.phone || user.phoneNumber || ""
          setUserPhone(phone)
          setTempPhone(phone)
          
          // Seleccionar la dirección principal por defecto
          const defaultAddress = userAddresses.find((addr: UserAddress) => addr.isDefault)
          if (defaultAddress) {
            setSelectedAddressId(defaultAddress.id)
          } else if (userAddresses.length > 0) {
            setSelectedAddressId(userAddresses[0].id)
          }
        } else {
          // Si no existe el documento, usar teléfono de Auth
          const phone = user.phoneNumber || ""
          setUserPhone(phone)
          setTempPhone(phone)
        }
      } catch (error) {
        console.error("Error cargando datos del usuario:", error)
      }
    }

    loadUserData()
  }, [user])

  const handleSavePhone = async () => {
    if (!user) return

    try {
      const userDocRef = doc(firebaseDb, "users", user.uid)
      await updateDoc(userDocRef, {
        phone: tempPhone,
      })
      setUserPhone(tempPhone)
      setIsEditingPhone(false)
    } catch (error) {
      console.error("Error guardando teléfono:", error)
    }
  }

  const handleCancelEditPhone = () => {
    setTempPhone(userPhone)
    setIsEditingPhone(false)
  }

  const updateCart = (newCart: CartItem[]) => {
    setCartItems(newCart)
    if (typeof window !== 'undefined') {
      localStorage.setItem('cart', JSON.stringify(newCart))
    }
  }

  const getProduct = (productId: string): Product | undefined => {
    return products.find(p => p.id === productId)
  }

  const getProductPrice = (product: Product, variantId?: string): number => {
    if (product.variants && product.variants.length > 0 && variantId) {
      const variant = product.variants.find(v => v.id === variantId)
      return variant ? variant.price : product.variants[0].price
    }
    return product.price
  }

  const getVariantLabel = (product: Product, variantId?: string): string => {
    if (product.variants && product.variants.length > 0 && variantId) {
      const variant = product.variants.find(v => v.id === variantId)
      return variant ? variant.label : product.variants[0].label
    }
    return ""
  }

  const updateQuantity = (productId: string, variantId: string | undefined, delta: number) => {
    const newCart = [...cartItems]
    const index = newCart.findIndex(
      item => item.productId === productId && item.variantId === variantId
    )

    if (index >= 0) {
      const newQuantity = newCart[index].quantity + delta
      if (newQuantity <= 0) {
        newCart.splice(index, 1)
      } else {
        newCart[index].quantity = newQuantity
      }
    } else if (delta > 0) {
      newCart.push({ productId, variantId, quantity: delta })
    }

    updateCart(newCart)
  }

  const removeItem = (productId: string, variantId: string | undefined) => {
    const newCart = cartItems.filter(
      item => !(item.productId === productId && item.variantId === variantId)
    )
    updateCart(newCart)
  }

  const cartProducts = cartItems
    .map(item => {
      const product = getProduct(item.productId)
      if (!product) return null
      return {
        ...item,
        product,
        price: getProductPrice(product, item.variantId),
        variantLabel: getVariantLabel(product, item.variantId),
      }
    })
    .filter(Boolean) as Array<CartItem & { product: Product; price: number; variantLabel: string }>

  const subtotal = cartProducts.reduce((sum, item) => sum + (item.price * item.quantity), 0)
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  const generateOrderNumber = () => {
    const timestamp = Date.now()
    const random = Math.floor(Math.random() * 1000)
    return `PV-${timestamp}-${random}`
  }

  const handleFinalizeOrder = async () => {
    if (!user) return
    
    // Validación de teléfono
    if (!userPhone || userPhone.trim() === "") {
      await showModal({
        title: "Teléfono requerido",
        description: "Por favor completa tu número de teléfono. Puedes editarlo aquí mismo o ir a tu perfil para guardarlo.",
        confirmText: "Aceptar",
        cancelText: undefined,
      })
      return
    }

    // Validación de dirección
    if (addresses.length === 0) {
      await showModal({
        title: "Dirección requerida",
        description: "Necesitas agregar una dirección de entrega para completar tu pedido. Por favor ve a tu perfil y agrega una dirección.",
        confirmText: "Ir a mi perfil",
        cancelText: "Cancelar",
        onConfirm: () => router.push("/userprofile"),
      })
      return
    }

    if (addresses.length > 0 && !selectedAddressId) {
      await showModal({
        title: "Dirección requerida",
        description: "Por favor selecciona una dirección de entrega.",
        confirmText: "Aceptar",
        cancelText: undefined,
      })
      return
    }

    if (!deliveryDate || !deliveryTime) {
      await showModal({
        title: "Información incompleta",
        description: "Por favor completa la fecha y horario de entrega.",
        confirmText: "Aceptar",
        cancelText: undefined,
      })
      return
    }

    setIsProcessing(true)

    try {
      const orderNumber = generateOrderNumber()
      const selectedAddress = addresses.find(addr => addr.id === selectedAddressId)

      // Validación final de seguridad
      if (!selectedAddress) {
        await showModal({
          title: "Error",
          description: "No se pudo encontrar la dirección seleccionada. Por favor intenta nuevamente.",
          confirmText: "Aceptar",
          cancelText: undefined,
        })
        setIsProcessing(false)
        return
      }

      // Crear el pedido en Firestore
      const orderData: any = {
        userId: user.uid,
        orderNumber,
        items: cartProducts.map(item => {
          const itemData: any = {
            productId: item.productId,
            productName: item.product.name,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity,
          }
          // Solo agregar variantId y variantLabel si existen
          if (item.variantId) {
            itemData.variantId = item.variantId
          }
          if (item.variantLabel) {
            itemData.variantLabel = item.variantLabel
          }
          return itemData
        }),
        subtotal,
        total: subtotal, // Por ahora sin envío
        phone: userPhone,
        address: selectedAddress,
        deliveryDate,
        deliveryTime,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      const ordersRef = collection(firebaseDb, "orders")
      await addDoc(ordersRef, orderData)

      // Limpiar el carrito
      setCartItems([])
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cart')
      }

      // Mostrar mensaje de confirmación
      await showModal({
        title: "¡Pedido Confirmado!",
        description: `Desde el equipo de Pasta Vicenzo nos estaremos comunicando contigo para coordinar la entrega.\n\nNúmero de pedido: ${orderNumber}`,
        confirmText: "Aceptar",
        cancelText: undefined,
      })

      // Redirigir al store
      router.push("/store")
    } catch (error) {
      console.error("Error finalizando pedido:", error)
      await showModal({
        title: "Error",
        description: "Hubo un error al procesar tu pedido. Por favor intenta nuevamente.",
        confirmText: "Aceptar",
        cancelText: undefined,
      })
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f5dc]">
      {/* Header */}
      <header className="bg-[#dc2626] text-white py-6 md:py-8 lg:py-10">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3 md:gap-4">
              <Link href="/store">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-white/10 p-2 flex-shrink-0"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="font-[var(--font-italianno)] text-3xl md:text-4xl lg:text-5xl mb-1">
                  Mi Carrito
                </h1>
                <p className="font-[var(--font-playfair)] text-xs md:text-sm text-white/85">
                  {totalItems} {totalItems === 1 ? 'producto' : 'productos'}
                </p>
              </div>
            </div>
            <Link href="/store" className="w-full md:w-auto">
              <Button className="w-full md:w-auto bg-white hover:bg-gray-50 text-[#dc2626] border-2 border-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-full px-4 md:px-6 py-2 md:py-3 font-[var(--font-playfair)] font-semibold flex items-center justify-center gap-2 text-sm md:text-base">
                <Store className="h-4 w-4 md:h-5 md:w-5" />
                <span className="truncate">Seguir Comprando</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Contenido */}
      <main className="container mx-auto px-4 py-6 md:py-8 lg:py-12">
        {loading ? (
          <div className="text-center py-16">
            <p className="font-[var(--font-playfair)] text-xl text-[#dc2626]">Cargando carrito...</p>
          </div>
        ) : cartProducts.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16">
            <ShoppingCart className="h-24 w-24 text-gray-300 mx-auto mb-6" />
            <h2 className="font-[var(--font-playfair)] text-2xl font-semibold text-gray-700 mb-2">
              Tu carrito está vacío
            </h2>
            <p className="font-[var(--font-playfair)] text-gray-600 mb-6">
              Agrega productos deliciosos a tu carrito para comenzar
            </p>
            <Link href="/store">
              <Button className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white px-8 py-3 rounded-full font-[var(--font-playfair)] font-semibold">
                Ver Menú
              </Button>
            </Link>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 lg:gap-8">
            {/* Lista de productos */}
            <div className="lg:col-span-2 space-y-3 md:space-y-4">
              {cartProducts.map((item) => (
                <div
                  key={`${item.productId}-${item.variantId || 'default'}`}
                  className="bg-white rounded-lg shadow-md border border-gray-200 p-3 md:p-4 lg:p-6"
                >
                  <div className="flex gap-3 md:gap-4">
                    {/* Imagen */}
                    <div className="relative w-20 h-20 md:w-24 md:h-24 lg:w-32 lg:h-32 flex-shrink-0 rounded-lg overflow-hidden">
                      <Image
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        className="object-cover"
                        unoptimized={item.product.image.startsWith('http')}
                      />
                    </div>

                    {/* Información */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-2 gap-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-[var(--font-playfair)] text-base md:text-lg lg:text-xl font-semibold text-[#dc2626] mb-1 break-words">
                            {item.product.name}
                          </h3>
                          {item.variantLabel && (
                            <p className="font-[var(--font-playfair)] text-xs md:text-sm text-gray-600">
                              Tamaño: {item.variantLabel}
                            </p>
                          )}
                        </div>
                        <Button
                          onClick={() => removeItem(item.productId, item.variantId)}
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 flex-shrink-0 h-8 w-8 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="flex items-center justify-between mt-3 md:mt-4 gap-2">
                        <div className="flex items-center gap-1.5 md:gap-2">
                          <Button
                            onClick={() => updateQuantity(item.productId, item.variantId, -1)}
                            variant="outline"
                            size="sm"
                            className="h-7 w-7 md:h-8 md:w-8 p-0"
                          >
                            <Minus className="h-3 w-3 md:h-4 md:w-4" />
                          </Button>
                          <span className="font-[var(--font-playfair)] text-base md:text-lg font-semibold w-6 md:w-8 text-center">
                            {item.quantity}
                          </span>
                          <Button
                            onClick={() => updateQuantity(item.productId, item.variantId, 1)}
                            variant="outline"
                            size="sm"
                            className="h-7 w-7 md:h-8 md:w-8 p-0"
                          >
                            <Plus className="h-3 w-3 md:h-4 md:w-4" />
                          </Button>
                        </div>
                        <p className="font-[var(--font-playfair)] text-lg md:text-xl font-bold text-[#dc2626] whitespace-nowrap">
                          ${(item.price * item.quantity).toLocaleString('es-AR')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Resumen */}
            <div className="lg:col-span-1 space-y-4 md:space-y-6">
              {/* Información de entrega */}
              <div className="bg-white rounded-lg shadow-md border border-gray-200 p-4 md:p-6">
                <h2 className="font-[var(--font-playfair)] text-lg md:text-xl font-semibold text-[#dc2626] mb-3 md:mb-4">
                  Información de Entrega
                </h2>
                
                {/* Teléfono del usuario */}
                {user && (
                  <div className="space-y-2 mb-4 pb-4 border-b border-gray-200">
                    <Label className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 flex items-center gap-2">
                      <Phone className="h-4 w-4 text-[#dc2626]" />
                      Teléfono de contacto <span className="text-red-500">*</span>
                    </Label>
                    {isEditingPhone ? (
                      <div className="flex gap-2">
                        <Input
                          type="tel"
                          value={tempPhone}
                          onChange={(e) => setTempPhone(e.target.value)}
                          placeholder="+54 911 1234-5678"
                          className="font-[var(--font-playfair)] flex-1"
                        />
                        <Button
                          onClick={handleSavePhone}
                          size="sm"
                          className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white px-3"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          onClick={handleCancelEditPhone}
                          size="sm"
                          variant="outline"
                          className="px-3"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className={`flex items-center justify-between p-2 rounded-md ${!userPhone || userPhone.trim() === "" ? "bg-red-50 border border-red-200" : "bg-gray-50"}`}>
                          <p className={`font-[var(--font-playfair)] text-sm ${!userPhone || userPhone.trim() === "" ? "text-red-700 font-semibold" : "text-gray-700"}`}>
                            {userPhone || "No especificado - Requerido"}
                          </p>
                          <Button
                            onClick={() => setIsEditingPhone(true)}
                            variant="ghost"
                            size="sm"
                            className="text-[#dc2626] hover:text-[#dc2626]/80 hover:bg-[#dc2626]/10"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                        {(!userPhone || userPhone.trim() === "") && (
                          <p className="font-[var(--font-playfair)] text-xs text-red-600">
                            Haz clic en el ícono de editar para agregar tu teléfono
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Selección de dirección */}
                {user && addresses.length > 0 ? (
                  <div className="space-y-3 mb-4">
                    <Label htmlFor="address" className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#dc2626]" />
                      Dirección de entrega <span className="text-red-500">*</span>
                    </Label>
                    <select
                      id="address"
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm font-[var(--font-playfair)] focus:outline-none focus:ring-2 focus:ring-[#dc2626] focus:border-transparent"
                    >
                      {addresses.map((address) => (
                        <option key={address.id} value={address.id}>
                          {address.name} {address.isDefault && "(Principal)"} - {address.street}, {address.city}
                        </option>
                      ))}
                    </select>
                    {selectedAddressId && (
                      <div className="text-xs text-gray-600 font-[var(--font-playfair)] mt-1">
                        {(() => {
                          const selected = addresses.find(a => a.id === selectedAddressId)
                          return selected ? (
                            <div>
                              <p className="font-semibold">{selected.name}</p>
                              <p>{selected.street}</p>
                              <p>{selected.city}{selected.zipCode ? `, ${selected.zipCode}` : ''}</p>
                              {selected.notes && <p className="italic mt-1">{selected.notes}</p>}
                            </div>
                          ) : null
                        })()}
                      </div>
                    )}
                  </div>
                ) : user ? (
                  <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="font-[var(--font-playfair)] text-sm font-semibold text-red-800 mb-2">
                      Dirección de entrega requerida <span className="text-red-500">*</span>
                    </p>
                    <p className="font-[var(--font-playfair)] text-xs text-red-700 mb-3">
                      Necesitas agregar una dirección de entrega para completar tu pedido.
                    </p>
                    <Link href="/userprofile">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626]/10 font-[var(--font-playfair)]"
                      >
                        Ir a mi perfil para agregar dirección
                      </Button>
                    </Link>
                  </div>
                ) : null}

                {/* Fecha de entrega */}
                <div className="space-y-2 mb-4">
                  <Label htmlFor="deliveryDate" className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#dc2626]" />
                    Fecha de entrega
                  </Label>
                  <Input
                    id="deliveryDate"
                    type="text"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    placeholder="Ej: 15 de diciembre de 2024"
                    className="font-[var(--font-playfair)]"
                  />
                </div>

                {/* Horario de entrega */}
                <div className="space-y-2">
                  <Label htmlFor="deliveryTime" className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#dc2626]" />
                    Horario de entrega
                  </Label>
                  <Input
                    id="deliveryTime"
                    type="text"
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                    placeholder="Ej: 18:00 - 20:00"
                    className="font-[var(--font-playfair)]"
                  />
                </div>
              </div>

              {/* Resumen del pedido */}
              <div className="bg-white rounded-lg shadow-md border border-gray-200 p-4 md:p-6 lg:sticky lg:top-4">
                <h2 className="font-[var(--font-playfair)] text-lg md:text-xl font-semibold text-[#dc2626] mb-3 md:mb-4">
                  Resumen del Pedido
                </h2>
                
                <div className="space-y-3 mb-6">
                  <div className="flex justify-between font-[var(--font-playfair)] text-gray-700">
                    <span>Subtotal ({totalItems} {totalItems === 1 ? 'producto' : 'productos'})</span>
                    <span>${subtotal.toLocaleString('es-AR')}</span>
                  </div>
                  <div className="flex justify-between font-[var(--font-playfair)] text-gray-700">
                    <span>Envío</span>
                    <span className="text-gray-500">Calculado al finalizar</span>
                  </div>
                  <div className="border-t border-gray-200 pt-3 mt-3">
                    <div className="flex justify-between font-[var(--font-playfair)] text-xl font-bold text-[#dc2626]">
                      <span>Total</span>
                      <span>${subtotal.toLocaleString('es-AR')}</span>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={handleFinalizeOrder}
                  className="w-full bg-[#dc2626] hover:bg-[#dc2626]/90 text-white py-2.5 md:py-3 rounded-lg font-[var(--font-playfair)] font-semibold text-base md:text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!user || !userPhone || userPhone.trim() === "" || addresses.length === 0 || (user && addresses.length > 0 && !selectedAddressId) || !deliveryDate || !deliveryTime || isProcessing}
                >
                  <span className="text-sm md:text-base">
                    {isProcessing
                      ? "Procesando..."
                      : !user 
                      ? "Inicia sesión para continuar"
                      : !userPhone || userPhone.trim() === ""
                      ? "Completa tu teléfono"
                      : addresses.length === 0
                      ? "Agrega una dirección"
                      : user && addresses.length > 0 && !selectedAddressId
                      ? "Selecciona una dirección"
                      : !deliveryDate || !deliveryTime
                      ? "Completa fecha y horario"
                      : "Finalizar Compra"
                    }
                  </span>
                </Button>

                {!user && (
                  <Link href="/user" className="block mt-3">
                    <Button
                      variant="outline"
                      className="w-full border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626]/10 py-3 rounded-lg font-[var(--font-playfair)]"
                    >
                      Iniciar Sesión
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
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
    </div>
  )
}

