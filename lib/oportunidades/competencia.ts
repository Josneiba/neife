export type FiltroOSM = { clave: string; valor: string; etiqueta: string };

export type CategoriaNegocio = {
  id: string;
  nombre: string;
  sinonimos: readonly string[];
  filtros: readonly FiltroOSM[];
  radioM: number;
};

const CATEGORIAS: readonly CategoriaNegocio[] = [
  { id: "peluqueria-barberia", nombre: "Peluquería o barbería", sinonimos: ["peluquería", "peluquerías", "barbería", "barber", "barbero"], filtros: [{ clave: "shop", valor: "hairdresser", etiqueta: "Peluquería" }], radioM: 800 },
  { id: "unas-estetica", nombre: "Belleza y estética", sinonimos: ["uñas", "manicure", "manicura", "estética", "belleza", "depilación", "salón de belleza"], filtros: [{ clave: "shop", valor: "beauty", etiqueta: "Belleza" }], radioM: 800 },
  { id: "minimarket", nombre: "Almacén o minimarket", sinonimos: ["minimarket", "minimercado", "almacén", "almacenes", "tienda de conveniencia", "supermercado"], filtros: [{ clave: "shop", valor: "convenience", etiqueta: "Almacén o minimarket" }, { clave: "shop", valor: "supermarket", etiqueta: "Supermercado" }], radioM: 500 },
  { id: "botilleria", nombre: "Botillería", sinonimos: ["botillería", "licorería", "venta de alcohol"], filtros: [{ clave: "shop", valor: "alcohol", etiqueta: "Tienda de alcohol" }], radioM: 500 },
  { id: "panaderia-pasteleria", nombre: "Panadería o pastelería", sinonimos: ["panadería", "panaderías", "pastelería", "repostería"], filtros: [{ clave: "shop", valor: "bakery", etiqueta: "Panadería" }], radioM: 600 },
  { id: "cafeteria", nombre: "Cafetería", sinonimos: ["cafetería", "cafeterías", "café", "cafe", "café de especialidad", "coffee shop"], filtros: [{ clave: "amenity", valor: "cafe", etiqueta: "Cafetería" }], radioM: 500 },
  { id: "comida-delivery", nombre: "Restaurante o comida preparada", sinonimos: ["restaurante", "restaurantes", "restaurant", "comida rápida", "comida preparada", "pizzería", "sushi", "delivery de comida"], filtros: [{ clave: "amenity", valor: "restaurant", etiqueta: "Restaurante" }, { clave: "amenity", valor: "fast_food", etiqueta: "Comida rápida" }], radioM: 1500 },
  { id: "gimnasio-entrenamiento", nombre: "Gimnasio o centro de entrenamiento", sinonimos: ["gimnasio", "gimnasios", "centro de entrenamiento", "box de entrenamiento"], filtros: [{ clave: "leisure", valor: "fitness_centre", etiqueta: "Gimnasio" }, { clave: "leisure", valor: "sports_centre", etiqueta: "Centro deportivo" }], radioM: 1500 },
  { id: "lavanderia", nombre: "Lavandería", sinonimos: ["lavandería", "lavanderías", "lavado de ropa"], filtros: [{ clave: "shop", valor: "laundry", etiqueta: "Lavandería" }], radioM: 800 },
  { id: "ferreteria", nombre: "Ferretería", sinonimos: ["ferretería", "ferreterías"], filtros: [{ clave: "shop", valor: "hardware", etiqueta: "Ferretería" }], radioM: 1000 },
  { id: "veterinaria-mascotas", nombre: "Veterinaria o tienda de mascotas", sinonimos: ["veterinaria", "veterinarias", "tienda de mascotas", "mascotas"], filtros: [{ clave: "amenity", valor: "veterinary", etiqueta: "Veterinaria" }, { clave: "shop", valor: "pet", etiqueta: "Tienda de mascotas" }], radioM: 1500 },
  { id: "papeleria-fotocopias", nombre: "Papelería o fotocopias", sinonimos: ["papelería", "papelerías", "fotocopias", "centro de copiado", "impresión"], filtros: [{ clave: "shop", valor: "stationery", etiqueta: "Papelería" }, { clave: "shop", valor: "copyshop", etiqueta: "Fotocopias" }], radioM: 500 },
  { id: "taller-mecanico", nombre: "Taller mecánico", sinonimos: ["taller mecánico", "taller automotriz", "mecánico automotriz", "reparación de autos"], filtros: [{ clave: "shop", valor: "car_repair", etiqueta: "Taller mecánico" }], radioM: 2000 },
  { id: "electrodomesticos", nombre: "Reparación o venta de electrodomésticos", sinonimos: ["servicio técnico a domicilio de lavadoras", "servicio técnico de lavadoras", "reparación de lavadoras", "reparación de refrigeradores", "reparación de línea blanca", "lavadoras y refrigeradores", "lavadoras", "electrodomésticos", "linea blanca"], filtros: [{ clave: "shop", valor: "appliance", etiqueta: "Tienda de electrodomésticos" }, { clave: "craft", valor: "electronics_repair", etiqueta: "Reparación de electrónicos" }], radioM: 3000 },
  { id: "reparacion-celulares", nombre: "Reparación o venta de celulares y computadores", sinonimos: ["reparación de celulares", "reparación de celular", "reparación celular", "reparar celular", "servicio técnico de celulares", "reparación de notebooks", "reparación de computadores"], filtros: [{ clave: "shop", valor: "mobile_phone", etiqueta: "Tienda de celulares" }, { clave: "shop", valor: "computer", etiqueta: "Tienda de computadores" }, { clave: "craft", valor: "electronics_repair", etiqueta: "Reparación de electrónicos" }], radioM: 1500 },
  { id: "arreglos-ropa", nombre: "Arreglos de ropa o calzado", sinonimos: ["arreglos de ropa", "costurera", "sastrería", "reparación de calzado", "zapatero"], filtros: [{ clave: "shop", valor: "tailor", etiqueta: "Sastrería o arreglos de ropa" }, { clave: "shop", valor: "shoe_repair", etiqueta: "Reparación de calzado" }], radioM: 1000 },
  { id: "dentista", nombre: "Dentista", sinonimos: ["dentista", "odontólogo", "odontología", "clínica dental"], filtros: [{ clave: "amenity", valor: "dentist", etiqueta: "Dentista" }], radioM: 1500 },
  { id: "farmacia", nombre: "Farmacia", sinonimos: ["farmacia", "farmacias"], filtros: [{ clave: "amenity", valor: "pharmacy", etiqueta: "Farmacia" }], radioM: 1000 },
  { id: "bicicletas", nombre: "Taller o tienda de bicicletas", sinonimos: ["taller de bicicletas", "reparación de bicicletas", "reparación de bicicleta", "bicicletas", "scooters de reparto"], filtros: [{ clave: "shop", valor: "bicycle", etiqueta: "Tienda o taller de bicicletas" }], radioM: 2000 },
  { id: "plomeria", nombre: "Gasfitería o plomería", sinonimos: ["gasfitería", "gasfiter", "plomería", "plomero"], filtros: [{ clave: "craft", valor: "plumber", etiqueta: "Gasfitería o plomería" }], radioM: 2000 },
  { id: "electricista", nombre: "Electricista", sinonimos: ["electricista", "electricidad", "servicio eléctrico", "instalaciones eléctricas"], filtros: [{ clave: "craft", valor: "electrician", etiqueta: "Electricista" }], radioM: 2000 },
  { id: "abogado", nombre: "Abogado", sinonimos: ["abogado", "abogada", "estudio jurídico", "servicios legales"], filtros: [{ clave: "office", valor: "lawyer", etiqueta: "Estudio jurídico" }], radioM: 1500 },
  { id: "contabilidad", nombre: "Contabilidad", sinonimos: ["contador", "contadora", "contabilidad", "estudio contable"], filtros: [{ clave: "office", valor: "accountant", etiqueta: "Contabilidad" }], radioM: 1500 },
];

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-CL").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");

export function clasificarNegocio(texto: string): CategoriaNegocio[] {
  const normalizado = ` ${normalizar(texto)} `;
  return CATEGORIAS
    .map((categoria, indice) => ({
      categoria,
      indice,
      longitud: Math.max(...categoria.sinonimos.filter((s) => normalizado.includes(` ${normalizar(s)} `)).map((s) => normalizar(s).length), 0),
    }))
    .filter((resultado) => resultado.longitud > 0)
    .sort((a, b) => b.longitud - a.longitud || a.indice - b.indice)
    .slice(0, 3)
    .map(({ categoria }) => categoria);
}

export type EntradaRentabilidadLocal = {
  precioPromedio: number;
  clientesMes: number;
  margenBrutoPct: number;
  costosFijos: number;
};

export type ResultadoRentabilidadLocal = {
  ventasMes: number;
  margenBrutoMes: number;
  resultadoOperativoMes: number;
  clientesEquilibrio: number | null;
};

export function calcularRentabilidadLocal(entrada: EntradaRentabilidadLocal): ResultadoRentabilidadLocal | null {
  const { precioPromedio, clientesMes, margenBrutoPct, costosFijos } = entrada;
  if (
    !Number.isFinite(precioPromedio) || precioPromedio <= 0 ||
    !Number.isFinite(clientesMes) || clientesMes < 0 ||
    !Number.isFinite(margenBrutoPct) || margenBrutoPct < 0 || margenBrutoPct > 100 ||
    !Number.isFinite(costosFijos) || costosFijos < 0
  ) return null;

  const ventasMes = precioPromedio * clientesMes;
  const margenBrutoMes = ventasMes * margenBrutoPct / 100;
  const contribucionPorCliente = precioPromedio * margenBrutoPct / 100;
  if (!Number.isFinite(ventasMes) || !Number.isFinite(margenBrutoMes)) return null;
  const equilibrio = contribucionPorCliente > 0 ? Math.ceil(costosFijos / contribucionPorCliente) : (costosFijos === 0 ? 0 : null);
  return {
    ventasMes,
    margenBrutoMes,
    resultadoOperativoMes: margenBrutoMes - costosFijos,
    clientesEquilibrio: equilibrio !== null && Number.isFinite(equilibrio) ? equilibrio : null,
  };
}
