"use client"

import { useAuth } from "@/contexts/AuthContext"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { collection, query, where, orderBy, getDocs } from "firebase/firestore"
import { firebaseDb } from "@/lib/firebase/client"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Store, Package, Calendar, Clock, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"

interface OrderItem {
  productId: string
  productName: string
  variantId?: string
  variantLabel?: string
  quantity: number
  price: number
  subtotal: number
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

interface Order {
  id: string
  orderNumber: string
  createdAt: any
  status: string
  subtotal: number
  total: number
  items: OrderItem[]
  address: UserAddress | null
  phone: string
  deliveryDate: string
  deliveryTime: string
}

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)

  const loadUserOrders = async () => {
    if (!user) return
    setOrdersLoading(true)
    try {
      const ordersRef = collection(firebaseDb, "orders")
      const q = query(ordersRef, where("userId", "==", user.uid), orderBy("createdAt", "desc"))
      const querySnapshot = await getDocs(q)
      const ordersData: Order[] = []
      querySnapshot.forEach((doc) => {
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
        })
      })
      setOrders(ordersData)
    } catch (error) {
      console.error("Error cargando historial de pedidos:", error)
    } finally {
      setOrdersLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading) {
      return
    }

    if (!user) {
      router.push("/user")
      return
    }

    loadUserOrders()
  }, [user, authLoading, router])

  if (authLoading || ordersLoading) {
    return (
      <div className="min-h-screen bg-[#f5f5dc] flex items-center justify-center">
        <p className="font-[var(--font-playfair)] text-xl text-[#dc2626]">Cargando pedidos...</p>
      </div>
    )
  }

  if (!user) {
    return null
  }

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
          <div className="flex items-center gap-4 mb-4">
            <Link href="/userprofile">
              <Button
                variant="ghost"
                className="text-white hover:bg-white/10 p-2"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="font-[var(--font-italianno)] text-4xl md:text-5xl mb-2">
                Mis Pedidos
              </h1>
              <p className="font-[var(--font-playfair)] text-sm text-white/85">
                Historial completo de tus pedidos
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Contenido */}
      <main className="container mx-auto px-4 py-8 md:py-12">
        <div className="max-w-4xl mx-auto">
          {orders.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md border border-gray-200 p-8 md:p-12 text-center">
              <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h2 className="font-[var(--font-playfair)] text-2xl font-semibold text-gray-700 mb-2">
                No tienes pedidos
              </h2>
              <p className="font-[var(--font-playfair)] text-gray-600 mb-6">
                Cuando realices tu primer pedido, aparecerá aquí
              </p>
              <Link href="/store">
                <Button className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white px-6 py-3 rounded-full font-[var(--font-playfair)] font-semibold">
                  <Store className="h-4 w-4 mr-2" />
                  Explorar Menú
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4 md:space-y-6">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-lg shadow-md border border-gray-200 p-4 md:p-6 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Package className="h-5 w-5 text-[#dc2626]" />
                        <p className="font-[var(--font-playfair)] text-lg md:text-xl font-semibold text-gray-900">
                          Pedido #{order.orderNumber}
                        </p>
                      </div>
                      {order.createdAt && (
                        <p className="font-[var(--font-playfair)] text-sm text-gray-500 flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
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
                    <span className={`px-3 py-1 rounded-full text-xs font-[var(--font-playfair)] font-semibold whitespace-nowrap ${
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

                  <div className="mb-4">
                    <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                      Productos:
                    </p>
                    <div className="space-y-1 bg-gray-50 rounded-lg p-3">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm font-[var(--font-playfair)] text-gray-700">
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
                    <div className="mb-4 pt-4 border-t border-gray-100">
                      <p className="font-[var(--font-playfair)] text-sm text-gray-600 flex items-center gap-2 mb-1">
                        <Clock className="h-4 w-4 text-[#dc2626]" />
                        Entrega: {order.deliveryDate} - {order.deliveryTime}
                      </p>
                      {order.address && (
                        <p className="font-[var(--font-playfair)] text-sm text-gray-600 flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-[#dc2626]" />
                          {order.address.street}, {order.address.city}{order.address.zipCode ? ` (${order.address.zipCode})` : ''}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                    <p className="font-[var(--font-playfair)] text-base text-gray-600">Total:</p>
                    <p className="font-[var(--font-playfair)] text-xl md:text-2xl font-bold text-[#dc2626]">
                      ${(order.total || 0).toLocaleString('es-AR')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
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
    </div>
  )
}

