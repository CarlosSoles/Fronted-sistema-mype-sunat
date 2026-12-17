/**
 * Buscador reactivo de productos (TA-61).
 *
 * El SKU tiene prioridad sobre la descripción: en una ferretería se busca "CEM"
 * más a menudo que "cemento". Al elegir un producto se arrastran su descripción,
 * su unidad del Catálogo 03 y su valor unitario, que es justo lo que se
 * digitaba mal.
 *
 * Se muestra el stock disponible porque vender lo que no hay produce un
 * comprobante válido y un almacén que no cuadra.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PageText } from '@/components/ui';
import {
  MINIMO_CARACTERES,
  filtrarProductos,
  type ProductoBuscado,
} from '../lib/invoiceSearch';

interface InventoryProductSearchSelectProps {
  productos: readonly ProductoBuscado[];
  onElegir: (producto: ProductoBuscado) => void;
  placeholder?: string;
}

const LIMITE_INICIAL = 50;

/** Formatea un importe con dos decimales. */
const soles = (valor: number): string =>
  `S/ ${valor.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** Campo de búsqueda y selector de productos con lista desplegable. */
export const InventoryProductSearchSelect = ({
  productos,
  onElegir,
  placeholder = 'SKU o descripción del producto',
}: InventoryProductSearchSelectProps) => {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const listaId = useId();
  const contenedorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const vendibles = useMemo(
    () => productos.filter((p) => p.vendible !== false),
    [productos],
  );

  const filtrandoPorTexto = texto.trim().length >= MINIMO_CARACTERES;

  const resultados = useMemo(() => {
    if (!abierto) return [];
    if (!filtrandoPorTexto) return vendibles.slice(0, LIMITE_INICIAL);
    return filtrarProductos(vendibles, texto);
  }, [abierto, filtrandoPorTexto, vendibles, texto]);

  const listaVisible = abierto && resultados.length > 0;
  const indiceActivo =
    listaVisible && activo >= 0 && activo < resultados.length ? activo : -1;

  useEffect(() => {
    if (!abierto) return;
    const alClicFuera = (e: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(e.target as Node)
      ) {
        setAbierto(false);
        setActivo(-1);
      }
    };
    document.addEventListener('mousedown', alClicFuera);
    document.addEventListener('click', alClicFuera);
    return () => {
      document.removeEventListener('mousedown', alClicFuera);
      document.removeEventListener('click', alClicFuera);
    };
  }, [abierto]);

  useEffect(() => {
    if (indiceActivo < 0) return;
    document
      .getElementById(`${listaId}-${indiceActivo}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [indiceActivo, listaId]);

  const elegirProducto = (producto: ProductoBuscado) => {
    onElegir(producto);
    setTexto('');
    setActivo(-1);
    setAbierto(false);
  };

  return (
    <div ref={contenedorRef} className="relative space-y-1">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          data-invoice-product-search
          aria-label="Buscar producto"
          role="combobox"
          aria-expanded={listaVisible}
          aria-controls={listaId}
          aria-activedescendant={
            indiceActivo >= 0 ? `${listaId}-${indiceActivo}` : undefined
          }
          className="h-9 w-full rounded-md border bg-background pl-3 pr-9 text-sm"
          value={texto}
          placeholder={placeholder}
          onFocus={() => setAbierto(true)}
          onClick={() => setAbierto(true)}
          onChange={(e) => {
            setTexto(e.target.value);
            setActivo(-1);
            setAbierto(true);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              setTexto('');
              setActivo(-1);
              setAbierto(false);
              return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              if (!abierto) {
                const iniciales = filtrandoPorTexto
                  ? filtrarProductos(vendibles, texto)
                  : vendibles.slice(0, LIMITE_INICIAL);
                if (iniciales.length > 0) {
                  e.preventDefault();
                  setAbierto(true);
                  setActivo(
                    e.key === 'ArrowDown' ? 0 : iniciales.length - 1,
                  );
                }
                return;
              }
              if (resultados.length > 0) {
                e.preventDefault();
                setActivo((prev) => {
                  const base =
                    prev >= 0 && prev < resultados.length ? prev : -1;
                  return (
                    (base +
                      (e.key === 'ArrowDown' ? 1 : resultados.length - 1) +
                      resultados.length) %
                    resultados.length
                  );
                });
              }
              return;
            }
            if (
              e.key === 'Enter' &&
              indiceActivo >= 0 &&
              resultados[indiceActivo]
            ) {
              e.preventDefault();
              elegirProducto(resultados[indiceActivo]);
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={
            listaVisible
              ? 'Ocultar lista de productos'
              : 'Mostrar lista de productos'
          }
          aria-expanded={listaVisible}
          aria-controls={listaId}
          onClick={() => {
            if (abierto) {
              setAbierto(false);
              setActivo(-1);
            } else {
              setAbierto(true);
              inputRef.current?.focus();
            }
          }}
          className="absolute right-1 inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 transition-transform ${
              listaVisible ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {listaVisible && (
        <ul
          id={listaId}
          role="listbox"
          aria-label="Productos disponibles"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-background shadow"
        >
          {resultados.map((producto, indice) => (
            <li
              key={producto.sku}
              id={`${listaId}-${indice}`}
              role="option"
              aria-selected={indiceActivo === indice}
            >
              <button
                type="button"
                className={`w-full px-3 py-2 text-left text-xs hover:bg-muted ${
                  indiceActivo === indice ? 'bg-muted' : ''
                }`}
                onClick={() => elegirProducto(producto)}
              >
                <span className="block font-medium">
                  {producto.sku} · {producto.descripcion}
                </span>
                <span className="block text-muted-foreground">
                  {producto.unidad} ·{' '}
                  {soles(producto.precioUnitario ?? producto.valorUnitario)}{' '}
                  (precio final)
                  {producto.stock !== undefined
                    ? ` · stock ${producto.stock}`
                    : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {abierto && filtrandoPorTexto && resultados.length === 0 && (
        <PageText variant="caption">
          Ningún producto coincide. Puede escribirlo a mano en la línea.
        </PageText>
      )}
    </div>
  );
};
