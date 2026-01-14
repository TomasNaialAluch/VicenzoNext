"use client"

import { useAuth } from "@/contexts/AuthContext"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { collection, query, orderBy, getDocs, doc, getDoc, updateDoc, addDoc, deleteDoc } from "firebase/firestore"
import { firebaseDb } from "@/lib/firebase/client"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Store, Package, Users, ShoppingBag, Plus, Edit, Trash2, X, Save, Calendar, Clock, MapPin, Phone, Mail, User as UserIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Product {
  id: string
  name: string
  description: string
  price: number
  image: string
  category: string
  isVeggie?: boolean
  isGlutenFree?: boolean
  isPromo?: boolean
  isActive?: boolean
  servesPeople?: number
  variants?: ProductVariant[]
}

interface ProductVariant {
  id: string
  label: string
  price: number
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
  userId: string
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

interface UserData {
  uid: string
  email?: string
  displayName?: string
  phone?: string
  role?: string
  createdAt?: any
  addresses?: UserAddress[]
}

type TabType = "orders" | "users" | "products"

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabType>("orders")
  const [userRole, setUserRole] = useState<string>("")
  const [loading, setLoading] = useState(true)

  // Orders state
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [orderUser, setOrderUser] = useState<UserData | null>(null)

  // Users state
  const [users, setUsers] = useState<UserData[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null)

  // Products state
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(false)
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState<Partial<Product>>({
    name: "",
    description: "",
    price: 0,
    image: "",
    category: "",
    isVeggie: false,
    isGlutenFree: false,
    isPromo: false,
    isActive: true,
    servesPeople: undefined,
    variants: [],
  })

  // Check if user is admin
  useEffect(() => {
    const checkAdmin = async () => {
      if (authLoading) return

      if (!user) {
        router.push("/user")
        return
      }

      try {
        const userDocRef = doc(firebaseDb, "users", user.uid)
        const userDocSnap = await getDoc(userDocRef)

        if (userDocSnap.exists()) {
          const data = userDocSnap.data()
          const role = data.role || ""
          setUserRole(role)

          if (role !== "admin") {
            router.push("/store")
            return
          }
        } else {
          router.push("/store")
          return
        }
      } catch (error) {
        console.error("Error verificando rol:", error)
        router.push("/store")
      } finally {
        setLoading(false)
      }
    }

    checkAdmin()
  }, [user, authLoading, router])

  // Load orders
  const loadOrders = async () => {
    setOrdersLoading(true)
    try {
      const ordersRef = collection(firebaseDb, "orders")
      const ordersQuery = query(ordersRef, orderBy("createdAt", "desc"))
      const ordersSnapshot = await getDocs(ordersQuery)

      const ordersData: Order[] = []
      ordersSnapshot.forEach((doc) => {
        const data = doc.data()
        ordersData.push({
          id: doc.id,
          orderNumber: data.orderNumber || "",
          userId: data.userId || "",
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
      console.error("Error cargando pedidos:", error)
    } finally {
      setOrdersLoading(false)
    }
  }

  // Load users
  const loadUsers = async () => {
    setUsersLoading(true)
    try {
      const usersRef = collection(firebaseDb, "users")
      const usersSnapshot = await getDocs(usersRef)

      const usersData: UserData[] = []
      usersSnapshot.forEach((doc) => {
        const data = doc.data()
        usersData.push({
          uid: doc.id,
          email: data.email || "",
          displayName: data.displayName || "",
          phone: data.phone || "",
          role: data.role || "",
          createdAt: data.createdAt,
          addresses: data.addresses || [],
        })
      })
      setUsers(usersData.sort((a, b) => {
        const dateA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0
        const dateB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0
        return dateB - dateA
      }))
    } catch (error) {
      console.error("Error cargando usuarios:", error)
    } finally {
      setUsersLoading(false)
    }
  }

  // Load products
  const loadProducts = async () => {
    setProductsLoading(true)
    try {
      const productsRef = collection(firebaseDb, "products")
      const productsQuery = query(productsRef, orderBy("name"))
      const productsSnapshot = await getDocs(productsQuery)

      const productsData: Product[] = []
      productsSnapshot.forEach((doc) => {
        const data = doc.data()
        productsData.push({
          id: doc.id,
          name: data.name || "",
          description: data.description || "",
          price: typeof data.price === 'number' ? data.price : parseFloat(data.price) || 0,
          image: data.image || "/placeholder.jpg",
          category: data.category || "",
          isVeggie: data.isVeggie || false,
          isGlutenFree: data.isGlutenFree || false,
          isPromo: data.isPromo || false,
          isActive: data.isActive !== false,
          servesPeople: data.servesPeople ? Number(data.servesPeople) : undefined,
          variants: Array.isArray(data.variants) ? data.variants.map((v: any) => ({
            id: v.id || String(Date.now()),
            label: v.label || "",
            price: typeof v.price === 'number' ? v.price : parseFloat(v.price) || 0,
          })) : undefined,
        })
      })
      setProducts(productsData)
    } catch (error) {
      console.error("Error cargando productos:", error)
    } finally {
      setProductsLoading(false)
    }
  }

  // Load data based on active tab
  useEffect(() => {
    if (userRole !== "admin") return

    if (activeTab === "orders") {
      loadOrders()
    } else if (activeTab === "users") {
      loadUsers()
    } else if (activeTab === "products") {
      loadProducts()
    }
  }, [activeTab, userRole])

  // Load user data for order
  const loadOrderUser = async (userId: string) => {
    try {
      const userDocRef = doc(firebaseDb, "users", userId)
      const userDocSnap = await getDoc(userDocRef)

      if (userDocSnap.exists()) {
        const data = userDocSnap.data()
        setOrderUser({
          uid: userId,
          email: data.email || "",
          displayName: data.displayName || "",
          phone: data.phone || "",
          role: data.role || "",
          createdAt: data.createdAt,
          addresses: data.addresses || [],
        })
      }
    } catch (error) {
      console.error("Error cargando usuario del pedido:", error)
    }
  }

  const handleOrderClick = (order: Order) => {
    setSelectedOrder(order)
    loadOrderUser(order.userId)
  }

  const handleUserClick = (userData: UserData) => {
    setSelectedUser(userData)
  }

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const orderDocRef = doc(firebaseDb, "orders", orderId)
      await updateDoc(orderDocRef, {
        status: newStatus,
        updatedAt: new Date(),
      })
      await loadOrders()
      if (selectedOrder?.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: newStatus })
      }
    } catch (error) {
      console.error("Error actualizando estado del pedido:", error)
    }
  }

  const openProductDialog = (product?: Product) => {
    if (product) {
      setEditingProduct(product)
      setProductForm({
        name: product.name,
        description: product.description,
        price: product.price,
        image: product.image,
        category: product.category,
        isVeggie: product.isVeggie || false,
        isGlutenFree: product.isGlutenFree || false,
        isPromo: product.isPromo || false,
        isActive: product.isActive !== false,
        servesPeople: product.servesPeople,
        variants: product.variants || [],
      })
    } else {
      setEditingProduct(null)
      setProductForm({
        name: "",
        description: "",
        price: 0,
        image: "",
        category: "",
        isVeggie: false,
        isGlutenFree: false,
        isPromo: false,
        isActive: true,
        servesPeople: undefined,
        variants: [],
      })
    }
    setProductDialogOpen(true)
  }

  const handleSaveProduct = async () => {
    try {
      const productData: any = {
        name: productForm.name || "",
        description: productForm.description || "",
        price: Number(productForm.price) || 0,
        image: productForm.image || "",
        category: productForm.category || "",
        isVeggie: productForm.isVeggie || false,
        isGlutenFree: productForm.isGlutenFree || false,
        isPromo: productForm.isPromo || false,
        isActive: productForm.isActive !== false,
      }

      if (productForm.servesPeople) {
        productData.servesPeople = Number(productForm.servesPeople)
      }

      if (productForm.variants && productForm.variants.length > 0) {
        productData.variants = productForm.variants
      }

      if (editingProduct) {
        const productDocRef = doc(firebaseDb, "products", editingProduct.id)
        await updateDoc(productDocRef, productData)
      } else {
        await addDoc(collection(firebaseDb, "products"), productData)
      }

      setProductDialogOpen(false)
      await loadProducts()
    } catch (error) {
      console.error("Error guardando producto:", error)
    }
  }

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm("¿Estás seguro de eliminar este producto?")) return

    try {
      await deleteDoc(doc(firebaseDb, "products", productId))
      await loadProducts()
    } catch (error) {
      console.error("Error eliminando producto:", error)
    }
  }

  const addVariant = () => {
    const newVariants = [...(productForm.variants || [])]
    newVariants.push({
      id: String(Date.now()),
      label: "",
      price: 0,
    })
    setProductForm({ ...productForm, variants: newVariants })
  }

  const updateVariant = (index: number, field: keyof ProductVariant, value: string | number) => {
    const newVariants = [...(productForm.variants || [])]
    newVariants[index] = { ...newVariants[index], [field]: value }
    setProductForm({ ...productForm, variants: newVariants })
  }

  const removeVariant = (index: number) => {
    const newVariants = [...(productForm.variants || [])]
    newVariants.splice(index, 1)
    setProductForm({ ...productForm, variants: newVariants })
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#f5f5dc] flex items-center justify-center">
        <p className="font-[var(--font-playfair)] text-xl text-[#dc2626]">Cargando...</p>
      </div>
    )
  }

  if (userRole !== "admin") {
    return null
  }

  return (
    <div className="min-h-screen bg-[#f5f5dc]">
      {/* Header */}
      <header className="bg-[#dc2626] text-white py-6 md:py-8">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/store">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-white/10 p-2"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="font-[var(--font-italianno)] text-3xl md:text-4xl mb-1">
                  Panel de Administración
                </h1>
                <p className="font-[var(--font-playfair)] text-sm text-white/85">
                  Gestiona pedidos, usuarios y productos
                </p>
              </div>
            </div>
            <Link href="/store">
              <Button className="bg-white hover:bg-gray-50 text-[#dc2626] border-2 border-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-full px-4 md:px-6 py-2 md:py-3 font-[var(--font-playfair)] font-semibold flex items-center gap-2">
                <Store className="h-4 w-4 md:h-5 md:w-5" />
                <span className="hidden md:inline">Ir a Tienda</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="container mx-auto px-4">
          <div className="flex gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveTab("orders")}
              className={`px-6 py-4 font-[var(--font-playfair)] font-semibold transition-colors whitespace-nowrap border-b-2 ${
                activeTab === "orders"
                  ? "border-[#dc2626] text-[#dc2626]"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <Package className="h-5 w-5 inline-block mr-2" />
              Pedidos ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`px-6 py-4 font-[var(--font-playfair)] font-semibold transition-colors whitespace-nowrap border-b-2 ${
                activeTab === "users"
                  ? "border-[#dc2626] text-[#dc2626]"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <Users className="h-5 w-5 inline-block mr-2" />
              Usuarios ({users.length})
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`px-6 py-4 font-[var(--font-playfair)] font-semibold transition-colors whitespace-nowrap border-b-2 ${
                activeTab === "products"
                  ? "border-[#dc2626] text-[#dc2626]"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <ShoppingBag className="h-5 w-5 inline-block mr-2" />
              Productos ({products.length})
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto px-4 py-6 md:py-8">
        {/* Orders Tab */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            {ordersLoading ? (
              <div className="text-center py-12">
                <p className="font-[var(--font-playfair)] text-gray-600">Cargando pedidos...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow-md border border-gray-200">
                <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="font-[var(--font-playfair)] text-gray-600">No hay pedidos</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      onClick={() => handleOrderClick(order)}
                      className="bg-white rounded-lg shadow-md border border-gray-200 p-4 cursor-pointer hover:shadow-lg transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-[var(--font-playfair)] font-semibold text-gray-900">
                            Pedido #{order.orderNumber}
                          </p>
                          {order.createdAt && (
                            <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1 mt-1">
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
                      <div className="flex items-center justify-between">
                        <p className="font-[var(--font-playfair)] text-sm text-gray-600">
                          {order.items.length} {order.items.length === 1 ? 'producto' : 'productos'}
                        </p>
                        <p className="font-[var(--font-playfair)] text-lg font-bold text-[#dc2626]">
                          ${(order.total || 0).toLocaleString('es-AR')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Details Sidebar */}
                {selectedOrder && (
                  <div className="lg:col-span-1">
                    <div className="bg-white rounded-lg shadow-md border border-gray-200 p-4 sticky top-24">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-[var(--font-playfair)] text-lg font-semibold text-[#dc2626]">
                          Detalles del Pedido
                        </h3>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(null)
                            setOrderUser(null)
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                            Estado:
                          </p>
                          <select
                            value={selectedOrder.status}
                            onChange={(e) => updateOrderStatus(selectedOrder.id, e.target.value)}
                            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-[var(--font-playfair)] focus:outline-none focus:ring-2 focus:ring-[#dc2626]"
                          >
                            <option value="pending">Pendiente</option>
                            <option value="completed">Completado</option>
                            <option value="cancelled">Cancelado</option>
                          </select>
                        </div>

                        <div>
                          <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                            Productos:
                          </p>
                          <div className="space-y-1 bg-gray-50 rounded-lg p-2">
                            {selectedOrder.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between text-sm font-[var(--font-playfair)] text-gray-700">
                                <span>
                                  {item.quantity}x {item.productName}
                                  {item.variantLabel && ` (${item.variantLabel})`}
                                </span>
                                <span className="font-semibold">${(item.subtotal || 0).toLocaleString('es-AR')}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {orderUser && (
                          <div>
                            <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                              Cliente:
                            </p>
                            <div className="bg-gray-50 rounded-lg p-2 space-y-1">
                              <p className="font-[var(--font-playfair)] text-sm text-gray-700">
                                {orderUser.displayName || "Sin nombre"}
                              </p>
                              {orderUser.email && (
                                <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  {orderUser.email}
                                </p>
                              )}
                              {selectedOrder.phone && (
                                <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  {selectedOrder.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {selectedOrder.deliveryDate && selectedOrder.deliveryTime && (
                          <div>
                            <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-700 mb-2">
                              Entrega:
                            </p>
                            <div className="bg-gray-50 rounded-lg p-2 space-y-1">
                              <p className="font-[var(--font-playfair)] text-xs text-gray-600 flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {selectedOrder.deliveryDate}
                              </p>
                              <p className="font-[var(--font-playfair)] text-xs text-gray-600 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {selectedOrder.deliveryTime}
                              </p>
                              {selectedOrder.address && (
                                <p className="font-[var(--font-playfair)] text-xs text-gray-600 flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  {selectedOrder.address.street}, {selectedOrder.address.city}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="border-t border-gray-200 pt-3">
                          <div className="flex justify-between font-[var(--font-playfair)]">
                            <span className="font-semibold text-gray-700">Total:</span>
                            <span className="text-lg font-bold text-[#dc2626]">
                              ${(selectedOrder.total || 0).toLocaleString('es-AR')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Users Tab */}
        {activeTab === "users" && (
          <div className="space-y-4">
            {usersLoading ? (
              <div className="text-center py-12">
                <p className="font-[var(--font-playfair)] text-gray-600">Cargando usuarios...</p>
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow-md border border-gray-200">
                <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="font-[var(--font-playfair)] text-gray-600">No hay usuarios</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {users.map((userData) => (
                  <div
                    key={userData.uid}
                    onClick={() => handleUserClick(userData)}
                    className="bg-white rounded-lg shadow-md border border-gray-200 p-4 cursor-pointer hover:shadow-lg transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <p className="font-[var(--font-playfair)] font-semibold text-gray-900">
                          {userData.displayName || "Sin nombre"}
                        </p>
                        {userData.email && (
                          <p className="font-[var(--font-playfair)] text-sm text-gray-600 flex items-center gap-1 mt-1">
                            <Mail className="h-3 w-3" />
                            {userData.email}
                          </p>
                        )}
                        {userData.phone && (
                          <p className="font-[var(--font-playfair)] text-sm text-gray-600 flex items-center gap-1 mt-1">
                            <Phone className="h-3 w-3" />
                            {userData.phone}
                          </p>
                        )}
                      </div>
                      {userData.role && (
                        <span className={`px-2 py-1 rounded-full text-xs font-[var(--font-playfair)] font-semibold ${
                          userData.role === 'admin'
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {userData.role}
                        </span>
                      )}
                    </div>
                    {userData.createdAt && (
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Registrado: {userData.createdAt.toDate
                          ? userData.createdAt.toDate().toLocaleDateString('es-AR')
                          : new Date(userData.createdAt).toLocaleDateString('es-AR')
                        }
                      </p>
                    )}
                    {userData.addresses && userData.addresses.length > 0 && (
                      <p className="font-[var(--font-playfair)] text-xs text-gray-500 mt-2">
                        {userData.addresses.length} {userData.addresses.length === 1 ? 'dirección' : 'direcciones'}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* User Details Dialog */}
            {selectedUser && (
              <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
                <DialogContent className="sm:max-w-[600px] bg-white border-gray-200 shadow-xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">
                      Información del Usuario
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div>
                      <Label className="font-[var(--font-playfair)] font-semibold">Nombre:</Label>
                      <p className="font-[var(--font-playfair)] text-gray-700">{selectedUser.displayName || "Sin nombre"}</p>
                    </div>
                    {selectedUser.email && (
                      <div>
                        <Label className="font-[var(--font-playfair)] font-semibold">Email:</Label>
                        <p className="font-[var(--font-playfair)] text-gray-700">{selectedUser.email}</p>
                      </div>
                    )}
                    {selectedUser.phone && (
                      <div>
                        <Label className="font-[var(--font-playfair)] font-semibold">Teléfono:</Label>
                        <p className="font-[var(--font-playfair)] text-gray-700">{selectedUser.phone}</p>
                      </div>
                    )}
                    {selectedUser.role && (
                      <div>
                        <Label className="font-[var(--font-playfair)] font-semibold">Rol:</Label>
                        <p className="font-[var(--font-playfair)] text-gray-700 capitalize">{selectedUser.role}</p>
                      </div>
                    )}
                    {selectedUser.addresses && selectedUser.addresses.length > 0 && (
                      <div>
                        <Label className="font-[var(--font-playfair)] font-semibold">Direcciones:</Label>
                        <div className="space-y-2 mt-2">
                          {selectedUser.addresses.map((address) => (
                            <div key={address.id} className="bg-gray-50 rounded-lg p-3">
                              <p className="font-[var(--font-playfair)] text-sm font-semibold text-gray-900">
                                {address.name}
                              </p>
                              <p className="font-[var(--font-playfair)] text-xs text-gray-600">
                                {address.street}, {address.city}{address.zipCode ? ` (${address.zipCode})` : ''}
                              </p>
                              {address.notes && (
                                <p className="font-[var(--font-playfair)] text-xs text-gray-500 italic mt-1">
                                  {address.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setSelectedUser(null)}
                      className="font-[var(--font-playfair)]"
                    >
                      Cerrar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        )}

        {/* Products Tab */}
        {activeTab === "products" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-[var(--font-playfair)] text-2xl font-semibold text-[#dc2626]">
                Productos
              </h2>
              <Button
                onClick={() => openProductDialog()}
                className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
              >
                <Plus className="h-4 w-4 mr-2" />
                Agregar Producto
              </Button>
            </div>

            {productsLoading ? (
              <div className="text-center py-12">
                <p className="font-[var(--font-playfair)] text-gray-600">Cargando productos...</p>
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow-md border border-gray-200">
                <ShoppingBag className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="font-[var(--font-playfair)] text-gray-600">No hay productos</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden"
                  >
                    <div className="relative w-full h-40">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        className="object-cover"
                        unoptimized={product.image.startsWith('http')}
                      />
                      {!product.isActive && (
                        <div className="absolute top-2 right-2 bg-red-500 text-white px-2 py-1 rounded text-xs font-[var(--font-playfair)]">
                          Inactivo
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-[var(--font-playfair)] text-lg font-semibold text-[#dc2626] mb-1">
                        {product.name}
                      </h3>
                      <p className="font-[var(--font-playfair)] text-sm text-gray-600 mb-2 line-clamp-2">
                        {product.description}
                      </p>
                      <p className="font-[var(--font-playfair)] text-lg font-bold text-[#dc2626] mb-3">
                        ${product.price.toLocaleString('es-AR')}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => openProductDialog(product)}
                          variant="outline"
                          size="sm"
                          className="flex-1 font-[var(--font-playfair)]"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Editar
                        </Button>
                        <Button
                          onClick={() => handleDeleteProduct(product.id)}
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 font-[var(--font-playfair)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Product Dialog */}
      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="sm:max-w-[700px] bg-white border-gray-200 shadow-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-[var(--font-playfair)] text-[#dc2626]">
              {editingProduct ? "Editar Producto" : "Nuevo Producto"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="font-[var(--font-playfair)]">Nombre *</Label>
                <Input
                  id="name"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="font-[var(--font-playfair)]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price" className="font-[var(--font-playfair)]">Precio *</Label>
                <Input
                  id="price"
                  type="number"
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: parseFloat(e.target.value) || 0 })}
                  className="font-[var(--font-playfair)]"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description" className="font-[var(--font-playfair)]">Descripción *</Label>
              <Textarea
                id="description"
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                className="font-[var(--font-playfair)]"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="image" className="font-[var(--font-playfair)]">URL de Imagen *</Label>
                <Input
                  id="image"
                  value={productForm.image}
                  onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                  className="font-[var(--font-playfair)]"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category" className="font-[var(--font-playfair)]">Categoría *</Label>
                <select
                  id="category"
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-[var(--font-playfair)] focus:outline-none focus:ring-2 focus:ring-[#dc2626]"
                  required
                >
                  <option value="">Seleccionar...</option>
                  <option value="rellenas">Pastas Rellenas</option>
                  <option value="noqui">Ñoquis</option>
                  <option value="otras">Otras</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="servesPeople" className="font-[var(--font-playfair)]">Para cuántas personas</Label>
                <Input
                  id="servesPeople"
                  type="number"
                  value={productForm.servesPeople || ""}
                  onChange={(e) => setProductForm({ ...productForm, servesPeople: e.target.value ? Number(e.target.value) : undefined })}
                  className="font-[var(--font-playfair)]"
                />
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isVeggie"
                  checked={productForm.isVeggie || false}
                  onChange={(e) => setProductForm({ ...productForm, isVeggie: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="isVeggie" className="font-[var(--font-playfair)] cursor-pointer">
                  Vegetariano
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isGlutenFree"
                  checked={productForm.isGlutenFree || false}
                  onChange={(e) => setProductForm({ ...productForm, isGlutenFree: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="isGlutenFree" className="font-[var(--font-playfair)] cursor-pointer">
                  Sin Gluten
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isPromo"
                  checked={productForm.isPromo || false}
                  onChange={(e) => setProductForm({ ...productForm, isPromo: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="isPromo" className="font-[var(--font-playfair)] cursor-pointer">
                  Promoción
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={productForm.isActive !== false}
                  onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="isActive" className="font-[var(--font-playfair)] cursor-pointer">
                  Activo
                </Label>
              </div>
            </div>

            {/* Variants */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="font-[var(--font-playfair)] font-semibold">Variantes</Label>
                <Button
                  type="button"
                  onClick={addVariant}
                  variant="outline"
                  size="sm"
                  className="font-[var(--font-playfair)]"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Agregar Variante
                </Button>
              </div>
              {productForm.variants && productForm.variants.length > 0 && (
                <div className="space-y-2 bg-gray-50 rounded-lg p-3">
                  {productForm.variants.map((variant, index) => (
                    <div key={variant.id} className="flex gap-2 items-center">
                      <Input
                        placeholder="Etiqueta (ej: Grande)"
                        value={variant.label}
                        onChange={(e) => updateVariant(index, "label", e.target.value)}
                        className="font-[var(--font-playfair)] flex-1"
                      />
                      <Input
                        type="number"
                        placeholder="Precio"
                        value={variant.price}
                        onChange={(e) => updateVariant(index, "price", parseFloat(e.target.value) || 0)}
                        className="font-[var(--font-playfair)] w-32"
                      />
                      <Button
                        type="button"
                        onClick={() => removeVariant(index)}
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setProductDialogOpen(false)}
              className="font-[var(--font-playfair)]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveProduct}
              className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white font-[var(--font-playfair)]"
            >
              <Save className="h-4 w-4 mr-2" />
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

