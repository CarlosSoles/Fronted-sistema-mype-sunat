import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InventoryProductSearchSelect } from '@/modules/invoices/components/InventoryProductSearchSelect';
import { productosDesdeStocks } from '@/modules/invoices/services/inventoryProductsApi';
import type { ProductoBuscado } from '@/modules/invoices/lib/invoiceSearch';

afterEach(cleanup);

const PRODUCTOS: ProductoBuscado[] = [
  {
    sku: 'CEM-001',
    descripcion: 'Cemento Portland Tipo I',
    unidad: 'BG',
    valorUnitario: 25,
    precioUnitario: 29.5,
    stock: 40,
    vendible: true,
  },
  {
    sku: 'ARE-002',
    descripcion: 'Arena gruesa',
    unidad: 'MTQ',
    valorUnitario: 100,
    precioUnitario: 118,
    stock: 15,
    vendible: true,
  },
  {
    sku: 'INS-999',
    descripcion: 'Insumo interno no vendible',
    unidad: 'NIU',
    valorUnitario: 10,
    precioUnitario: 11.8,
    stock: 5,
    vendible: false,
  },
];

describe('InventoryProductSearchSelect', () => {
  it('despliega la lista de productos vendibles al enfocar o hacer clic en el campo vacío', async () => {
    const user = userEvent.setup();
    render(
      <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={vi.fn()} />,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();

    await user.click(input);

    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('listbox')).toBeTruthy();
    expect(screen.getByText('CEM-001 · Cemento Portland Tipo I')).toBeTruthy();
    expect(screen.getByText(/BG · S\/ 29\.50 \(precio final\) · stock 40/)).toBeTruthy();
    expect(screen.getByText('ARE-002 · Arena gruesa')).toBeTruthy();
    expect(screen.queryByText(/INS-999/)).toBeNull();
  });

  it('limita la lista inicial desplegada a 50 productos vendibles con scroll', () => {
    const catalogoGrande: ProductoBuscado[] = Array.from({ length: 65 }, (_, i) => ({
      sku: `SKU-${String(i + 1).padStart(3, '0')}`,
      descripcion: `Producto ${i + 1}`,
      unidad: 'NIU',
      valorUnitario: 10,
      precioUnitario: 11.8,
      stock: 10,
      vendible: true,
    }));

    render(
      <InventoryProductSearchSelect productos={catalogoGrande} onElegir={vi.fn()} />,
    );

    fireEvent.focus(screen.getByRole('combobox', { name: 'Buscar producto' }));

    const opciones = screen.getAllByRole('option');
    expect(opciones).toHaveLength(50);
    expect(screen.getByRole('listbox').className).toContain('overflow-y-auto');
  });

  it('permite elegir un producto desde la lista inicial y cierra el selector', async () => {
    const user = userEvent.setup();
    const onElegir = vi.fn();
    render(
      <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={onElegir} />,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    await user.click(input);
    await user.click(screen.getByRole('button', { name: /ARE-002 · Arena gruesa/ }));

    expect(onElegir).toHaveBeenCalledTimes(1);
    expect(onElegir).toHaveBeenCalledWith(PRODUCTOS[1]);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('incluye botón chevron visible que alterna la lista desplegable', async () => {
    const user = userEvent.setup();
    render(
      <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={vi.fn()} />,
    );

    const abrirBtn = screen.getByRole('button', {
      name: 'Mostrar lista de productos',
    });
    expect(abrirBtn).toBeTruthy();

    await user.click(abrirBtn);
    expect(screen.getByRole('listbox')).toBeTruthy();

    const cerrarBtn = screen.getByRole('button', {
      name: 'Ocultar lista de productos',
    });
    await user.click(cerrarBtn);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('cierra la lista con Escape y al hacer clic fuera sin elegir producto', async () => {
    const user = userEvent.setup();
    const onElegir = vi.fn();
    render(
      <div>
        <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={onElegir} />
        <button type="button">Elemento externo</button>
      </div>,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    await user.click(input);
    expect(screen.getByRole('listbox')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(onElegir).not.toHaveBeenCalled();

    await user.click(input);
    expect(screen.getByRole('listbox')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Elemento externo' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onElegir).not.toHaveBeenCalled();
  });

  it('mantiene navegación con flechas, activedescendant y Enter', async () => {
    const user = userEvent.setup();
    const onElegir = vi.fn();
    render(
      <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={onElegir} />,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    await user.click(input);
    expect(input.getAttribute('aria-activedescendant')).toBeNull();

    await user.keyboard('{ArrowDown}');
    const primera = screen.getAllByRole('option')[0];
    expect(input.getAttribute('aria-activedescendant')).toBe(primera.id);
    expect(primera.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{ArrowDown}');
    const segunda = screen.getAllByRole('option')[1];
    expect(input.getAttribute('aria-activedescendant')).toBe(segunda.id);
    expect(segunda.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Enter}');
    expect(onElegir).toHaveBeenCalledWith(PRODUCTOS[1]);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('filtra con 2 o más caracteres, mantiene la lista con 1 carácter y avisa si no hay coincidencias', async () => {
    const user = userEvent.setup();
    render(
      <InventoryProductSearchSelect productos={PRODUCTOS} onElegir={vi.fn()} />,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    await user.click(input);
    await user.type(input, 'C');
    expect(screen.getAllByRole('option')).toHaveLength(2);

    await user.type(input, 'EM');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('CEM-001 · Cemento Portland Tipo I')).toBeTruthy();

    await user.clear(input);
    await user.type(input, 'ZZZ');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(
      screen.getByText('Ningún producto coincide. Puede escribirlo a mano en la línea.'),
    ).toBeTruthy();
  });

  it('despliega los 29 vendibles tras mapear la respuesta real de 40 productos de /invoices/products', async () => {
    const user = userEvent.setup();
    const balances = [
      ...Array.from({ length: 29 }, (_, i) => ({
        activo: true,
        sku: `PROD-${String(i + 1).padStart(3, '0')}`,
        description: `Producto vendible ${i + 1}`,
        sunatUnitCode: 'NIU',
        taxAffectation: '10',
        currentStock: i + 1,
        salePrice: 10 + i,
        vendible: true,
        hasDetraction: false,
        detractionCode: null,
        detractionRate: null,
        discountRate: 0,
        motivo: null,
      })),
      ...Array.from({ length: 11 }, (_, i) => ({
        activo: true,
        sku: `NOVEND-${String(i + 1).padStart(3, '0')}`,
        description: `Producto no vendible ${i + 1}`,
        sunatUnitCode: 'NIU',
        taxAffectation: '10',
        currentStock: 0,
        salePrice: null,
        vendible: false,
        hasDetraction: false,
        detractionCode: null,
        detractionRate: null,
        discountRate: 0,
        motivo: 'sin precio de venta configurado',
      })),
    ];

    const productos = productosDesdeStocks({ balances });
    expect(productos).toHaveLength(29);

    render(
      <InventoryProductSearchSelect productos={productos} onElegir={vi.fn()} />,
    );

    const input = screen.getByRole('combobox', { name: 'Buscar producto' });
    await user.click(input);

    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(29);
    expect(screen.getByText('PROD-001 · Producto vendible 1')).toBeTruthy();
    expect(screen.queryByText(/NOVEND-/)).toBeNull();

    await user.keyboard('{Escape}');
    expect(input.getAttribute('aria-expanded')).toBe('false');

    fireEvent.focus(input);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(29);

    await user.keyboard('{Escape}');
    expect(input.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(29);
  });
});
