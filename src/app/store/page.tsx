"use client"

import { useState, useEffect } from "react"
import { collection, getDocs, query, orderBy } from "firebase/firestore"
import { firebaseDb } from "@/lib/firebase/client"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Plus, Minus, Menu, X, LogOut } from "lucide-react"
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet"
import { useAuth } from "@/contexts/AuthContext"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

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
  isVeggie?: boolean
  isGlutenFree?: boolean
  isPromo?: boolean
  servesPeople?: number
  variants?: ProductVariant[]
}

export default function StorePage() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Sincronizar con localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedQuantities = localStorage.getItem('storeQuantities')
      const savedVariants = localStorage.getItem('storeVariants')
      if (savedQuantities) {
        try {
          setQuantities(JSON.parse(savedQuantities))
        } catch (error) {
          console.error("Error cargando cantidades:", error)
        }
      }
      if (savedVariants) {
        try {
          setSelectedVariants(JSON.parse(savedVariants))
        } catch (error) {
          console.error("Error cargando variantes:", error)
        }
      }
    }
  }, [])

  // Guardar en localStorage cuando cambien las cantidades
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('storeQuantities', JSON.stringify(quantities))
      localStorage.setItem('storeVariants', JSON.stringify(selectedVariants))
    }
  }, [quantities, selectedVariants])

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setProductsLoading(true)
        const productsRef = collection(firebaseDb, "products")
        const productsQuery = query(productsRef, orderBy("name"))
        const productsSnapshot = await getDocs(productsQuery)
        
        const productsData: Product[] = []
        productsSnapshot.forEach((doc) => {
          const data = doc.data()
          if (data.isActive !== false) {
            // Normalizar categorías: mapear "noqui" a "noqui" y otras categorías a "otras"
            let normalizedCategory = (data.category || "").toLowerCase()
            
            // Si es "rellenas" o "noqui", mantenerlo. Todo lo demás va a "otras"
            if (normalizedCategory !== "rellenas" && normalizedCategory !== "noqui") {
              normalizedCategory = "otras"
            }
            
            productsData.push({
              id: doc.id,
              name: data.name || "",
              description: data.description || "",
              price: typeof data.price === 'number' ? data.price : parseFloat(data.price) || 0,
              image: data.image || "/placeholder.jpg",
              category: normalizedCategory,
              isVeggie: data.isVeggie || false,
              isGlutenFree: data.isGlutenFree || false,
              isPromo: data.isPromo || false,
              servesPeople: data.servesPeople ? Number(data.servesPeople) : undefined,
              variants: Array.isArray(data.variants) ? data.variants.map((v: any) => ({
                id: v.id || String(Date.now()),
                label: v.label || "",
                price: typeof v.price === 'number' ? v.price : parseFloat(v.price) || 0,
              })) : undefined,
            })
          }
        })
        
        console.log("Productos cargados:", productsData.length)
        console.log("Categorías encontradas:", [...new Set(productsData.map(p => p.category))])
        setProducts(productsData)
      } catch (error) {
        console.error("Error cargando productos:", error)
        setProducts([])
      } finally {
        setProductsLoading(false)
      }
    }

    loadProducts()
  }, [])

  const categories = [
    { id: "all", label: "Todas" },
    { id: "rellenas", label: "Pastas Rellenas" },
    { id: "noqui", label: "Ñoquis" },
    { id: "otras", label: "Otras" },
  ]

  const filteredProducts = products.filter(
    (product) => selectedCategory === "all" || product.category === selectedCategory
  )

  const updateQuantity = (productId: string, delta: number) => {
    const product = products.find(p => p.id === productId)
    const variantId = product?.variants && product.variants.length > 0 
      ? selectedVariants[productId] || product.variants[0].id 
      : undefined
    
    const newQuantities = { ...quantities }
    const key = variantId ? `${productId}-${variantId}` : productId
    const currentQty = quantities[key] || 0
    const newQty = Math.max(0, currentQty + delta)
    
    if (newQty === 0) {
      delete newQuantities[key]
    } else {
      newQuantities[key] = newQty
    }
    
    setQuantities(newQuantities)
    
    // Guardar en formato de carrito en localStorage
    if (typeof window !== 'undefined') {
      const savedCart = localStorage.getItem('cart')
      let cart: Array<{ productId: string; variantId?: string; quantity: number }> = []
      
      if (savedCart) {
        try {
          cart = JSON.parse(savedCart)
        } catch (error) {
          console.error("Error cargando carrito:", error)
        }
      }
      
      const cartIndex = cart.findIndex(
        item => item.productId === productId && item.variantId === variantId
      )
      
      if (newQty === 0) {
        cart = cart.filter(
          item => !(item.productId === productId && item.variantId === variantId)
        )
      } else if (cartIndex >= 0) {
        cart[cartIndex].quantity = newQty
      } else {
        cart.push({ productId, variantId, quantity: newQty })
      }
      
      localStorage.setItem('cart', JSON.stringify(cart))
    }
  }

  const selectVariant = (productId: string, variantId: string) => {
    setSelectedVariants(prev => ({
      ...prev,
      [productId]: variantId
    }))
  }

  const getProductPrice = (product: Product): number => {
    if (product.variants && product.variants.length > 0) {
      const selectedVariantId = selectedVariants[product.id]
      if (selectedVariantId) {
        const variant = product.variants.find(v => v.id === selectedVariantId)
        if (variant) return variant.price
      }
      // Si tiene variantes pero no hay seleccionada, usar la primera
      return product.variants[0].price
    }
    return product.price
  }

  const getSelectedVariant = (product: Product): ProductVariant | null => {
    if (!product.variants || product.variants.length === 0) return null
    const selectedVariantId = selectedVariants[product.id] || product.variants[0].id
    return product.variants.find(v => v.id === selectedVariantId) || product.variants[0]
  }

  return (
    <div className="min-h-screen bg-[#f5f5dc]">
      {/* Header elegante */}
      <header className="bg-[#dc2626] text-white py-10 md:py-12 relative">
        {/* Botón Login/Usuario Desktop - Esquina superior derecha */}
        <div className="hidden md:block absolute top-4 right-4">
          {user ? (
            <Link href="/userprofile">
              <button className="px-4 py-2 text-sm font-[var(--font-playfair)] text-white border border-white/30 rounded-full hover:bg-white/10 transition-colors">
                Hola {user.displayName || user.email?.split('@')[0] || 'Usuario'}
              </button>
            </Link>
          ) : (
            <Link href="/user">
              <button className="px-4 py-2 text-sm font-[var(--font-playfair)] text-white border border-white/30 rounded-full hover:bg-white/10 transition-colors">
                Ingresar
              </button>
            </Link>
          )}
        </div>

        {/* Menú Hamburguesa Mobile */}
        <div className="md:hidden absolute top-4 right-4">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button className="p-2 text-white hover:bg-white/10 rounded-full transition-colors">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Menú</span>
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] bg-white">
              <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
              <div className="flex flex-col h-full">
                <div className="flex-1 pt-8">
                  <div className="text-center mb-8">
                    <Image 
                      src="/images/logo.jpg" 
                      alt="Pasta Vicenzo" 
                      width={60}
                      height={60}
                      className="rounded-full mx-auto mb-3"
                    />
                    <p className="font-[var(--font-italianno)] text-2xl text-[#dc2626]">Pasta Vicenzo</p>
                  </div>
                  
                  <nav className="space-y-2 px-4">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => {
                          setSelectedCategory(cat.id)
                          setMobileMenuOpen(false)
                        }}
                        className={`w-full text-left px-4 py-3 rounded-lg font-[var(--font-playfair)] transition-colors ${
                          selectedCategory === cat.id
                            ? 'bg-[#dc2626] text-white'
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </nav>
                </div>
                
                {/* Botón Login/Usuario al final */}
                <div className="border-t border-gray-200 pt-4 px-4 pb-6">
                  {user ? (
                    <Link href="/userprofile" onClick={() => setMobileMenuOpen(false)}>
                      <button className="w-full px-4 py-3 bg-[#dc2626] text-white rounded-lg font-[var(--font-playfair)] hover:bg-[#dc2626]/90 transition-colors">
                        Ver Perfil
                      </button>
                    </Link>
                  ) : (
                    <Link href="/user" onClick={() => setMobileMenuOpen(false)}>
                      <button className="w-full px-4 py-3 bg-[#dc2626] text-white rounded-lg font-[var(--font-playfair)] hover:bg-[#dc2626]/90 transition-colors">
                        Ingresar / Registrarse
                      </button>
                    </Link>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div className="container mx-auto px-4 text-center">
          <div className="relative inline-block mb-4">
            <Image 
              src="/images/logo.jpg" 
              alt="Pasta Vicenzo" 
              width={80}
              height={80}
              className="rounded-full mx-auto"
            />
          </div>
          <h1 className="font-[var(--font-italianno)] text-5xl md:text-6xl font-normal mb-2 text-white">
            Pasta Vicenzo
          </h1>
          <p className="font-[var(--font-playfair)] text-sm text-white/85 italic">
            Artesanal • Fresca • Tradicional
          </p>
        </div>
      </header>

      {/* Filtros elegantes */}
      <div className="bg-white/60 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-10 py-4">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap gap-2 justify-center">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-5 py-1.5 text-sm font-[var(--font-playfair)] transition-colors rounded-full ${
                  selectedCategory === cat.id
                    ? 'bg-[#dc2626] text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Menú estilo carta */}
      <main className="container mx-auto px-4 py-8 md:py-12">
        {productsLoading ? (
          <div className="text-center py-16">
            <p className="text-[#dc2626] text-lg font-[var(--font-playfair)]">Cargando nuestro menú...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-[#dc2626] text-lg font-[var(--font-playfair)]">No hay productos disponibles en esta categoría.</p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
            {filteredProducts.map((product) => {
              const quantity = quantities[product.id] || 0
              const selectedVariant = getSelectedVariant(product)
              const currentPrice = getProductPrice(product)
              const hasVariants = product.variants && product.variants.length > 0
              
              return (
                <div
                  key={product.id}
                  className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden border border-gray-200"
                >
                  <div className="flex flex-col">
                    {/* Imagen */}
                    <div className="relative w-full h-36 md:h-40 flex-shrink-0">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        className="object-cover"
                        unoptimized={product.image.startsWith('http')}
                      />
                      {product.isPromo && (
                        <div className="absolute top-2 right-2 bg-[#dc2626] text-white px-2 py-0.5 rounded text-xs font-[var(--font-playfair)]">
                          Promo
                        </div>
                      )}
                    </div>

                    {/* Contenido */}
                    <div className="flex-1 p-3.5 flex flex-col justify-between min-h-[140px]">
                      <div>
                        {/* Nombre y precio - más prominentes */}
                        <div className="flex items-start justify-between mb-1.5">
                          <h3 className="font-[var(--font-playfair)] text-xl md:text-2xl font-semibold text-[#dc2626] leading-tight pr-2 flex-1">
                            {product.name}
                          </h3>
                          <span className="font-[var(--font-playfair)] text-xl md:text-2xl font-semibold text-[#dc2626] whitespace-nowrap">
                            ${currentPrice.toLocaleString('es-AR')}
                          </span>
                        </div>
                        
                        {/* Descripción más compacta */}
                        <p className="font-[var(--font-playfair)] text-xs text-gray-600 mb-2 leading-snug line-clamp-2">
                          {product.description}
                        </p>
                        
                        {product.servesPeople && (
                          <p className="font-[var(--font-playfair)] text-xs text-gray-500 italic mb-2">
                            Para {product.servesPeople} {product.servesPeople === 1 ? 'persona' : 'personas'}
                          </p>
                        )}
                        
                        {/* Selector de variantes - Solo si tiene variantes */}
                        {hasVariants && (
                          <div className="mb-2">
                            <div className="flex flex-wrap gap-1.5">
                              {product.variants!.map((variant) => {
                                const isSelected = selectedVariant?.id === variant.id
                                return (
                                  <button
                                    key={variant.id}
                                    onClick={() => selectVariant(product.id, variant.id)}
                                    className={`px-2.5 py-1 text-xs font-[var(--font-playfair)] transition-colors rounded ${
                                      isSelected
                                        ? 'bg-[#dc2626] text-white'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                  >
                                    {variant.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )}
                        
                        <div className="flex gap-1.5 flex-wrap mb-2">
                          {product.isVeggie && (
                            <span className="px-2 py-0.5 bg-green-50 text-green-700 text-xs font-[var(--font-playfair)] rounded">
                              Vegetariano
                            </span>
                          )}
                          {product.isGlutenFree && (
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-[var(--font-playfair)] rounded">
                              Sin Gluten
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Controles de cantidad */}
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(product.id, -1)}
                            disabled={quantity === 0}
                            className="w-7 h-7 border border-gray-300 bg-white text-[#dc2626] rounded flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-50 hover:border-[#dc2626] transition-colors"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-[var(--font-playfair)] text-base font-semibold text-[#dc2626] w-5 text-center">
                            {quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(product.id, 1)}
                            className="w-7 h-7 bg-[#dc2626] text-white rounded flex items-center justify-center hover:bg-[#dc2626]/90 transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {quantity > 0 && (
                          <div className="text-right">
                            <p className="font-[var(--font-playfair)] text-xs text-gray-500">Subtotal</p>
                            <p className="font-[var(--font-playfair)] text-sm font-semibold text-[#dc2626]">
                              ${(currentPrice * quantity).toLocaleString('es-AR')}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Botón de carrito flotante */}
        {(() => {
          const getTotalItems = () => {
            if (typeof window !== 'undefined') {
              const savedCart = localStorage.getItem('cart')
              if (savedCart) {
                try {
                  const cart = JSON.parse(savedCart)
                  return cart.reduce((sum: number, item: any) => sum + item.quantity, 0)
                } catch (error) {
                  return Object.values(quantities).reduce((a, b) => a + b, 0)
                }
              }
            }
            return Object.values(quantities).reduce((a, b) => a + b, 0)
          }
          const totalItems = getTotalItems()
          return totalItems > 0 ? (
            <div className="fixed bottom-8 right-8 z-50">
              <Link href="/cart">
                <Button
                  size="lg"
                  className="bg-[#dc2626] hover:bg-[#dc2626]/90 text-white shadow-2xl rounded-full px-8 py-6 text-lg font-semibold border-2 border-[#f5f5dc]"
                >
                  Ver Carrito ({totalItems})
                </Button>
              </Link>
            </div>
          ) : null
        })()}
      </main>

      {/* Footer elegante */}
      <footer className="bg-[#dc2626] text-white py-8 mt-12">
        <div className="container mx-auto px-4 text-center">
          <p className="font-[var(--font-italianno)] text-3xl mb-2">Pasta Vicenzo</p>
          <p className="font-[var(--font-playfair)] text-xs text-white/80">
            &copy; {new Date().getFullYear()} Todos los derechos reservados
          </p>
        </div>
      </footer>
    </div>
  )
}

